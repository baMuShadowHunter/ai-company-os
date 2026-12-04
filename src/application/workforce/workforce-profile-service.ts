import type { OrganizationContext } from "../identity/organization-context.ts";
import {
  createWorkforceProfile,
  transitionWorkforceProfile,
  type NewWorkforceProfile,
  type WorkforceProfile,
  type WorkforceProfileCommand,
  type WorkforceProfileKind,
  type WorkforceRoleCharter,
  type WorkforceProfileRoleLevel,
} from "../../domain/workforce-profile.ts";

export type WorkforceManagementPermission =
  | "workforce.read"
  | "workforce.assignment.manage"
  | "agent.profile.configure";

export interface WorkforceAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: WorkforceManagementPermission;
    readonly resourceId?: string;
  }): Promise<boolean>;
}

export interface WorkforceProfileRepositoryPort {
  create(profile: WorkforceProfile, actorPrincipalId: string): Promise<WorkforceProfile>;
  findById(organizationId: string, profileId: string): Promise<WorkforceProfile | null>;
  list(organizationId: string): Promise<readonly WorkforceProfile[]>;
  update(profile: WorkforceProfile, expectedVersion: number, actorPrincipalId: string): Promise<WorkforceProfile | null>;
}

export interface WorkforcePrincipalSnapshot {
  readonly principalId: string;
  readonly kind: "human" | "agent" | "service" | "runtime_worker";
  readonly status: "active" | "suspended" | "revoked" | "archived";
}

export interface WorkforcePrincipalReader {
  findById(organizationId: string, principalId: string): Promise<WorkforcePrincipalSnapshot | null>;
}

export interface WorkforceIdGenerator { next(): string; }
export interface WorkforceClock { now(): string; }

export interface CreateWorkforceProfileCommand {
  readonly name: string;
  readonly title: string;
  readonly departmentId: string;
  readonly kind: WorkforceProfileKind;
  readonly roleLevel: WorkforceProfileRoleLevel;
  readonly reportsToProfileId?: string | null;
  readonly charter: WorkforceRoleCharter;
}

export type WorkforceServiceErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid_input"
  | "version_conflict"
  | "manager_not_available"
  | "reporting_cycle"
  | "principal_not_active"
  | "principal_kind_mismatch"
  | "invalid_transition";

export type WorkforceServiceResult =
  | { readonly ok: true; readonly profile: WorkforceProfile; readonly event?: ReturnType<typeof transitionWorkforceProfile> extends infer R ? R extends { ok: true; event: infer E } ? E : never : never }
  | { readonly ok: false; readonly code: WorkforceServiceErrorCode; readonly message: string };

export interface WorkforceProfileServiceDependencies {
  readonly authorization: WorkforceAuthorizationPort;
  readonly profiles: WorkforceProfileRepositoryPort;
  readonly principals: WorkforcePrincipalReader;
  readonly ids: WorkforceIdGenerator;
  readonly clock: WorkforceClock;
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function permissionFor(kind: WorkforceProfileKind): WorkforceManagementPermission {
  return kind === "ai" ? "agent.profile.configure" : "workforce.assignment.manage";
}

export class WorkforceProfileService {
  private readonly dependencies: WorkforceProfileServiceDependencies;

  constructor(dependencies: WorkforceProfileServiceDependencies) {
    this.dependencies = dependencies;
  }

