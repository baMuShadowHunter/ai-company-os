import type { VerifiedWorkspaceImportApproval } from "./approved-workspace-import.ts";
import type { ReviewedImportDecision } from "./import-approval-binding.ts";
import { fingerprintSourceRecord } from "./source-import-identity.ts";

export interface WorkspaceImportExecutionPlan {
  readonly organizationId: string;
  readonly sourceWorkspaceId: string;
  readonly approvalRequestId: string;
  readonly approvalVersion: number;
  readonly approvalPayloadHash: string;
  readonly executingPrincipalId: string;
  readonly mappingContractVersion: string;
  readonly projects: readonly ProjectImportPlan[];
  readonly tasks: readonly TaskImportPlan[];
}
export interface ProjectImportPlan {
  readonly sourceRecordId: string;
  readonly sourceFingerprint: string;
  readonly idempotencyKey: string;
  readonly action: "create" | "reuse" | "skip";
  readonly targetProjectId: string | null;
  readonly expectedTargetVersion: number | null;
  readonly key: string | null;
  readonly name: string | null;
  readonly ownerPrincipalId: string | null;
  readonly createdByPrincipalId: string | null;
  readonly status: "active" | "archived" | null;
  readonly ledgerEvidence: Readonly<Record<string, unknown>>;
}
export interface TaskImportPlan {
  readonly sourceRecordId: string;
  readonly idempotencyKey: string;
  readonly sourceFingerprint: string;
  readonly action: "create" | "reuse" | "skip";
  readonly targetTaskId: string | null;
  readonly expectedTargetVersion: number | null;
  readonly projectReference: { readonly kind: "existing"; readonly id: string } | { readonly kind: "created"; readonly sourceProjectId: string } | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly accountableOwnerPrincipalId: string | null;
  readonly state: "draft" | null;
  readonly createdByPrincipalId: string | null;
  readonly acceptanceCriteria: readonly { readonly id: string; readonly description: string }[];
  readonly ledgerEvidence: Readonly<Record<string, unknown>>;
}
export class WorkspaceImportPlanError extends Error {
  constructor(message: string) { super(message); this.name = "WorkspaceImportPlanError"; }
}
const PROJECT_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new WorkspaceImportPlanError(`Approved ${label} must be an object.`);
  return value as Record<string, unknown>;
}
function requiredText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new WorkspaceImportPlanError(`Approved ${label} must contain 1–${max} characters.`);
  return value.trim();
}
function decisionMap(decisions: readonly ReviewedImportDecision[]): Map<string, ReviewedImportDecision> {
  const map = new Map<string, ReviewedImportDecision>();
  for (const decision of decisions) {
    const key = `${decision.sourceRecordKind}:${decision.sourceRecordId}`;
    if (map.has(key)) throw new WorkspaceImportPlanError("Approved import decisions contain duplicate source identities.");
    map.set(key, decision);
  }
  return map;
}
/**
 * Converts a verified, CEO-approved immutable snapshot into a loss-aware execution plan.
 * This is deliberately pure: it does not authorize, lock, persist, consume approvals or write cloud data.
 * Every original source record is carried into ledgerEvidence so fields not represented by the
 * current cloud schema remain auditable instead of being silently discarded.
 */
