import type { OrganizationContext } from "../identity/organization-context.ts";
import {
  createDraftTask,
  transitionTask,
  type NewDraftTask,
  type Task,
  type TaskCommand,
  type TaskTransitionEvent,
} from "../../domain/task.ts";

export interface PageRequest { readonly limit: number; readonly offset: number; }
export interface PageResult<T> { readonly items: readonly T[]; readonly total: number; readonly limit: number; readonly offset: number; }
function validPage(page: PageRequest): boolean { return Number.isInteger(page.limit) && page.limit >= 1 && page.limit <= 100 && Number.isInteger(page.offset) && page.offset >= 0 && page.offset <= 1000000; }

export type TaskPermission =
  | "task.create" | "task.read" | "task.update" | "task.assign"
  | "task.cancel" | "task.review.submit" | "execution.admit";

export interface TaskAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: TaskPermission;
    readonly resourceId?: string;
  }): Promise<boolean>;
}

export interface TaskRepositoryPort {
  create(task: Task): Promise<Task>;
  findById(organizationId: string, taskId: string): Promise<Task | null>;
  update(task: Task, expectedVersion: number): Promise<Task | null>;
  list(organizationId: string, page: PageRequest & { readonly projectId?: string }): Promise<PageResult<Task>>;
  requiresPlanTaskApproval(organizationId: string, taskId: string): Promise<boolean>;
  findPlanTaskApprovalContext(organizationId: string, taskId: string): Promise<import("../../domain/task-readiness-approval.ts").PlanTaskApprovalProvenance | null>;
}

export interface TaskIdGenerator { next(): string; }
export interface TaskClock { now(): string; }

export interface CreateTaskCommand {
  readonly projectId: string;
  readonly title: string;
  readonly description: string;
  readonly accountableOwnerPrincipalId?: string | null;
  readonly scope?: { readonly resourceType: string; readonly resourceId: string } | null;
  readonly acceptanceCriteria?: readonly { readonly id: string; readonly description: string }[];
}

export type TaskServiceErrorCode =
  | "forbidden" | "not_found" | "invalid_input" | "version_conflict"
  | "invalid_transition" | "unsupported_transition" | "owner_not_active_member"
  | "assignee_not_active_member" | "project_not_found" | "approval_required" | "approval_pending";

export type TaskServiceResult =
  | { readonly ok: true; readonly task: Task; readonly event?: TaskTransitionEvent }
  | { readonly ok: false; readonly code: TaskServiceErrorCode; readonly message: string };

export class TaskReadinessApprovalPendingError extends Error {
  constructor() {
    super("This task is awaiting a CEO readiness decision. Its reviewed contract cannot be changed until the request is resolved or expires.");
    this.name = "TaskReadinessApprovalPendingError";
  }
}

export class TaskConflictError extends Error {
  constructor() { super("Task identity already exists in this organization."); this.name = "TaskConflictError"; }
}
export class TaskProjectNotFoundError extends Error {
  constructor() { super("The selected active project does not exist in this organization."); this.name = "TaskProjectNotFoundError"; }
}
export class TaskPrincipalNotActiveMemberError extends Error {
  readonly principalRole: "owner" | "assignee";
  constructor(principalRole: "owner" | "assignee") {
    super(`Task ${principalRole} must be an active organization member.`);
    this.name = "TaskPrincipalNotActiveMemberError";
    this.principalRole = principalRole;
  }
}
export class TaskVersionConflictError extends Error {
  constructor() { super("Task version changed before the update could be committed."); this.name = "TaskVersionConflictError"; }
}

export interface TaskServiceDependencies {
  readonly authorization: TaskAuthorizationPort;
  readonly repository: TaskRepositoryPort;
  readonly ids: TaskIdGenerator;
  readonly clock: TaskClock;
}

/**
 * Task use cases. Identity and organization come only from the authenticated
 * boundary. Resource authorization precedes repository access; tenant RLS and
 * relational constraints remain independent enforcement layers.
 *
 * Review decisions and review submission are deliberately gated until the
 * evidence registry and a distinct reviewer permission contract exist.
 */
export class TaskService {
  private readonly dependencies: TaskServiceDependencies;

  constructor(dependencies: TaskServiceDependencies) {
    this.dependencies = dependencies;
  }

