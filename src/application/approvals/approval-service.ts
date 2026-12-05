import type { OrganizationContext } from "../identity/organization-context.ts";
import {
  createDraftApproval,
  type ApprovalCommand,
  type ApprovalRequest,
  type ApprovalTransitionContext,
  type ApprovalTransitionResult,
  type NewDraftApproval,
} from "../../domain/approval.ts";

export type ApprovalPermission = "approval.read" | "approval.request" | "approval.decide" | "approval.revoke" | "approval.consume" | "approval.expire";
export type ApprovalActorKind = "human" | "agent" | "service";
export interface ApprovalPayloadSnapshot {
  readonly actionType: string;
  readonly target: { readonly resourceType: string; readonly resourceId: string };
  readonly payloadHash: string;
  readonly previewHash: string | null;
  readonly payloadSnapshot: string;
}
export interface ApprovalTransitionInput {
  readonly organizationId: string;
  readonly approvalRequestId: string;
  readonly command: ApprovalCommand;
  readonly context: ApprovalTransitionContext;
  readonly actorKind: ApprovalActorKind;
  readonly snapshot?: ApprovalPayloadSnapshot;
}
export interface ApprovalAuthorizationPort {
  isAllowed(input: { readonly actorPrincipalId: string; readonly organizationId: string; readonly permission: ApprovalPermission; readonly resourceId?: string }): Promise<boolean>;
}
export interface ApprovalEventRecord {
  readonly id: string; readonly approvalRequestId: string; readonly fromState: string; readonly toState: string;
  readonly actorPrincipalId: string | null; readonly actorKind: string; readonly previousVersion: number;
  readonly newVersion: number; readonly reason: string; readonly eventPayload: Record<string, unknown>;
  readonly occurredAt: string;
}
export interface ApprovalInboxItem { readonly approval: ApprovalRequest; readonly snapshot: ApprovalPayloadSnapshot | null; }
export interface ApprovalListOptions { readonly limit: number; readonly offset: number; readonly state?: ApprovalRequest["state"]; }
export interface CreateApprovalRequestInput {
  readonly draft: NewDraftApproval;
  readonly command: Extract<ApprovalCommand, { type: "request" }>;
  readonly context: ApprovalTransitionContext;
  readonly actorKind: ApprovalActorKind;
  readonly snapshot: ApprovalPayloadSnapshot;
}
export interface ApprovalRepositoryPort {
  events(organizationId: string, approvalRequestId: string): Promise<readonly ApprovalEventRecord[] | null>;
  list(organizationId: string, options: ApprovalListOptions): Promise<{ readonly items: readonly ApprovalInboxItem[]; readonly total: number; readonly limit: number; readonly offset: number }>;
  createDraft(input: NewDraftApproval): Promise<ApprovalRequest>;
  createRequested?(input: CreateApprovalRequestInput): Promise<ApprovalTransitionResult>;
  transition(input: ApprovalTransitionInput): Promise<ApprovalTransitionResult | null>;
}
export interface ApprovalIdGenerator { next(): string; }
export interface ApprovalClock { now(): string; }
export interface ApprovalServiceDependencies {
  readonly authorization: ApprovalAuthorizationPort;
  readonly repository: ApprovalRepositoryPort;
  readonly ids: ApprovalIdGenerator;
  readonly clock: ApprovalClock;
}
export class ApprovalForbiddenError extends Error {
  constructor() { super("The principal is not authorized to perform this approval action."); this.name = "ApprovalForbiddenError"; }
}
export class ApprovalHumanDecisionRequiredError extends Error {
  constructor() { super("Only an authenticated human principal may decide an approval."); this.name = "ApprovalHumanDecisionRequiredError"; }
}
export class ApprovalService {
  private readonly dependencies: ApprovalServiceDependencies;
  constructor(dependencies: ApprovalServiceDependencies) { this.dependencies = dependencies; }

