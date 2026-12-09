import type { OrganizationContext } from "../identity/organization-context.ts";

export type PersonalPlannerKind = "task" | "event" | "reminder" | "note";
export type PersonalPlannerPriority = "urgent" | "high" | "medium" | "low";
export type PersonalPlannerStatus = "open" | "done";

export interface PersonalPlannerItem {
  readonly id: string;
  readonly title: string;
  readonly kind: PersonalPlannerKind;
  readonly priority: PersonalPlannerPriority;
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly details: string;
  readonly status: PersonalPlannerStatus;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface PersonalPlannerDocument {
  readonly items: readonly PersonalPlannerItem[];
  readonly version: number;
  readonly updatedAt: string | null;
}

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

const kinds = new Set<PersonalPlannerKind>(["task", "event", "reminder", "note"]);
const priorities = new Set<PersonalPlannerPriority>(["urgent", "high", "medium", "low"]);
const statuses = new Set<PersonalPlannerStatus>(["open", "done"]);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string): boolean {
  if (value === "") return true;
  if (!DATE.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validTimestamp(value: unknown): boolean {
  return typeof value === "string" && value.length <= 64 && Number.isFinite(Date.parse(value));
}

function normalizeItems(value: unknown): readonly PersonalPlannerItem[] | null {
  if (!Array.isArray(value) || value.length > 2000) return null;
  const ids = new Set<string>();
  const normalized: PersonalPlannerItem[] = [];

  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const item = raw as Record<string, unknown>;
    const priority = item.priority === undefined ? "medium" : item.priority;

    if (
      typeof item.id !== "string" || item.id.trim().length === 0 || item.id.length > 120 ||
      ids.has(item.id) ||
      typeof item.title !== "string" || item.title.trim().length === 0 || item.title.length > 180 ||
      typeof item.kind !== "string" || !kinds.has(item.kind as PersonalPlannerKind) ||
      typeof priority !== "string" || !priorities.has(priority as PersonalPlannerPriority) ||
      typeof item.date !== "string" || !validDate(item.date) ||
      typeof item.startTime !== "string" || (item.startTime !== "" && !TIME.test(item.startTime)) ||
      typeof item.endTime !== "string" || (item.endTime !== "" && !TIME.test(item.endTime)) ||
      (item.endTime !== "" && item.startTime === "") ||
      (item.startTime !== "" && item.endTime !== "" && item.endTime <= item.startTime) ||
      typeof item.details !== "string" || item.details.length > 12000 ||
      typeof item.status !== "string" || !statuses.has(item.status as PersonalPlannerStatus) ||
      (item.createdAt !== undefined && !validTimestamp(item.createdAt)) ||
      (item.updatedAt !== undefined && !validTimestamp(item.updatedAt))
    ) return null;

    ids.add(item.id);
    normalized.push({
      id: item.id,
      title: item.title.trim(),
      kind: item.kind as PersonalPlannerKind,
      priority: priority as PersonalPlannerPriority,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      details: item.details,
      status: item.status as PersonalPlannerStatus,
      ...(item.createdAt !== undefined ? { createdAt: item.createdAt as string } : {}),
      ...(item.updatedAt !== undefined ? { updatedAt: item.updatedAt as string } : {}),
    });
  }

  return normalized;
}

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
    const items = normalizeItems(inputItems);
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
