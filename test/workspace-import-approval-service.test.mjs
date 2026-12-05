import test from "node:test";
import assert from "node:assert/strict";
import { WorkspaceImportApprovalService } from "../src/application/imports/workspace-import-approval-service.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const principalId = "20000000-0000-4000-8000-000000000001";
const context = { organizationId, principalId, principalKind: "human" };
const sourceWorkspace = {
  workspaceId: "workspace-a",
  projects: [{ id: "local-p1", key: "local-project", name: "Local Project", status: "active", owner: "local-person-1" }],
  tasks: [{ id: "local-t1", projectId: "local-p1", title: "Local Task" }],
  people: [{ id: "local-person-1", name: "Project Owner" }],
};
const principalMappings = [{ localPersonId: "local-person-1", principalId }];
const preview = {
  workspaceId: sourceWorkspace.workspaceId,
  generatedAt: "2026-12-05T10:00:00.000Z",
  sourceCounts: { projects: 1, tasks: 1, people: 1, decisions: 0, plans: 0 },
  cloudCounts: { projects: 0, tasks: 0 },
  cloudVersions: { projects: [], tasks: [] },
  projects: [{ localProjectId: "local-p1", status: "candidate_create", cloudStatusMapping: "direct" }],
  tasks: [{ localTaskId: "local-t1", status: "manual_identity_review" }],
  writesEnabled: false,
};
const resolution = resolveImportPrincipalMappings({
  people: sourceWorkspace.people,
  projects: sourceWorkspace.projects,
  tasks: sourceWorkspace.tasks,
  directory: [{ id: principalId, status: "active" }],
  mappings: principalMappings,
});
const sourceRecords = {
  projects: sourceWorkspace.projects,
  tasks: sourceWorkspace.tasks,
  people: sourceWorkspace.people,
};
const decisions = [
  { sourceRecordKind: "project", sourceRecordId: "local-p1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
  { sourceRecordKind: "task", sourceRecordId: "local-t1", sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.tasks[0]), action: "skip", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
];
function setup(options = {}) {
  const calls = [];
  const prepared = options.prepared ?? { ok: true, preview, principalMappings: resolution, sourceRecords };
  const previews = { async prepare(_context, command) { calls.push(["prepare", command]); return prepared; } };
  const approvals = {
    async createDraft() { calls.push(["draft"]); return { id: "30000000-0000-4000-8000-000000000001", version: 0 }; },
    async transition(_context, id, version, command, snapshot) {
      calls.push(["transition", id, version, command, snapshot]);
      return options.transition ?? { ok: true, approval: { id, state: "requested", version: 1 }, event: {} };
    },
  };
  const policy = { async resolve(input) {
    calls.push(["policy", input]);
    if (options.policyFailure) throw new Error("policy unavailable");
    return { policyVersion: "approval-policy-v1", expiresAt: "2026-12-06T10:00:00.000Z" };
  } };
  const service = new WorkspaceImportApprovalService({
    previews, approvals, policy, clock: { now: () => options.now ?? "2026-12-05T10:00:00.000Z" },
    mappingContractVersion: "mapping-v1",
  });
  return { service, calls };
}
const command = { sourceWorkspace, principalMappings, decisions };

test("submits approval using the server preview and immutable principal mapping snapshot", async () => {
  const { service, calls } = setup();
  const result = await service.submit(context, command);
  assert.equal(result.ok, true);
  assert.deepEqual(calls.map(call => call[0]), ["prepare", "policy", "draft", "transition"]);
  const transition = calls.find(call => call[0] === "transition");
  assert.equal(transition[3].actionType, "company.workspace_import.commit");
  assert.equal(transition[3].payloadHash, transition[4].payloadHash);
  assert.equal(transition[4].previewHash, result.previewHash);
  assert.match(transition[4].payloadSnapshot, /principalMappings/);
  assert.match(transition[4].payloadSnapshot, new RegExp(principalId));
});

test("does not create an approval draft for unresolved principal mappings", async () => {
  const unsafe = { ...resolution, safeToCommit: false, issues: [{ code: "unresolved_reference" }] };
  const { service, calls } = setup({ prepared: { ok: true, preview, principalMappings: unsafe, sourceRecords } });
  const result = await service.submit(context, command);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "unresolved_principal_mapping");
  assert.equal(calls.some(call => call[0] === "draft"), false);
});

test("does not create an approval draft when reviewed decisions are invalid", async () => {
  const { service, calls } = setup();
  const result = await service.submit(context, { ...command, decisions: [] });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_reviewed_decisions");
  assert.equal(calls.some(call => call[0] === "draft"), false);
});

test("requires a valid server-side approval policy before creating a draft", async () => {
  const { service, calls } = setup({ policyFailure: true });
  const result = await service.submit(context, command);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "policy_unavailable");
  assert.equal(calls.some(call => call[0] === "draft"), false);
});

test("reports a failed approval transition and exposes its draft ID for reconciliation", async () => {
  const { service } = setup({ transition: { ok: false, code: "invalid_transition", message: "request rejected" } });
  const result = await service.submit(context, command);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "approval_submission_failed");
    assert.equal(result.approvalDraftId, "30000000-0000-4000-8000-000000000001");
  }
});

test("rejects an invalid server-owned mapping contract version at construction", () => {
  assert.throws(() => new WorkspaceImportApprovalService({
    previews: { prepare: async () => ({ ok: false }) },
    approvals: {}, policy: {}, clock: { now: () => "2026-12-05T10:00:00.000Z" },
    mappingContractVersion: " ",
  }), /server-owned import mapping contract version/);
});

test("rejects an invalid server clock before creating an approval draft", async () => {
  const { service, calls } = setup({ now: "not-a-date" });
  const result = await service.submit(context, command);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "policy_unavailable");
  assert.equal(calls.some(call => call[0] === "draft"), false);
});
