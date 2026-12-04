export type DepartmentStatus = "active" | "archived";
export interface Department {
  readonly id: string;
  readonly organizationId: string;
  readonly name: string;
  readonly purpose: string;
  readonly parentDepartmentId: string | null;
  readonly managerProfileId: string | null;
  readonly status: DepartmentStatus;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
export interface NewDepartment {
  readonly id: string;
  readonly organizationId: string;
  readonly name: string;
  readonly purpose: string;
  readonly parentDepartmentId?: string | null;
  readonly createdAt: string;
}
export interface DepartmentTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}
export type DepartmentCommand =
  | { readonly type: "rename"; readonly name: string }
  | { readonly type: "revise_purpose"; readonly purpose: string }
  | { readonly type: "set_parent"; readonly parentDepartmentId: string | null }
  | { readonly type: "assign_manager"; readonly managerProfileId: string | null }
  | { readonly type: "archive"; readonly reason: string }
  | { readonly type: "reactivate" };
export type DepartmentErrorCode =
  | "invalid_context" | "invalid_department" | "invalid_transition"
  | "version_conflict" | "invalid_name" | "invalid_purpose"
  | "self_parent" | "missing_reason";
export interface DepartmentTransitionEvent {
  readonly type: "department.transitioned";
  readonly departmentId: string;
  readonly organizationId: string;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly from: DepartmentStatus;
  readonly to: DepartmentStatus;
  readonly reason: string;
}
export type DepartmentTransitionResult =
  | { readonly ok: true; readonly department: Department; readonly event: DepartmentTransitionEvent }
  | { readonly ok: false; readonly code: DepartmentErrorCode; readonly message: string };

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function nonBlank(value: unknown): value is string { return typeof value === "string" && value.trim().length > 0; }
function validTime(value: unknown): value is string { return nonBlank(value) && Number.isFinite(Date.parse(value)); }
function failure(code: DepartmentErrorCode, message: string): DepartmentTransitionResult { return { ok: false, code, message }; }

export function createDepartment(input: NewDepartment): Department {
  if (!input || typeof input !== "object" ||
      !nonBlank(input.id) || input.id.length > 64 || !ID_PATTERN.test(input.id) ||
      !nonBlank(input.organizationId) || !validTime(input.createdAt)) {
    throw new TypeError("A URL-safe department ID, organization and valid creation timestamp are required.");
  }
  if (!nonBlank(input.name) || input.name.trim().length > 120) {
    throw new TypeError("Department name must contain between 1 and 120 characters.");
  }
  if (typeof input.purpose !== "string" || input.purpose.trim().length > 2000) {
    throw new TypeError("Department purpose must be a string of at most 2,000 characters.");
  }
  if (input.parentDepartmentId !== undefined && input.parentDepartmentId !== null &&
      (!nonBlank(input.parentDepartmentId) || input.parentDepartmentId === input.id)) {
    throw new TypeError("A department cannot be its own parent.");
  }
  return {
    id: input.id,
    organizationId: input.organizationId,
    name: input.name.trim(),
    purpose: input.purpose.trim(),
    parentDepartmentId: input.parentDepartmentId ?? null,
    managerProfileId: null,
    status: "active",
    version: 0,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

export function transitionDepartment(
  department: Department,
  command: DepartmentCommand,
  context: DepartmentTransitionContext,
): DepartmentTransitionResult {
  if (!department || typeof department !== "object" || !command || typeof command !== "object") {
    return failure("invalid_context", "A department, command and transition context are required.");
  }
  if (!context || !nonBlank(context.actorPrincipalId) ||
      !Number.isInteger(context.expectedVersion) || context.expectedVersion < 0 ||
      !validTime(context.occurredAt)) {
    return failure("invalid_context", "Actor, expected version and valid timestamp are required.");
  }
  if (context.expectedVersion !== department.version) {
    return failure("version_conflict", "The department changed; reload it before applying this command.");
  }
  if (department.status === "archived" && command.type !== "reactivate") {
    return failure("invalid_transition", "An archived department must be reactivated before it can be changed.");
  }
  let next: Department = department;
  let reason: string = command.type;
  switch (command.type) {
    case "rename":
      if (!nonBlank(command.name) || command.name.trim().length > 120) return failure("invalid_name", "Department name must contain between 1 and 120 characters.");
      next = { ...department, name: command.name.trim() };
      reason = "Department renamed.";
      break;
    case "revise_purpose":
      if (typeof command.purpose !== "string" || command.purpose.trim().length > 2000) return failure("invalid_purpose", "Department purpose must be at most 2,000 characters.");
      next = { ...department, purpose: command.purpose.trim() };
      reason = "Department purpose revised.";
      break;
    case "set_parent":
      if (command.parentDepartmentId !== null && (!nonBlank(command.parentDepartmentId) || command.parentDepartmentId === department.id)) return failure("self_parent", "A department cannot be its own parent.");
      next = { ...department, parentDepartmentId: command.parentDepartmentId };
      reason = "Department parent changed.";
      break;
    case "assign_manager":
      if (command.managerProfileId !== null && !nonBlank(command.managerProfileId)) return failure("invalid_department", "A manager profile ID or null is required.");
      next = { ...department, managerProfileId: command.managerProfileId };
      reason = command.managerProfileId ? "Department manager assigned." : "Department manager unassigned.";
      break;
    case "archive":
      if (!nonBlank(command.reason)) return failure("missing_reason", "A reason is required to archive a department.");
      next = { ...department, status: "archived" };
      reason = command.reason.trim();
      break;
    case "reactivate":
      if (department.status !== "archived") return failure("invalid_transition", "Only an archived department can be reactivated.");
      next = { ...department, status: "active" };
      reason = "Department reactivated.";
      break;
    default:
      return failure("invalid_transition", "The department command is not recognized.");
  }
  const updated: Department = { ...next, version: department.version + 1, updatedAt: context.occurredAt };
  return {
    ok: true,
    department: updated,
    event: {
      type: "department.transitioned",
      departmentId: department.id,
      organizationId: department.organizationId,
      actorPrincipalId: context.actorPrincipalId,
      occurredAt: context.occurredAt,
      previousVersion: department.version,
      newVersion: updated.version,
      from: department.status,
      to: updated.status,
      reason,
    },
  };
}
