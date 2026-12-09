export type WorkforceProfileKind = "human" | "ai";
export type WorkforceProfileRoleLevel = "executive" | "manager" | "specialist";
export type WorkforceProfileStatus = "planned" | "active" | "suspended" | "retired";
export type WorkforcePrincipalKind = "human" | "agent";

export interface WorkforceRoleCharter {
  readonly mission: string;
  readonly expertise: string;
  readonly competencyLimits: string;
  readonly deliverables: string;
  readonly qualityStandards: string;
  readonly decisionRights: string;
  readonly successMeasures: string;
  readonly capabilities: readonly string[];
}

export interface WorkforceProfile {
  readonly id: string;
  readonly organizationId: string;
  readonly name: string;
  readonly title: string;
  readonly departmentId: string;
  readonly kind: WorkforceProfileKind;
  readonly roleLevel: WorkforceProfileRoleLevel;
  readonly reportsToProfileId: string | null;
  readonly principalId: string | null;
  readonly principalKind: WorkforcePrincipalKind | null;
  readonly status: WorkforceProfileStatus;
  readonly charter: WorkforceRoleCharter;
  readonly charterVersion: number;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewWorkforceProfile {
  readonly id: string;
  readonly organizationId: string;
  readonly name: string;
  readonly title: string;
  readonly departmentId: string;
  readonly kind: WorkforceProfileKind;
  readonly roleLevel: WorkforceProfileRoleLevel;
  readonly reportsToProfileId?: string | null;
  readonly charter: WorkforceRoleCharter;
  readonly createdAt: string;
}

export interface WorkforceProfileTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type WorkforceProfileCommand =
  | { readonly type: "assign_principal"; readonly principalId: string; readonly principalKind: WorkforcePrincipalKind }
  | { readonly type: "revise_charter"; readonly charter: WorkforceRoleCharter }
  | { readonly type: "set_reporting_line"; readonly reportsToProfileId: string | null }
  | { readonly type: "activate" }
  | { readonly type: "suspend"; readonly reason: string }
  | { readonly type: "resume" }
  | { readonly type: "retire"; readonly reason: string };

export type WorkforceProfileErrorCode =
  | "invalid_context"
  | "invalid_profile"
  | "invalid_charter"
  | "invalid_capability"
  | "invalid_transition"
  | "version_conflict"
  | "missing_principal"
  | "principal_kind_mismatch"
  | "missing_reason"
  | "self_reporting_line";

export interface WorkforceProfileTransitionEvent {
  readonly type: "workforce_profile.transitioned";
  readonly workforceProfileId: string;
  readonly organizationId: string;
  readonly from: WorkforceProfileStatus;
  readonly to: WorkforceProfileStatus;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly charterVersion: number;
  readonly reason: string;
}

export type WorkforceProfileTransitionResult =
  | { readonly ok: true; readonly profile: WorkforceProfile; readonly event: WorkforceProfileTransitionEvent }
  | { readonly ok: false; readonly code: WorkforceProfileErrorCode; readonly message: string };

const CAPABILITY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function validRoleLevel(value: unknown): value is WorkforceProfileRoleLevel {
  return value === "executive" || value === "manager" || value === "specialist";
}

function validProfileKind(value: unknown): value is WorkforceProfileKind {
  return value === "human" || value === "ai";
}

function validCharter(value: unknown): value is WorkforceRoleCharter {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const charter = value as Partial<WorkforceRoleCharter>;
  return (
    typeof charter.mission === "string" &&
    typeof charter.expertise === "string" &&
    typeof charter.competencyLimits === "string" &&
    typeof charter.deliverables === "string" &&
    typeof charter.qualityStandards === "string" &&
    typeof charter.decisionRights === "string" &&
    typeof charter.successMeasures === "string" &&
    Array.isArray(charter.capabilities) &&
    charter.capabilities.every((capability) => typeof capability === "string")
  );
}

function validCapabilities(capabilities: readonly string[]): boolean {
  return new Set(capabilities).size === capabilities.length &&
    capabilities.every((capability) => CAPABILITY_PATTERN.test(capability));
}

export function workforceCharterComplete(charter: WorkforceRoleCharter): boolean {
  return (
    !!charter &&
    ["mission", "expertise", "competencyLimits", "deliverables", "qualityStandards", "decisionRights", "successMeasures"]
      .every((field) => nonBlank(charter[field as keyof WorkforceRoleCharter])) &&
    charter.capabilities.length > 0 &&
    validCapabilities(charter.capabilities)
  );
}

function failure(
  code: WorkforceProfileErrorCode,
  message: string,
): WorkforceProfileTransitionResult {
  return { ok: false, code, message };
}

export function createWorkforceProfile(input: NewWorkforceProfile): WorkforceProfile {
  if (!input || typeof input !== "object") throw new TypeError("A workforce profile input is required.");
  if (
    !nonBlank(input.id) ||
    !nonBlank(input.organizationId) ||
    !nonBlank(input.name) ||
    !nonBlank(input.title) ||
    !nonBlank(input.departmentId) ||
    !validProfileKind(input.kind) ||
    !validRoleLevel(input.roleLevel) ||
    !validTimestamp(input.createdAt) ||
    (input.reportsToProfileId !== undefined && input.reportsToProfileId !== null &&
      (!nonBlank(input.reportsToProfileId) || input.reportsToProfileId === input.id)) ||
    !validCharter(input.charter)
  ) {
    throw new TypeError("Workforce profile identity, department, role level, reporting line and charter structure are required.");
  }
  if (!validCapabilities(input.charter.capabilities)) {
    throw new TypeError("Capabilities must be unique lowercase IDs containing letters, numbers and hyphens.");
  }

  return {
    id: input.id,
    organizationId: input.organizationId,
    name: input.name.trim(),
    title: input.title.trim(),
    departmentId: input.departmentId.trim(),
    kind: input.kind,
    roleLevel: input.roleLevel,
    reportsToProfileId: input.reportsToProfileId ?? null,
    principalId: null,
    principalKind: null,
    status: "planned",
    charter: { ...input.charter, capabilities: [...input.charter.capabilities] },
    charterVersion: 1,
    version: 0,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

/**
 * Pure workforce-position lifecycle. Cross-profile manager existence, reporting
 * cycles, principal status, authorization and persistence belong to application
 * services. Role level/capabilities never grant permissions by themselves.
 */
export function transitionWorkforceProfile(
  profile: WorkforceProfile,
  command: WorkforceProfileCommand,
  context: WorkforceProfileTransitionContext,
): WorkforceProfileTransitionResult {
  if (!profile || typeof profile !== "object" || !command || typeof command !== "object") {
    return failure("invalid_context", "A workforce profile, command and transition context are required.");
  }
  if (
    !context ||
    !nonBlank(context.actorPrincipalId) ||
    !Number.isInteger(context.expectedVersion) ||
    context.expectedVersion < 0 ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_context", "Actor, expected version and valid timestamp are required.");
  }
  if (context.expectedVersion !== profile.version) {
    return failure("version_conflict", "The workforce profile changed; reload it before applying this command.");
  }
  if (profile.status === "retired") {
    return failure("invalid_transition", "A retired workforce profile is terminal.");
  }

  let next: WorkforceProfile = profile;
  let reason: string = command.type;

  switch (command.type) {
    case "assign_principal": {
      if (profile.status !== "planned") return failure("invalid_transition", "A principal can only be assigned before profile activation.");
      if (!nonBlank(command.principalId)) return failure("missing_principal", "A principal ID is required.");
      const expectedKind: WorkforcePrincipalKind = profile.kind === "human" ? "human" : "agent";
      if (command.principalKind !== expectedKind) {
        return failure("principal_kind_mismatch", "Human positions require a human principal; AI positions require an agent principal.");
      }
      next = { ...profile, principalId: command.principalId, principalKind: command.principalKind };
      reason = "Workforce position assigned to a canonical principal.";
      break;
    }

    case "revise_charter": {
      if (profile.status === "active") {
        return failure("invalid_transition", "Suspend an active profile before revising its role charter.");
      }
      if (!validCharter(command.charter)) return failure("invalid_charter", "A complete role-charter structure is required.");
      if (!validCapabilities(command.charter.capabilities)) {
        return failure("invalid_capability", "Capabilities must be unique lowercase IDs containing letters, numbers and hyphens.");
      }
      next = {
        ...profile,
        charter: { ...command.charter, capabilities: [...command.charter.capabilities] },
        charterVersion: profile.charterVersion + 1,
      };
      reason = "Role charter revised as a new version.";
      break;
    }

    case "set_reporting_line": {
      if (profile.status === "suspended") return failure("invalid_transition", "A suspended profile's reporting line cannot be changed.");
      if (command.reportsToProfileId !== null &&
        (!nonBlank(command.reportsToProfileId) || command.reportsToProfileId === profile.id)) {
        return failure("self_reporting_line", "A profile cannot report to itself.");
      }
      next = { ...profile, reportsToProfileId: command.reportsToProfileId };
      reason = "Workforce reporting line updated.";
      break;
    }

    case "activate": {
      if (profile.status !== "planned") return failure("invalid_transition", "Only a planned workforce profile can be activated.");
      if (!profile.principalId || !profile.principalKind) return failure("missing_principal", "Assign a canonical human or agent principal before activation.");
      if (!workforceCharterComplete(profile.charter)) return failure("invalid_charter", "A complete role charter and at least one declared capability are required before activation.");
      next = { ...profile, status: "active" };
      reason = "Workforce profile activated.";
      break;
    }

    case "suspend": {
      if (profile.status !== "active") return failure("invalid_transition", "Only an active workforce profile can be suspended.");
      if (!nonBlank(command.reason)) return failure("missing_reason", "A reason is required to suspend a workforce profile.");
      next = { ...profile, status: "suspended" };
      reason = command.reason.trim();
      break;
    }

    case "resume": {
      if (profile.status !== "suspended") return failure("invalid_transition", "Only a suspended workforce profile can be resumed.");
      if (!profile.principalId || !profile.principalKind || !workforceCharterComplete(profile.charter)) {
        return failure("invalid_charter", "A valid principal assignment and complete role charter are required to resume.");
      }
      next = { ...profile, status: "active" };
      reason = "Workforce profile resumed.";
      break;
    }

    case "retire": {
      if (!nonBlank(command.reason)) return failure("missing_reason", "A reason is required to retire a workforce profile.");
      next = { ...profile, status: "retired" };
      reason = command.reason.trim();
      break;
    }

    default:
      return failure("invalid_transition", "The workforce profile command is not recognized.");
  }

  const updated: WorkforceProfile = {
    ...next,
    version: profile.version + 1,
    updatedAt: context.occurredAt,
  };

  return {
    ok: true,
    profile: updated,
    event: {
      type: "workforce_profile.transitioned",
      workforceProfileId: profile.id,
      organizationId: profile.organizationId,
      from: profile.status,
      to: updated.status,
      actorPrincipalId: context.actorPrincipalId,
      occurredAt: context.occurredAt,
      previousVersion: profile.version,
      newVersion: updated.version,
      charterVersion: updated.charterVersion,
      reason,
    },
  };
}
