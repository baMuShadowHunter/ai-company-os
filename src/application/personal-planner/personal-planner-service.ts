import type { OrganizationContext } from "../identity/organization-context.ts";
import {
  normalizePersonalPlannerItems,
  type PersonalPlannerDocument,
  type PersonalPlannerItem,
} from "../../domain/personal-planner.ts";

export type {
  PersonalPlannerKind,
  PersonalPlannerPriority,
  PersonalPlannerStatus,
  PersonalPlannerItem,
  PersonalPlannerDocument,
} from "../../domain/personal-planner.ts";

export interface PersonalPlannerRepositoryPort {
  get(organizationId: string, principalId: string): Promise<PersonalPlannerDocument>;
  replace(
    organizationId: string,
    principalId: string,
    expectedVersion: number,
    items: readonly PersonalPlannerItem[],
  ): Promise<PersonalPlannerDocument | null>;
}

export interface PersonalPlannerAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: "personal_planner.read" | "personal_planner.write";
  }): Promise<boolean>;
}

export type PersonalPlannerResult =
  | { readonly ok: true; readonly document: PersonalPlannerDocument }
  | { readonly ok: false; readonly code: "forbidden" | "invalid_input" | "version_conflict"; readonly message: string; readonly currentVersion?: number };

export class PersonalPlannerService {
  private readonly authorization: PersonalPlannerAuthorizationPort;
  private readonly repository: PersonalPlannerRepositoryPort;

  constructor(dependencies: {
    readonly authorization: PersonalPlannerAuthorizationPort;
    readonly repository: PersonalPlannerRepositoryPort;
  }) {
    this.authorization = dependencies.authorization;
    this.repository = dependencies.repository;
  }

  async read(context: OrganizationContext): Promise<PersonalPlannerResult> {
    const allowed = await this.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "personal_planner.read",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot read this personal planner." };
    return { ok: true, document: await this.repository.get(context.organizationId, context.principalId) };
  }

  async replace(
    context: OrganizationContext,
    expectedVersion: number,
    inputItems: unknown,
  ): Promise<PersonalPlannerResult> {
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A non-negative expected version is required." };
    }
    const items = normalizePersonalPlannerItems(inputItems);
    if (!items) {
      return {
        ok: false,
        code: "invalid_input",
        message: "Planner entries must contain valid unique IDs, titles, types, dates, times, priorities, statuses and details. A maximum of 2,000 entries is supported.",
      };
    }

    const allowed = await this.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "personal_planner.write",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot update this personal planner." };

    const saved = await this.repository.replace(context.organizationId, context.principalId, expectedVersion, items);
    if (saved) return { ok: true, document: saved };

    const current = await this.repository.get(context.organizationId, context.principalId);
    return {
      ok: false,
      code: "version_conflict",
      message: "The planner changed on another device. The latest cloud version was not overwritten; reload it before trying again.",
      currentVersion: current.version,
    };
  }
}