export function buildWorkspaceImportExecutionPlan(input: {
  readonly verified: VerifiedWorkspaceImportApproval;
  readonly actorPrincipalId: string;
  readonly newId: () => string;
}): WorkspaceImportExecutionPlan {
  const { verified } = input;
  const actorPrincipalId = requiredText(input.actorPrincipalId, "execution actor principal ID", 128);
  if (!UUID.test(actorPrincipalId)) throw new WorkspaceImportPlanError("Execution actor must be an authenticated principal UUID.");
  if (typeof input.newId !== "function") throw new WorkspaceImportPlanError("A server-side target ID generator is required.");
  const { approval, binding, snapshot } = verified;
  const decisions = decisionMap(snapshot.decisions);
  const projectSources = snapshot.sourceRecords.projects.map((value) => object(value, "project source record"));
  const taskSources = snapshot.sourceRecords.tasks.map((value) => object(value, "task source record"));
  const projectsBySource = new Map<string, ProjectImportPlan>();
  const projects: ProjectImportPlan[] = projectSources.map((source) => {
    const sourceRecordId = requiredText(source.id, "project source ID", 200);
    const decision = decisions.get(`project:${sourceRecordId}`);
    if (!decision) throw new WorkspaceImportPlanError(`Project ${sourceRecordId} has no approved decision.`);
    const targetProjectId = decision.action === "create" ? requiredText(input.newId(), "generated project ID", 128)
      : decision.action === "reuse" ? requiredText(decision.targetRecordId, "reused project target ID", 128) : null;
    if (targetProjectId && !UUID.test(targetProjectId)) throw new WorkspaceImportPlanError("Project target IDs must be UUIDs.");
    let key: string | null = null, name: string | null = null, ownerPrincipalId: string | null = null;
    let status: "active" | "archived" | null = null;
    if (decision.action === "create") {
      key = requiredText(source.key, "project key", 48);
      if (!PROJECT_KEY.test(key)) throw new WorkspaceImportPlanError(`Project ${sourceRecordId} has a key unsupported by the cloud schema; correct it before approval.`);
      name = requiredText(source.name, "project name", 120);
      const owners = snapshot.principalMappings.resolved.projectOwnerPrincipalIds as Record<string, unknown>;
      ownerPrincipalId = requiredText(owners[sourceRecordId], "reviewed project owner principal", 128);
      const previewProjects = snapshot.preview.projects;
      if (!Array.isArray(previewProjects)) throw new WorkspaceImportPlanError("Approved preview project classifications are missing.");
      const preview = previewProjects.find((item) => !!item && typeof item === "object" && !Array.isArray(item) &&
        (item as Record<string, unknown>).localProjectId === sourceRecordId) as Record<string, unknown> | undefined;
      if (!preview) throw new WorkspaceImportPlanError(`Project ${sourceRecordId} is absent from the approved preview.`);
      if (preview.cloudStatusMapping === "requires_review" && decision.statusDecision !== "active" && decision.statusDecision !== "archived") {
        throw new WorkspaceImportPlanError(`Project ${sourceRecordId} needs an explicit cloud status decision.`);
      }
      status = decision.statusDecision === "archived" ? "archived" : "active";
    }
    const plan: ProjectImportPlan = Object.freeze({
      sourceRecordId, sourceFingerprint: decision.sourceFingerprint, idempotencyKey: fingerprintSourceRecord("workspace-import-idempotency-v1", { approvalRequestId: approval.id, sourceWorkspaceId: snapshot.preview.workspaceId, sourceRecordKind: "project", sourceRecordId }), action: decision.action,
      targetProjectId, expectedTargetVersion: decision.expectedTargetVersion,
      key, name, ownerPrincipalId, createdByPrincipalId: decision.action === "create" ? actorPrincipalId : null, status,
      ledgerEvidence: Object.freeze({ sourceRecord: source, reviewedDecision: decision, mappingContractVersion: snapshot.mappingContractVersion, previewHash: binding.previewHash, actorPrincipalId }),
    });
    projectsBySource.set(sourceRecordId, plan);
    return plan;
  });
  const tasks: TaskImportPlan[] = taskSources.map((source) => {
    const sourceRecordId = requiredText(source.id, "task source ID", 200);
    const decision = decisions.get(`task:${sourceRecordId}`);
    if (!decision) throw new WorkspaceImportPlanError(`Task ${sourceRecordId} has no approved decision.`);
    let targetTaskId: string | null = null;
    if (decision.action === "create") targetTaskId = requiredText(input.newId(), "generated task ID", 128);
    if (decision.action === "reuse") targetTaskId = requiredText(decision.targetRecordId, "reused task target ID", 128);
    if (targetTaskId && !UUID.test(targetTaskId)) throw new WorkspaceImportPlanError("Task target IDs must be UUIDs.");
    let projectReference: TaskImportPlan["projectReference"] = null;
    let title: string | null = null, description: string | null = null, accountableOwnerPrincipalId: string | null = null;
    let state: "draft" | null = null, createdByPrincipalId: string | null = null;
    let acceptanceCriteria: readonly { readonly id: string; readonly description: string }[] = [];
    if (decision.action !== "skip") {
      const localProjectId = requiredText(source.projectId, "task parent project ID", 200);
      const parent = projectsBySource.get(localProjectId);
      if (!parent || parent.action === "skip" || !parent.targetProjectId) throw new WorkspaceImportPlanError(`Task ${sourceRecordId} has no executable approved parent project.`);
      projectReference = parent.action === "create"
        ? Object.freeze({ kind: "created" as const, sourceProjectId: localProjectId })
        : Object.freeze({ kind: "existing" as const, id: parent.targetProjectId });
      if (decision.action === "create") {
        title = requiredText(source.title, "task title", 200);
        if (typeof source.description !== "string" || source.description.length > 20000) throw new WorkspaceImportPlanError(`Task ${sourceRecordId} description exceeds the cloud schema limit.`);
        description = source.description;
        state = "draft";
        createdByPrincipalId = actorPrincipalId;
        const owners = snapshot.principalMappings.resolved.taskAccountableOwnerPrincipalIds as Record<string, unknown>;
        accountableOwnerPrincipalId = owners[sourceRecordId] == null ? null : requiredText(owners[sourceRecordId], "reviewed task accountable owner principal", 128);
        const rawCriteria = source.acceptanceCriteria;
        if (rawCriteria !== undefined && rawCriteria !== null) {
          if (!Array.isArray(rawCriteria) || rawCriteria.some((item) => !item || typeof item !== "object" || Array.isArray(item) ||
            typeof (item as Record<string, unknown>).id !== "string" || typeof (item as Record<string, unknown>).description !== "string")) {
            throw new WorkspaceImportPlanError(`Task ${sourceRecordId} acceptance criteria need an explicit supported ID/description structure; no lossy conversion is allowed.`);
          }
          acceptanceCriteria = Object.freeze(rawCriteria.map((item) => {
            const criterion = item as Record<string, unknown>;
            return Object.freeze({ id: requiredText(criterion.id, "acceptance criterion ID", 120), description: requiredText(criterion.description, "acceptance criterion description", 2000) });
          }));
        }
      }
    }
    return Object.freeze({
      sourceRecordId, sourceFingerprint: decision.sourceFingerprint, idempotencyKey: fingerprintSourceRecord("workspace-import-idempotency-v1", { approvalRequestId: approval.id, sourceWorkspaceId: snapshot.preview.workspaceId, sourceRecordKind: "task", sourceRecordId }), action: decision.action,
      targetTaskId, expectedTargetVersion: decision.expectedTargetVersion,
      projectReference, title, description, accountableOwnerPrincipalId, state, createdByPrincipalId, acceptanceCriteria,
      ledgerEvidence: Object.freeze({ sourceRecord: source, reviewedDecision: decision, mappingContractVersion: snapshot.mappingContractVersion, previewHash: binding.previewHash, actorPrincipalId }),
    });
  });
  return Object.freeze({
    organizationId: approval.organizationId, sourceWorkspaceId: requiredText(snapshot.preview.workspaceId, "approved source workspace ID", 200),
    approvalRequestId: approval.id, approvalVersion: approval.version,
    approvalPayloadHash: requiredText(approval.payloadHash, "approved payload hash", 80), executingPrincipalId: actorPrincipalId, mappingContractVersion: snapshot.mappingContractVersion,
    projects: Object.freeze(projects), tasks: Object.freeze(tasks),
  });
}
