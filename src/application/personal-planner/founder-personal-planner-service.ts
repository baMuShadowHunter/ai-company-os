import type { FounderWorkspaceContext } from "../../infrastructure/postgres/founder-workspace-transaction.ts";
import {
  normalizePersonalPlannerItems,
  type PersonalPlannerDocument,
  type PersonalPlannerItem,
} from "../../domain/personal-planner.ts";

export interface FounderPersonalPlannerRepositoryPort {
  get(context: FounderWorkspaceContext): Promise<PersonalPlannerDocument>;
  replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    items: readonly PersonalPlannerItem[],
  ): Promise<PersonalPlannerDocument | null>;
}

export type FounderPersonalPlannerResult =
  | { readonly ok: true; readonly document: PersonalPlannerDocument }
  | {
      readonly ok: false;
      readonly code: "forbidden" | "invalid_input" | "version_conflict";
      readonly message: string;
      readonly currentVersion?: number;
    };

/**
 * Founder-only Planner use case. No organization membership, principal, or
 * configurable role/permission lookup is involved in this application service.
 */
export class FounderPersonalPlannerService {
  private readonly repository: FounderPersonalPlannerRepositoryPort;

  constructor(dependencies: { readonly repository: FounderPersonalPlannerRepositoryPort }) {
    this.repository = dependencies.repository;
  }

  async read(context: FounderWorkspaceContext): Promise<FounderPersonalPlannerResult> {
    if (!context || context.actorKind !== "founder") {
      return { ok: false, code: "forbidden", message: "Only the Founder can access the personal Planner." };
    }
    return { ok: true, document: await this.repository.get(context) };
  }

  async replace(
    context: FounderWorkspaceContext,
    expectedVersion: number,
    inputItems: unknown,
  ): Promise<FounderPersonalPlannerResult> {
    if (!context || context.actorKind !== "founder") {
      return { ok: false, code: "forbidden", message: "Only the Founder can update the personal Planner." };
    }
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

    const saved = await this.repository.replace(context, expectedVersion, items);
    if (saved) return { ok: true, document: saved };

    const current = await this.repository.get(context);
    return {
      ok: false,
      code: "version_conflict",
      message: "The Planner changed on another device. The latest cloud version was not overwritten; reload it before trying again.",
      currentVersion: current.version,
    };
  }
}
