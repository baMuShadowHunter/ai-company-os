import type { Task } from "./task.ts";
import { canonicalizeSourcePayload, fingerprintSourceRecord } from "./source-import-identity.ts";

export const TASK_READINESS_APPROVAL_ACTION = "task.ready";
export const TASK_READINESS_APPROVAL_POLICY = "task-readiness-approval-v1";

export interface PlanTaskApprovalProvenance {
  readonly planId: string;
  readonly workItemId: string;
  readonly sourcePlanVersion: number;
  readonly departmentId: string;
  readonly accountableManagerProfileId: string;
  readonly accountableManagerTitle: string;
  readonly suggestedSpecialistTitle: string;
  readonly requiredCapability: string;
  readonly deliverable: string;
  readonly evidenceRequirement: string;
  readonly riskLevel: "low" | "medium" | "high";
  readonly requiresCeoApproval: boolean;
  readonly suggestedSpecialistProfileId: string;
}

export interface TaskReadinessApprovalBinding {
  readonly actionType: typeof TASK_READINESS_APPROVAL_ACTION;
  readonly target: { readonly resourceType: "task"; readonly resourceId: string };
  readonly payloadHash: string;
  readonly payloadSnapshot: string;
}

export function createTaskReadinessApprovalBinding(
  task: Task,
  provenance: PlanTaskApprovalProvenance,
): TaskReadinessApprovalBinding {
  if (!task || task.state !== "draft" || task.requiresCeoApproval !== true ||
      !task.accountableOwnerPrincipalId || !task.scope ||
      !Array.isArray(task.acceptanceCriteria) || task.acceptanceCriteria.length === 0 ||
      !provenance || provenance.requiresCeoApproval !== true ||
      !Number.isSafeInteger(provenance.sourcePlanVersion) || provenance.sourcePlanVersion < 1 ||
      !provenance.planId.trim() || !provenance.workItemId.trim() ||
      !provenance.departmentId.trim() || !provenance.accountableManagerProfileId.trim() || !provenance.accountableManagerTitle.trim() || !provenance.suggestedSpecialistTitle.trim() || !provenance.requiredCapability.trim() ||
      !provenance.deliverable.trim() || !provenance.evidenceRequirement.trim() ||
      !provenance.suggestedSpecialistProfileId.trim()) {
    throw new TypeError("A valid high-risk plan task and complete provenance are required for readiness approval.");
  }
  const payload = {
    schemaVersion: TASK_READINESS_APPROVAL_POLICY,
    task: {
      id: task.id,
      organizationId: task.organizationId,
      projectId: task.projectId,
      version: task.version,
      state: task.state,
      title: task.title,
      description: task.description,
      createdByPrincipalId: task.createdByPrincipalId,
      accountableOwnerPrincipalId: task.accountableOwnerPrincipalId,
      assigneePrincipalId: task.assigneePrincipalId,
      scope: task.scope,
      acceptanceCriteria: task.acceptanceCriteria,
      workCycle: task.workCycle,
    },
    source: {
      planId: provenance.planId,
      workItemId: provenance.workItemId,
      sourcePlanVersion: provenance.sourcePlanVersion,
      departmentId: provenance.departmentId,
      accountableManagerProfileId: provenance.accountableManagerProfileId,
      accountableManagerTitle: provenance.accountableManagerTitle,
      suggestedSpecialistTitle: provenance.suggestedSpecialistTitle,
      requiredCapability: provenance.requiredCapability,
      deliverable: provenance.deliverable,
      evidenceRequirement: provenance.evidenceRequirement,
      riskLevel: provenance.riskLevel,
      requiresCeoApproval: provenance.requiresCeoApproval,
      suggestedSpecialistProfileId: provenance.suggestedSpecialistProfileId,
    },
  };
  const payloadSnapshot = canonicalizeSourcePayload(payload);
  return {
    actionType: TASK_READINESS_APPROVAL_ACTION,
    target: { resourceType: "task", resourceId: task.id },
    payloadHash: fingerprintSourceRecord(TASK_READINESS_APPROVAL_POLICY, payload),
    payloadSnapshot,
  };
}

export class TaskReadinessApprovalAlreadyRequestedError extends Error {
  readonly approvalRequestId: string;
  constructor(approvalRequestId: string) { super("A readiness approval request for this exact task snapshot already exists."); this.name = "TaskReadinessApprovalAlreadyRequestedError"; this.approvalRequestId = approvalRequestId; }
}

export class TaskReadinessApprovalSnapshotConflictError extends Error {
  constructor(message = "A different task readiness snapshot is already awaiting a CEO decision.") { super(message); this.name = "TaskReadinessApprovalSnapshotConflictError"; }
}
