import type { OrganizationContext } from "../identity/organization-context.ts";
import type { TaskService } from "../tasks/task-service.ts";
import type { TaskRepositoryPort } from "../tasks/task-service.ts";
import { createTaskReadinessApprovalBinding, TASK_READINESS_APPROVAL_POLICY, TaskReadinessApprovalAlreadyRequestedError, TaskReadinessApprovalSnapshotConflictError } from "../../domain/task-readiness-approval.ts";
import { ApprovalForbiddenError, type ApprovalPayloadSnapshot, type ApprovalService } from "./approval-service.ts";

export interface TaskReadinessApprovalPolicy {
  resolve(input: { readonly context: OrganizationContext; readonly requestedAt: string }): Promise<{
    readonly policyVersion: string; readonly expiresAt: string;
  }>;
}
export interface TaskReadinessApprovalClock { now(): string; }
export type TaskReadinessApprovalResult =
  | { readonly ok: true; readonly approvalRequestId: string; readonly state: "requested"; readonly payloadHash: string; readonly alreadyRequested: boolean }
  | { readonly ok: false; readonly code: "forbidden" | "not_found" | "invalid_input" | "version_conflict" | "invalid_transition" | "policy_unavailable" | "approval_submission_failed"; readonly message: string };

export class TaskReadinessApprovalService {
  private readonly tasks: Pick<TaskService, "get">;
  private readonly repository: Pick<TaskRepositoryPort, "findPlanTaskApprovalContext">;
  private readonly approvals: ApprovalService;
  private readonly policy: TaskReadinessApprovalPolicy;
  private readonly clock: TaskReadinessApprovalClock;

  constructor(input: {
    readonly tasks: Pick<TaskService, "get">;
    readonly repository: Pick<TaskRepositoryPort, "findPlanTaskApprovalContext">;
    readonly approvals: ApprovalService;
    readonly policy: TaskReadinessApprovalPolicy;
    readonly clock: TaskReadinessApprovalClock;
  }) {
    this.tasks = input.tasks;
    this.repository = input.repository;
    this.approvals = input.approvals;
    this.policy = input.policy;
    this.clock = input.clock;
  }

  async request(context: OrganizationContext, taskId: string, expectedTaskVersion: number): Promise<TaskReadinessApprovalResult> {
    if (typeof taskId !== "string" || !taskId.trim() || !Number.isSafeInteger(expectedTaskVersion) || expectedTaskVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A task ID and non-negative expected task version are required." };
    }
    const found = await this.tasks.get(context, taskId);
    if (!found.ok) return { ok: false, code: found.code === "forbidden" ? "forbidden" : found.code === "not_found" ? "not_found" : "invalid_input", message: found.message };
    const task = found.task;
    if (task.accountableOwnerPrincipalId !== context.principalId) {
      return { ok: false, code: "forbidden", message: "Only the task's accountable owner can request its CEO readiness approval." };
    }
    if (task.version !== expectedTaskVersion) {
      return { ok: false, code: "version_conflict", message: "The task changed. Refresh it and review the current task contract before requesting approval." };
    }
    if (task.state !== "draft" || task.requiresCeoApproval !== true) {
      return { ok: false, code: "invalid_transition", message: "Only a Draft plan task explicitly requiring CEO approval can request readiness approval." };
    }
    const provenance = await this.repository.findPlanTaskApprovalContext(context.organizationId, task.id);
    if (!provenance) return { ok: false, code: "invalid_transition", message: "The task no longer has approved-plan provenance requiring CEO approval." };

    let binding;
    try {
      binding = createTaskReadinessApprovalBinding(task, provenance);
    } catch (error) {
      return { ok: false, code: "invalid_input", message: error instanceof Error ? error.message : "The task approval snapshot is invalid." };
    }

    const requestedAt = this.clock.now();
    let policy: { readonly policyVersion: string; readonly expiresAt: string };
    try {
      policy = await this.policy.resolve({ context, requestedAt });
      if (!Number.isFinite(Date.parse(requestedAt)) || !policy || typeof policy.policyVersion !== "string" ||
          !policy.policyVersion.trim() || policy.policyVersion.length > 200 ||
          typeof policy.expiresAt !== "string" || !Number.isFinite(Date.parse(policy.expiresAt)) ||
          Date.parse(policy.expiresAt) <= Date.parse(requestedAt)) {
        throw new TypeError("The task readiness approval policy returned an invalid version or expiry.");
      }
    } catch {
      return { ok: false, code: "policy_unavailable", message: "A valid server-side task readiness approval policy and expiry could not be established. No approval request was created." };
    }

    if (task.readinessApprovalState === "requested") {
      if (task.readinessApprovalPayloadHash !== binding.payloadHash || !task.readinessApprovalId) {
        return { ok: false, code: "invalid_transition", message: "A different readiness approval is already awaiting a CEO decision. Resolve it before changing or resubmitting this task." };
      }
      return { ok: true, approvalRequestId: task.readinessApprovalId, state: "requested", payloadHash: binding.payloadHash, alreadyRequested: true };
    }
    if (task.readinessApprovalState === "approved") {
      return { ok: false, code: "invalid_transition", message: "The task has an approved readiness record but is still Draft. Refresh and ask an administrator to investigate the inconsistent state." };
    }
    if ((task.readinessApprovalState === "rejected" || task.readinessApprovalState === "changes_requested") &&
        task.readinessApprovalPayloadHash === binding.payloadHash) {
      return { ok: false, code: "invalid_transition", message: "Revise the task using the CEO's findings before requesting readiness approval again." };
    }

    const snapshot: ApprovalPayloadSnapshot = {
      actionType: binding.actionType,
      target: binding.target,
      payloadHash: binding.payloadHash,
      previewHash: null,
      payloadSnapshot: binding.payloadSnapshot,
    };
    try {
      const result = await this.approvals.createRequest(context, {
        type: "request",
        actionType: binding.actionType,
        target: binding.target,
        payloadHash: binding.payloadHash,
        policyVersion: policy.policyVersion || TASK_READINESS_APPROVAL_POLICY,
        expiresAt: policy.expiresAt,
      }, snapshot);
      if (!result.ok) return { ok: false, code: "approval_submission_failed", message: result.message };
      return { ok: true, approvalRequestId: result.approval.id, state: "requested", payloadHash: binding.payloadHash, alreadyRequested: false };
    } catch (error) {
      if (error instanceof TaskReadinessApprovalAlreadyRequestedError) return { ok: true, approvalRequestId: error.approvalRequestId, state: "requested", payloadHash: binding.payloadHash, alreadyRequested: true };
      if (error instanceof TaskReadinessApprovalSnapshotConflictError) return { ok: false, code: "invalid_transition", message: error.message };
      if (error instanceof ApprovalForbiddenError) return { ok: false, code: "forbidden", message: "Approval request permission is not active for this principal." };
      return { ok: false, code: "approval_submission_failed", message: "The task readiness approval request could not be persisted. No task state was changed." };
    }
  }
}
