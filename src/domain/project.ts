export type ProjectStatus = "active" | "archived";

export interface Project {
  readonly id: string;
  readonly organizationId: string;
  readonly key: string;
  readonly name: string;
  readonly ownerPrincipalId: string;
  readonly createdByPrincipalId: string;
  readonly status: ProjectStatus;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
export interface NewProject {
  readonly id: string;
  readonly organizationId: string;
  readonly key: string;
  readonly name: string;
  readonly ownerPrincipalId: string;
  readonly createdByPrincipalId: string;
  readonly createdAt: string;
}
export interface ProjectTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}
export type ProjectCommand =
  | { readonly type: "rename"; readonly name: string }
  | { readonly type: "archive"; readonly reason: string };
export type ProjectErrorCode =
  | "invalid_context" | "version_conflict" | "invalid_transition"
  | "invalid_project_details" | "invalid_project_key"
  | "invalid_project_name" | "missing_reason";
export interface ProjectTransitionEvent {
  readonly type: "project.transitioned";
  readonly projectId: string;
  readonly organizationId: string;
  readonly from: ProjectStatus;
  readonly to: ProjectStatus;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly reason: string;
}
export type ProjectTransitionResult =
  | { readonly ok: true; readonly project: Project; readonly event: ProjectTransitionEvent }
  | { readonly ok: false; readonly code: ProjectErrorCode; readonly message: string };

const PROJECT_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_PROJECT_KEY_LENGTH = 48;
const MAX_PROJECT_NAME_LENGTH = 120;
function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}
function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}
function failure(code: ProjectErrorCode, message: string): ProjectTransitionResult {
  return { ok: false, code, message };
}

/** Pure domain creation; membership, authorization, uniqueness and persistence are external. */
export function createProject(input: NewProject): Project {
  if (!input || typeof input !== "object") throw new TypeError("A project input object is required.");
  if (
    !nonBlank(input.id) || !nonBlank(input.organizationId) ||
    !nonBlank(input.ownerPrincipalId) || !nonBlank(input.createdByPrincipalId) ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Project identity, organization, owner, creator and valid creation timestamp are required.");
  }
  if (
    typeof input.key !== "string" || input.key.length > MAX_PROJECT_KEY_LENGTH ||
    !PROJECT_KEY_PATTERN.test(input.key)
  ) {
    throw new TypeError("Project key must be lowercase URL-safe and at most 48 characters.");
  }
  if (
    typeof input.name !== "string" || input.name.trim().length === 0 ||
    input.name.trim().length > MAX_PROJECT_NAME_LENGTH
  ) {
    throw new TypeError("Project name must contain between 1 and 120 characters.");
  }
  return {
    id: input.id, organizationId: input.organizationId, key: input.key,
    name: input.name.trim(), ownerPrincipalId: input.ownerPrincipalId,
    createdByPrincipalId: input.createdByPrincipalId, status: "active",
    version: 0, createdAt: input.createdAt, updatedAt: input.createdAt,
  };
}

/** Deterministic lifecycle only; application code owns policy, persistence, audit and outbox. */
export function transitionProject(
  project: Project,
  command: ProjectCommand,
  context: ProjectTransitionContext,
): ProjectTransitionResult {
  if (!project || typeof project !== "object") {
    return failure("invalid_context", "A valid project aggregate is required.");
  }
  if (!command || typeof command !== "object") {
    return failure("invalid_transition", "A project command is required.");
  }
  if (
    !context || typeof context !== "object" || !nonBlank(context.actorPrincipalId) ||
    !Number.isInteger(context.expectedVersion) || context.expectedVersion < 0 ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_context", "Actor, expected version and valid timestamp are required.");
  }
  if (context.expectedVersion !== project.version) {
    return failure("version_conflict", `Expected version ${context.expectedVersion}; current version is ${project.version}.`);
  }
  if (project.status !== "active") {
    return failure("invalid_transition", "Archived projects cannot be changed by this lifecycle.");
  }

  let next: Project;
  let reason: string;
  switch (command.type) {
    case "rename":
      if (
        typeof command.name !== "string" || command.name.trim().length === 0 ||
        command.name.trim().length > MAX_PROJECT_NAME_LENGTH
      ) {
        return failure("invalid_project_name", "Project name must contain between 1 and 120 characters.");
      }
      next = { ...project, name: command.name.trim(), version: project.version + 1, updatedAt: context.occurredAt };
      reason = "Project renamed.";
      break;
    case "archive":
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A reason is required to archive a project.");
      }
      next = { ...project, status: "archived", version: project.version + 1, updatedAt: context.occurredAt };
      reason = command.reason.trim();
      break;
    default:
      return failure("invalid_transition", "The project command is not recognized.");
  }
  return {
    ok: true,
    project: next,
    event: {
      type: "project.transitioned", projectId: project.id, organizationId: project.organizationId,
      from: project.status, to: next.status, actorPrincipalId: context.actorPrincipalId,
      occurredAt: context.occurredAt, previousVersion: project.version,
      newVersion: next.version, reason,
    },
  };
}