  async createDraft(context: OrganizationContext): Promise<ApprovalRequest> {
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "approval.request",
    });
    if (!allowed) throw new ApprovalForbiddenError();
    return this.dependencies.repository.createDraft({
      id: this.dependencies.ids.next(), organizationId: context.organizationId,
      requesterPrincipalId: context.principalId, createdAt: this.dependencies.clock.now(),
    });
  }

  async createRequest(
    context: OrganizationContext,
    command: Extract<ApprovalCommand, { type: "request" }>,
    snapshot: ApprovalPayloadSnapshot,
  ): Promise<ApprovalTransitionResult> {
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "approval.request",
    });
    if (!allowed) throw new ApprovalForbiddenError();
    const createRequested = this.dependencies.repository.createRequested;
    if (!createRequested) throw new Error("The approval repository does not support atomic draft-and-request persistence.");
    const occurredAt = this.dependencies.clock.now();
    const draft: NewDraftApproval = {
      id: this.dependencies.ids.next(),
      organizationId: context.organizationId,
      requesterPrincipalId: context.principalId,
      createdAt: occurredAt,
    };
    const actorKind: ApprovalActorKind = context.principalKind === "runtime_worker" ? "service" : context.principalKind;
    return createRequested.call(this.dependencies.repository, {
      draft,
      command,
      context: { actorPrincipalId: context.principalId, expectedVersion: 0, occurredAt },
      actorKind,
      snapshot,
    });
  }

  async events(context: OrganizationContext, approvalRequestId: string): Promise<readonly ApprovalEventRecord[] | null> {
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "approval.read",
      resourceId: approvalRequestId,
    });
    if (!allowed) throw new ApprovalForbiddenError();
    return this.dependencies.repository.events(context.organizationId, approvalRequestId);
  }

  async list(
    context: OrganizationContext,
    options: { readonly limit: number; readonly offset: number; readonly state?: ApprovalRequest["state"] },
  ): Promise<{ readonly items: readonly ApprovalInboxItem[]; readonly total: number; readonly limit: number; readonly offset: number }> {
    if (!Number.isSafeInteger(options.limit) || options.limit < 1 || options.limit > 100 ||
        !Number.isSafeInteger(options.offset) || options.offset < 0) {
      throw new TypeError("Approval inbox pagination must use a limit from 1 to 100 and a non-negative offset.");
    }
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "approval.read",
    });
    if (!allowed) throw new ApprovalForbiddenError();
    return this.dependencies.repository.list(context.organizationId, options);
  }

  async transition(
    context: OrganizationContext,
    approvalRequestId: string,
    expectedVersion: number,
    command: ApprovalCommand,
    snapshot?: ApprovalPayloadSnapshot,
  ): Promise<ApprovalTransitionResult | null> {
    let permission: ApprovalPermission;
    switch (command.type) {
      case "request": permission = "approval.request"; break;
      case "decide":
        if (context.principalKind !== "human") throw new ApprovalHumanDecisionRequiredError();
        permission = "approval.decide"; break;
      case "revoke": permission = "approval.revoke"; break;
      case "consume":
        if (context.principalKind !== "service" && context.principalKind !== "runtime_worker") throw new ApprovalForbiddenError();
        permission = "approval.consume"; break;
      case "expire":
        if (context.principalKind !== "service" && context.principalKind !== "runtime_worker") throw new ApprovalForbiddenError();
        permission = "approval.expire"; break;
    }
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) throw new TypeError("A non-negative expected approval version is required.");
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId, organizationId: context.organizationId,
      permission, resourceId: approvalRequestId,
    });
    if (!allowed) throw new ApprovalForbiddenError();
    const transitionContext: ApprovalTransitionContext = {
      actorPrincipalId: context.principalId, expectedVersion, occurredAt: this.dependencies.clock.now(),
    };
    const actorKind: ApprovalActorKind = context.principalKind === "runtime_worker" ? "service" : context.principalKind;
    return this.dependencies.repository.transition({
      organizationId: context.organizationId, approvalRequestId, command,
      context: transitionContext, actorKind, ...(snapshot ? { snapshot } : {}),
    });
  }
}