  private async authorized(
    context: OrganizationContext,
    permission: WorkforceManagementPermission,
    resourceId?: string,
  ): Promise<boolean> {
    return this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission,
      ...(resourceId ? { resourceId } : {}),
    });
  }

  private async validateManager(
    organizationId: string,
    profileId: string,
    managerProfileId: string | null,
  ): Promise<"manager_not_available" | "reporting_cycle" | null> {
    if (managerProfileId === null) return null;
    if (!nonBlank(managerProfileId) || managerProfileId === profileId) return "reporting_cycle";

    const profiles = await this.dependencies.profiles.list(organizationId);
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    const manager = byId.get(managerProfileId);
    if (
      !manager ||
      manager.organizationId !== organizationId ||
      manager.status !== "active" ||
      (manager.roleLevel !== "executive" && manager.roleLevel !== "manager")
    ) {
      return "manager_not_available";
    }

    const visited = new Set<string>();
    let cursor: WorkforceProfile | undefined = manager;
    while (cursor) {
      if (cursor.id === profileId || visited.has(cursor.id)) return "reporting_cycle";
      visited.add(cursor.id);
      cursor = cursor.reportsToProfileId ? byId.get(cursor.reportsToProfileId) : undefined;
    }
    return null;
  }

  async create(
    context: OrganizationContext,
    command: CreateWorkforceProfileCommand,
  ): Promise<WorkforceServiceResult> {
    if (!command || typeof command !== "object") {
      return { ok: false, code: "invalid_input", message: "A workforce profile command is required." };
    }
    const permission = permissionFor(command.kind);
    if (!(await this.authorized(context, permission))) {
      return { ok: false, code: "forbidden", message: "The principal cannot configure this workforce profile." };
    }

    const id = this.dependencies.ids.next();
    const managerError = await this.validateManager(
      context.organizationId,
      id,
      command.reportsToProfileId ?? null,
    );
    if (managerError) {
      return {
        ok: false,
        code: managerError,
        message: managerError === "manager_not_available"
          ? "The reporting manager must be an active executive or manager in this organization."
          : "The requested reporting line would create a cycle.",
      };
    }

    let profile: WorkforceProfile;
    try {
      const input: NewWorkforceProfile = {
        ...command,
        id,
        organizationId: context.organizationId,
        createdAt: this.dependencies.clock.now(),
      };
      profile = createWorkforceProfile(input);
    } catch (error) {
      if (error instanceof TypeError) {
        return { ok: false, code: "invalid_input", message: error.message };
      }
      throw error;
    }

    return { ok: true, profile: await this.dependencies.profiles.create(profile, context.principalId) };
  }

  async get(
    context: OrganizationContext,
    profileId: string,
  ): Promise<WorkforceServiceResult> {
    if (!nonBlank(profileId)) {
      return { ok: false, code: "invalid_input", message: "A workforce profile ID is required." };
    }
    if (!(await this.authorized(context, "workforce.read", profileId))) {
      return { ok: false, code: "forbidden", message: "The principal cannot read this workforce profile." };
    }
    const profile = await this.dependencies.profiles.findById(context.organizationId, profileId);
    return profile && profile.organizationId === context.organizationId
      ? { ok: true, profile }
      : { ok: false, code: "not_found", message: "The workforce profile was not found." };
  }

  async transition(
    context: OrganizationContext,
    profileId: string,
    command: WorkforceProfileCommand,
    expectedVersion: number,
  ): Promise<WorkforceServiceResult> {
    if (!nonBlank(profileId) || !Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A profile ID and non-negative expected version are required." };
    }

    if (!(await this.authorized(context, "workforce.read", profileId))) {
      return { ok: false, code: "forbidden", message: "The principal cannot read this workforce profile." };
    }
    const current = await this.dependencies.profiles.findById(context.organizationId, profileId);
    if (!current || current.organizationId !== context.organizationId) {
      return { ok: false, code: "not_found", message: "The workforce profile was not found." };
    }

    const permission = command?.type === "set_reporting_line"
      ? "workforce.assignment.manage"
      : permissionFor(current.kind);
    if (!(await this.authorized(context, permission, profileId))) {
      return { ok: false, code: "forbidden", message: "The principal cannot change this workforce profile." };
    }

    if (command?.type === "assign_principal") {
      const principal = await this.dependencies.principals.findById(context.organizationId, command.principalId);
      if (!principal || principal.status !== "active") {
        return { ok: false, code: "principal_not_active", message: "Only an active canonical principal can be assigned to a workforce profile." };
      }
      const expectedKind = current.kind === "human" ? "human" : "agent";
      if (principal.kind !== expectedKind) {
        return { ok: false, code: "principal_kind_mismatch", message: "The principal kind does not match the workforce profile kind." };
      }
    }

    if (command?.type === "set_reporting_line") {
      const managerError = await this.validateManager(
        context.organizationId,
        profileId,
        command.reportsToProfileId,
      );
      if (managerError) {
        return {
          ok: false,
          code: managerError,
          message: managerError === "manager_not_available"
            ? "The reporting manager must be an active executive or manager in this organization."
            : "The requested reporting line would create a cycle.",
        };
      }
    }

    const result = transitionWorkforceProfile(current, command, {
      actorPrincipalId: context.principalId,
      expectedVersion,
      occurredAt: this.dependencies.clock.now(),
    });
    if (!result.ok) {
      return {
        ok: false,
        code: result.code === "version_conflict" ? "version_conflict" : "invalid_transition",
        message: result.message,
      };
    }

    const saved = await this.dependencies.profiles.update(result.profile, expectedVersion, context.principalId);
    if (!saved) {
      return { ok: false, code: "version_conflict", message: "The workforce profile changed before this update could be saved." };
    }
    return { ok: true, profile: saved, event: result.event };
  }
}
