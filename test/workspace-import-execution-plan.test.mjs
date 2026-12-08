import test from "node:test";
import assert from "node:assert/strict";
import { buildWorkspaceImportExecutionPlan, WorkspaceImportPlanError } from "../src/domain/workspace-import-execution-plan.ts";
import { verifyApprovedWorkspaceImport } from "../src/domain/approved-workspace-import.ts";
import { createImportApprovalBinding } from "../src/domain/import-approval-binding.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const workspaceId = "workspace-a";
const actorId = "20000000-0000-4000-8000-000000000001";
const localPersonId = "local-person-1";
const projectId = "81000000-0000-4000-8000-000000000001";
const taskId = "82000000-0000-4000-8000-000000000001";
const sourceRecords = {
  projects: [{ id: "local-project-1", key: "local-project", name: "Local Project", status: "active", owner: localPersonId, managerProfileId: "local-manager" }],
  tasks: [{ id: "local-task-1", projectId: "local-project-1", title: "Build page", description: "Create the landing page", accountableManagerProfileId: localPersonId, assignee: "Legacy teammate", priority: "High", dueDate: "2026-12-10", deliverable: "Landing page", acceptanceCriteria: [] }],
  people: [{ id: localPersonId, name: "Project owner" }],
};
const reviewed = [{ localPersonId, principalId: actorId }];
const resolution = resolveImportPrincipalMappings({
  people: sourceRecords.people, projects: sourceRecords.projects, tasks: sourceRecords.tasks,
  directory: [{ id: actorId, status: "active" }], mappings: reviewed,
});
const preview = {
  workspaceId, generatedAt: "2026-12-06T10:00:00.000Z",
  sourceCounts: { projects: 1, tasks: 1, people: 1, decisions: 0, plans: 0 },
  cloudCounts: { projects: 0, tasks: 0 },
  cloudVersions: { projects: [], tasks: [] },
  projects: [{ localProjectId: "local-project-1", status: "candidate_create", cloudStatusMapping: "direct" }],
  tasks: [{ localTaskId: "local-task-1", status: "manual_identity_review" }],
  writesEnabled: false,
};
const decisions = [
  { sourceRecordKind: "project", sourceRecordId: "local-project-1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
  { sourceRecordKind: "task", sourceRecordId: "local-task-1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.tasks[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
];
function verified(source = sourceRecords) {
  const binding = createImportApprovalBinding({
    organizationId, sourceWorkspaceId: workspaceId, mappingContractVersion: "mapping-v1",
    preview, decisions: decisions.map((item) => ({
      ...item, sourceFingerprint: fingerprintSourceRecord("mapping-v1", source[item.sourceRecordKind === "project" ? "projects" : "tasks"][0]),
    })),
    sourceRecords: source, reviewedPrincipalMappings: reviewed,
    principalMappingResolution: resolveImportPrincipalMappings({
      people: source.people, projects: source.projects, tasks: source.tasks,
      directory: [{ id: actorId, status: "active" }], mappings: reviewed,
    }),
  });
  const snapshot = { actionType: binding.actionType, target: binding.target, payloadHash: binding.payloadHash, previewHash: binding.previewHash, payloadSnapshot: binding.immutableSnapshot };
  const approval = {
    id: "a1000000-0000-4000-8000-000000000001", organizationId, requesterPrincipalId: actorId,
    state: "approved", version: 2, actionType: binding.actionType, target: binding.target,
    payloadHash: binding.payloadHash, policyVersion: "policy-v1", expiresAt: "2026-12-07T10:00:00.000Z",
    decision: { outcome: "approved", decidedByPrincipalId: actorId, decidedAt: "2026-12-06T10:05:00.000Z", payloadHash: binding.payloadHash, reason: "Reviewed", findings: [] },
    revokedByPrincipalId: null, revocationReason: null, expiredAt: null, consumedByPrincipalId: null, consumedAt: null,
    createdAt: "2026-12-06T10:00:00.000Z", updatedAt: "2026-12-06T10:05:00.000Z",
  };
  return verifyApprovedWorkspaceImport({ organizationId, sourceWorkspaceId: workspaceId, approval, snapshot, now: "2026-12-06T11:00:00.000Z" });
}
function build(value = verified()) {
  let next = 0;
  const ids = [projectId, taskId];
  return buildWorkspaceImportExecutionPlan({ verified: value, actorPrincipalId: actorId, newId: () => ids[next++] });
}

test("plans project-before-task creation and maps only cloud-supported fields", () => {
  const plan = build();
  assert.equal(plan.organizationId, organizationId);
  assert.equal(plan.sourceWorkspaceId, workspaceId);
  assert.equal(plan.projects[0].targetProjectId, projectId);
  assert.match(plan.projects[0].idempotencyKey, /^sha256:[a-f0-9]{64}$/);
  assert.equal(plan.projects[0].ownerPrincipalId, actorId);
  assert.equal(plan.projects[0].status, "active");
  assert.equal(plan.tasks[0].targetTaskId, taskId);
  assert.match(plan.tasks[0].idempotencyKey, /^sha256:[a-f0-9]{64}$/);
  assert.notEqual(plan.projects[0].idempotencyKey, plan.tasks[0].idempotencyKey);
  assert.deepEqual(plan.tasks[0].projectReference, { kind: "created", sourceProjectId: "local-project-1" });
  assert.equal(plan.tasks[0].accountableOwnerPrincipalId, actorId);
  assert.equal(plan.tasks[0].state, "draft");
  assert.equal(plan.tasks[0].createdByPrincipalId, actorId);
  assert.equal(plan.tasks[0].description, "Create the landing page");
});

test("preserves unsupported local task and project fields in immutable ledger evidence", () => {
  const plan = build();
  const taskSource = plan.tasks[0].ledgerEvidence.sourceRecord;
  assert.equal(taskSource.assignee, "Legacy teammate");
  assert.equal(taskSource.priority, "High");
  assert.equal(taskSource.dueDate, "2026-12-10");
  assert.equal(taskSource.deliverable, "Landing page");
  assert.equal(plan.projects[0].ledgerEvidence.sourceRecord.managerProfileId, "local-manager");
});

test("rejects unsupported acceptance-criteria shapes rather than silently dropping them", () => {
  const changed = {
    ...sourceRecords,
    tasks: [{ ...sourceRecords.tasks[0], acceptanceCriteria: ["A plain string criterion"] }],
  };
  assert.throws(() => build(verified(changed)), WorkspaceImportPlanError);
});

test("rejects non-UUID generated target IDs and invalid execution actors", () => {
  assert.throws(() => buildWorkspaceImportExecutionPlan({ verified: verified(), actorPrincipalId: "not-a-uuid", newId: () => projectId }), /authenticated principal UUID/);
  assert.throws(() => buildWorkspaceImportExecutionPlan({ verified: verified(), actorPrincipalId: actorId, newId: () => "not-a-uuid" }), /target IDs must be UUIDs/);
});

test("rejects create decisions whose source project key cannot be stored without normalization", () => {
  const changed = { ...sourceRecords, projects: [{ ...sourceRecords.projects[0], key: "Local Project" }] };
  assert.throws(() => build(verified(changed)), /key unsupported by the cloud schema/);
});
