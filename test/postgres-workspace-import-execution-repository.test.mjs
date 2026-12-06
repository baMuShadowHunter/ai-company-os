import test from "node:test";
import assert from "node:assert/strict";
import { PostgresWorkspaceImportExecutionRepository } from "../src/infrastructure/postgres/workspace-import-execution-repository.ts";
import { createImportApprovalBinding } from "../src/domain/import-approval-binding.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const workspaceId = "workspace-a";
const actorId = "20000000-0000-4000-8000-000000000001";
const executorId = "44000000-0000-4000-8000-000000000004";
const approvalRequestId = "a1000000-0000-4000-8000-000000000001";
const sourceRecords = {
  projects: [{ id: "local-project-1", key: "local-project", name: "Local Project", status: "active", owner: "local-person-1" }],
  tasks: [{ id: "local-task-1", projectId: "local-project-1", title: "Build page", description: "Create landing page", accountableManagerProfileId: "local-person-1", acceptanceCriteria: [] }],
  people: [{ id: "local-person-1", name: "Project owner" }],
};
const mappings = [{ localPersonId: "local-person-1", principalId: actorId }];
const resolution = resolveImportPrincipalMappings({
  people: sourceRecords.people, projects: sourceRecords.projects, tasks: sourceRecords.tasks,
  directory: [{ id: actorId, status: "active" }], mappings,
});
const preview = {
  workspaceId, generatedAt: "2026-12-06T10:00:00.000Z",
  sourceCounts: { projects: 1, tasks: 1, people: 1, decisions: 0, plans: 0 },
  cloudCounts: { projects: 0, tasks: 0 }, cloudVersions: { projects: [], tasks: [] },
  projects: [{ localProjectId: "local-project-1", status: "candidate_create", cloudStatusMapping: "direct" }],
  tasks: [{ localTaskId: "local-task-1", status: "manual_identity_review" }],
  writesEnabled: false,
};
const decisions = [
  { sourceRecordKind: "project", sourceRecordId: "local-project-1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
  { sourceRecordKind: "task", sourceRecordId: "local-task-1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.tasks[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
];
const binding = createImportApprovalBinding({
  organizationId, sourceWorkspaceId: workspaceId, mappingContractVersion: "mapping-v1",
  preview, decisions, sourceRecords, reviewedPrincipalMappings: mappings,
  principalMappingResolution: resolution,
});
const snapshotRow = {
  actionType: binding.actionType, targetResourceType: binding.target.resourceType,
  targetResourceId: binding.target.resourceId, payloadHash: binding.payloadHash,
  previewHash: binding.previewHash, payloadSnapshot: binding.immutableSnapshot,
};
const approvedRow = {
  id: approvalRequestId, organizationId, requesterPrincipalId: actorId, state: "approved", version: 2,
  actionType: binding.actionType, targetResourceType: binding.target.resourceType,
  targetResourceId: binding.target.resourceId, payloadHash: binding.payloadHash,
  policyVersion: "policy-v1", expiresAt: "2026-12-07T10:00:00.000Z",
  decisionOutcome: "approved", decidedByPrincipalId: actorId, decidedAt: "2026-12-06T10:05:00.000Z",
  decisionReason: "CEO reviewed the exact import", decisionFindings: [],
  revokedByPrincipalId: null, revocationReason: null, expiredAt: null,
  consumedByPrincipalId: null, consumedAt: null,
  createdAt: "2026-12-06T10:00:00.000Z", updatedAt: "2026-12-06T10:05:00.000Z",
};
const input = { organizationId, approvalRequestId, expectedApprovalVersion: 2, executorPrincipalId: executorId };

function fakePool({ failOnLedger = false } = {}) {
  const state = { calls: [], begins: 0, commits: 0, rollbacks: 0, releases: 0, ledgerWrites: 0 };
  const client = {
    async query(sql, values = []) {
      const text = String(sql).replace(/\s+/g, " ").trim();
      state.calls.push({ text, values });
      if (text.startsWith("BEGIN")) { state.begins += 1; return { rows: [], rowCount: 0 }; }
      if (text === "COMMIT") { state.commits += 1; return { rows: [], rowCount: 0 }; }
      if (text === "ROLLBACK") { state.rollbacks += 1; return { rows: [], rowCount: 0 }; }
      if (text.startsWith("SELECT id, organization_id AS \"organizationId\"")) return { rows: [approvedRow], rowCount: 1 };
      if (text.includes("FROM public.approval_payload_snapshots")) return { rows: [snapshotRow], rowCount: 1 };
      if (text.includes("FROM public.workspace_import_ledger")) return { rows: [], rowCount: 0 };
      if (text.includes("company_os_lock_workspace_import_executor")) return { rows: [{ authorized: true }], rowCount: 1 };
      if (text.includes("company_os_lock_workspace_import_approval_grant")) return { rows: [{ authorized: true }], rowCount: 1 };
      if (text.includes("FROM public.principal_memberships")) {
        return { rows: [{ principalId: actorId }, { principalId: executorId }], rowCount: 2 };
      }
      if (text.startsWith("SELECT id,version,status FROM public.projects")) return { rows: [], rowCount: 0 };
      if (text.startsWith("SELECT id,version,project_id AS \"projectId\"")) return { rows: [], rowCount: 0 };
      if (text.startsWith("INSERT INTO public.projects")) {
        return { rows: [{ id: values[0], version: 0, status: values[6] }], rowCount: 1 };
      }
      if (text.startsWith("INSERT INTO public.tasks")) {
        return { rows: [{ id: values[0], version: 0 }], rowCount: 1 };
      }
      if (text.startsWith("INSERT INTO public.task_acceptance_criteria")) return { rows: [], rowCount: 1 };
      if (text.startsWith("INSERT INTO public.workspace_import_ledger")) {
        state.ledgerWrites += 1;
        if (failOnLedger) throw new Error("simulated ledger write failure");
        return { rows: [], rowCount: 1 };
      }
      if (text.startsWith("UPDATE public.approval_requests")) return { rows: [{ ...approvedRow, state: "consumed", version: 3 }], rowCount: 1 };
      if (text.startsWith("INSERT INTO public.approval_events")) return { rows: [], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release() { state.releases += 1; },
  };
  return { pool: { async connect() { return client; } }, state };
}

test("executes project, task, ledger and approval consumption on one transaction/client", async () => {
  const { pool, state } = fakePool();
  const repository = new PostgresWorkspaceImportExecutionRepository(pool, () => "2026-12-06T11:00:00.000Z");
  const result = await repository.execute(input);
  assert.equal(result.status, "executed");
  assert.equal(result.approvalVersion, 3);
  assert.equal(result.records.length, 2);
  assert.equal(state.begins, 1);
  assert.equal(state.commits, 1);
  assert.equal(state.rollbacks, 0);
  assert.equal(state.releases, 1);
  assert.equal(state.ledgerWrites, 2);
  const projectInsert = state.calls.find((call) => call.text.startsWith("INSERT INTO public.projects"));
  const taskInsert = state.calls.find((call) => call.text.startsWith("INSERT INTO public.tasks"));
  const approvalUpdate = state.calls.find((call) => call.text.startsWith("UPDATE public.approval_requests"));
  const eventInsert = state.calls.find((call) => call.text.startsWith("INSERT INTO public.approval_events"));
  const commitIndex = state.calls.findIndex((call) => call.text === "COMMIT");
  assert.ok(projectInsert && taskInsert && approvalUpdate && eventInsert);
  assert.equal(taskInsert.values[2], projectInsert.values[0], "task must reference the project created earlier in this transaction");
  assert.ok(state.calls.indexOf(projectInsert) < state.calls.indexOf(taskInsert));
  assert.ok(state.calls.indexOf(taskInsert) < state.calls.findIndex((call) => call.text.startsWith("INSERT INTO public.workspace_import_ledger")));
  assert.ok(state.calls.indexOf(eventInsert) < commitIndex);
  assert.equal(eventInsert.values[4], executorId);
});

test("rolls back all target writes if a later ledger insert fails", async () => {
  const { pool, state } = fakePool({ failOnLedger: true });
  const repository = new PostgresWorkspaceImportExecutionRepository(pool, () => "2026-12-06T11:00:00.000Z");
  await assert.rejects(repository.execute(input), /simulated ledger write failure/);
  assert.equal(state.begins, 1);
  assert.equal(state.commits, 0);
  assert.equal(state.rollbacks, 1);
  assert.equal(state.releases, 1);
  assert.equal(state.calls.some((call) => call.text.startsWith("UPDATE public.approval_requests")), false);
  assert.equal(state.calls.some((call) => call.text.startsWith("INSERT INTO public.approval_events")), false);
});