  async create(context: OrganizationContext, command: CreateTaskCommand): Promise<TaskServiceResult> {
    if (!command || typeof command !== "object") {
      return { ok: false, code: "invalid_input", message: "A task command is required." };
    }
    if (
      typeof command.projectId !== "string" || command.projectId.trim().length === 0 ||
      typeof command.title !== "string" || command.title.trim().length === 0 ||
      command.title.trim().length > 200 ||
      typeof command.description !== "string" || command.description.length > 20000
    ) {
      return { ok: false, code: "invalid_input", message: "A project, task title (1–200 characters) and description (up to 20,000 characters) are required." };
    }
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "task.create",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot create tasks in this organization." };

    let task: Task;
    try {
      const input: NewDraftTask = {
        id: this.dependencies.ids.next(),
        organizationId: context.organizationId,
        projectId: command.projectId,
        title: command.title,
        description: command.description,
        createdByPrincipalId: context.principalId,
        accountableOwnerPrincipalId: command.accountableOwnerPrincipalId,
        scope: command.scope,
        acceptanceCriteria: command.acceptanceCriteria,
        createdAt: this.dependencies.clock.now(),
      };
      task = createDraftTask(input);
    } catch (error) {
      if (error instanceof TypeError) return { ok: false, code: "invalid_input", message: error.message };
      throw error;
    }

    try {
      return { ok: true, task: await this.dependencies.repository.create(task) };
    } catch (error) {
      if (error instanceof TaskConflictError) return { ok: false, code: "invalid_input", message: error.message };
      if (error instanceof TaskProjectNotFoundError) return { ok: false, code: "project_not_found", message: error.message };
      if (error instanceof TaskPrincipalNotActiveMemberError) return { ok: false, code: "owner_not_active_member", message: error.message };
      throw error;
    }
  }

  async list(context: OrganizationContext, page: PageRequest & { readonly projectId?: string }): Promise<{ readonly ok: true; readonly page: PageResult<Task> } | { readonly ok: false; readonly code: "forbidden" | "invalid_input"; readonly message: string }> {
    if (!validPage(page) || (page.projectId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(page.projectId))) return { ok: false, code: "invalid_input", message: "Page limit must be 1–100, offset must be between 0 and 1,000,000, and projectId must be a UUID." };
    const allowed = await this.dependencies.authorization.isAllowed({ actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "task.read" });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot list tasks in this organization." };
    return { ok: true, page: await this.dependencies.repository.list(context.organizationId, page) };
  }

  async get(context: OrganizationContext, taskId: string): Promise<TaskServiceResult> {
    if (typeof taskId !== "string" || taskId.trim().length === 0) {
      return { ok: false, code: "invalid_input", message: "A task ID is required." };
    }
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "task.read",
      resourceId: taskId,
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot read this task." };
    const task = await this.dependencies.repository.findById(context.organizationId, taskId);
    return task
      ? { ok: true, task }
      : { ok: false, code: "not_found", message: "The requested task was not found." };
  }

  async transition(
    context: OrganizationContext,
    taskId: string,
    command: TaskCommand,
    expectedVersion: number,
  ): Promise<TaskServiceResult> {
    if (!Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A non-negative expected version is required." };
    }
    if (command?.type === "review" || command?.type === "submit_for_review") {
      return {
        ok: false,
        code: "unsupported_transition",
        message: "Review actions are gated until evidence verification and independent-review authorization are implemented.",
      };
    }
    const permission: TaskPermission =
      command?.type === "assign" ? "task.assign" :
      command?.type === "cancel" ? "task.cancel" :
      command?.type === "start" ? "execution.admit" : "task.update";

    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission,
      resourceId: taskId,
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot perform this task action." };

    const current = await this.dependencies.repository.findById(context.organizationId, taskId);
    if (!current) return { ok: false, code: "not_found", message: "The requested task was not found." };
    if (command?.type === "revise_draft" && current.readinessApprovalState === "requested") {
      return { ok: false, code: "approval_pending", message: "This task is awaiting a CEO readiness decision. The reviewed snapshot is locked until the request is resolved." };
    }
    const occurredAt = this.dependencies.clock.now();
    const result = transitionTask(current, command, {
      actorPrincipalId: context.principalId,
      expectedVersion,
      occurredAt,
    });
    if (!result.ok) {
      return {
        ok: false,
        code: result.code === "version_conflict" ? "version_conflict" : "invalid_transition",
        message: result.message,
      };
    }
    if (command?.type === "mark_ready" && await this.dependencies.repository.requiresPlanTaskApproval(context.organizationId, taskId)) {
      return { ok: false, code: "approval_required", message: "This plan work item requires a separate CEO approval before it can be marked ready. Plan approval and draft-task creation do not grant high-risk execution approval." };
    }
    try {
      const saved = await this.dependencies.repository.update(result.task, expectedVersion);
      if (!saved) return { ok: false, code: "version_conflict", message: "Task version changed before the update could be committed." };
      return { ok: true, task: saved, event: result.event };
    } catch (error) {
      if (error instanceof TaskReadinessApprovalPendingError) {
        return { ok: false, code: "approval_pending", message: error.message };
      }
      if (error instanceof TaskVersionConflictError) {
        return { ok: false, code: "version_conflict", message: error.message };
      }
      if (error instanceof TaskPrincipalNotActiveMemberError) {
        return {
          ok: false,
          code: error.principalRole === "assignee" ? "assignee_not_active_member" : "owner_not_active_member",
          message: error.message,
        };
      }
      throw error;
    }
  }
}
