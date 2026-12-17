import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";
import {
  createFounderApprovalDraft,
  transitionFounderApproval,
  type FounderApprovalCommand,
  type FounderApprovalEventRecord,
  type FounderApprovalInboxItem,
  type FounderApprovalPayloadSnapshot,
  type FounderApprovalRequest,
  type FounderApprovalState,
  type FounderApprovalTransitionResult,
} from "../../domain/founder-approval.ts";

export interface FounderApprovalRepositoryPort {
  createDraft(input: {
    readonly id: string;
    readonly context: FounderWorkspaceContext;
    readonly createdAt: string;
  }): Promise<FounderApprovalRequest>;
  get(context: FounderWorkspaceContext, approvalId: string): Promise<FounderApprovalInboxItem | null>;
  list(context: FounderWorkspaceContext, options: {
    readonly limit: number;
    readonly offset: number;
    readonly state?: FounderApprovalState;
  }): Promise<{
    readonly items: readonly FounderApprovalInboxItem[];
    readonly total: number;
    readonly limit: number;
    readonly offset: number;
  }>;
  events(context: FounderWorkspaceContext, approvalId: string): Promise<readonly FounderApprovalEventRecord[] | null>;
  transition(input: {
    readonly context: FounderWorkspaceContext;
    readonly approvalId: string;
    readonly command: FounderApprovalCommand;
    readonly expectedVersion: number;
    readonly occurredAt: string;
    readonly snapshot?: FounderApprovalPayloadSnapshot;
  }): Promise<FounderApprovalTransitionResult | null>;
}

export interface FounderApprovalIdGenerator {
  next(): string;
}

export interface FounderApprovalClock {
  now(): string;
}

export interface FounderApprovalServiceDependencies {
  readonly repository: FounderApprovalRepositoryPort;
  readonly ids: FounderApprovalIdGenerator;
  readonly clock: FounderApprovalClock;
}

export class FounderApprovalForbiddenError extends Error {
  constructor(message = "This actor is not allowed to perform the requested approval operation.") {
    super(message);
    this.name = "FounderApprovalForbiddenError";
  }
}

export class FounderApprovalVersionConflictError extends Error {
  constructor() {
    super("The approval changed before the transition could be committed.");
    this.name = "FounderApprovalVersionConflictError";
  }
}

/**
 * Founder/AI actor approval application service. Actor context must come from
 * trusted server code (Founder bootstrap or an internal worker); never accept
 * actor/workspace IDs from browser JSON.
 */
export class FounderApprovalService {
  private readonly dependencies: FounderApprovalServiceDependencies;

  constructor(dependencies: FounderApprovalServiceDependencies) {
    this.dependencies = dependencies;
  }

  async createDraft(context: FounderWorkspaceContext): Promise<FounderApprovalRequest> {
    if (!context || !["founder", "ai_employee"].includes(context.actorKind)) {
      throw new FounderApprovalForbiddenError("Only a Founder or AI employee actor may submit an approval request.");
    }
    const now = this.dependencies.clock.now();
    const input = {
      id: this.dependencies.ids.next(),
      workspaceId: context.workspaceId,
      requesterActorId: context.actorId,
      createdAt: now,
    };
    const aggregate = createFounderApprovalDraft(input);
    return this.dependencies.repository.createDraft({ id: aggregate.id, context, createdAt: now });
  }

  async list(
    context: FounderWorkspaceContext,
    options: { readonly limit: number; readonly offset: number; readonly state?: FounderApprovalState },
  ) {
    this.assertFounder(context);
    if (
      !Number.isSafeInteger(options.limit) || options.limit < 1 || options.limit > 100 ||
      !Number.isSafeInteger(options.offset) || options.offset < 0 ||
      (options.state !== undefined && ![
        "draft", "requested", "approved", "rejected", "changes_requested", "expired", "revoked", "consumed",
      ].includes(options.state))
    ) {
      throw new TypeError("Approval inbox pagination requires a limit from 1 to 100 and a non-negative offset.");
    }
    return this.dependencies.repository.list(context, options);
  }

  async events(
    context: FounderWorkspaceContext,
    approvalId: string,
  ): Promise<readonly FounderApprovalEventRecord[] | null> {
    this.assertFounder(context);
    return this.dependencies.repository.events(context, approvalId);
  }

  async decide(
    context: FounderWorkspaceContext,
    approvalId: string,
    expectedVersion: number,
    command: Extract<FounderApprovalCommand, { type: "decide" | "revoke" }>,
  ): Promise<FounderApprovalTransitionResult | null> {
    this.assertFounder(context);
    return this.transition(context, approvalId, expectedVersion, command);
  }

  /**
   * Internal worker entry point. The caller must supply a trusted actor context
   * established by the runtime, not values from an untrusted request.
   */
  async transition(
    context: FounderWorkspaceContext,
    approvalId: string,
    expectedVersion: number,
    command: FounderApprovalCommand,
    snapshot?: FounderApprovalPayloadSnapshot,
  ): Promise<FounderApprovalTransitionResult | null> {
    if (
      !context ||
      !["founder", "ai_employee", "system"].includes(context.actorKind) ||
      typeof approvalId !== "string" ||
      approvalId.trim().length === 0 ||
      !Number.isSafeInteger(expectedVersion) ||
      expectedVersion < 0
    ) {
      throw new TypeError("A trusted Founder workspace context, approval ID and non-negative expected version are required.");
    }

    if (command.type === "request" && !snapshot) {
      throw new TypeError("An immutable canonical payload snapshot is required when submitting an approval request.");
    }
    if (command.type !== "request" && snapshot !== undefined) {
      throw new TypeError("Payload snapshots may only be supplied when submitting an approval request.");
    }

    const occurredAt = this.dependencies.clock.now();
    const current = await this.dependencies.repository.get(context, approvalId);
    if (!current) return null;
    const result = transitionFounderApproval(current.approval, command, {
      workspaceId: context.workspaceId,
      actorId: context.actorId,
      actorKind: context.actorKind,
      expectedVersion,
      occurredAt,
    });
    if (!result.ok) return result;

    return this.dependencies.repository.transition({
      context,
      approvalId,
      command,
      expectedVersion,
      occurredAt,
      ...(snapshot ? { snapshot } : {}),
    });
  }

  private assertFounder(context: FounderWorkspaceContext): void {
    if (!context || context.actorKind !== "founder") {
      throw new FounderApprovalForbiddenError("Only the Founder may read the approval inbox or make a human approval decision.");
    }
  }
}
