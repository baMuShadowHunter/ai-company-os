import test from "node:test";
import assert from "node:assert/strict";
import { verifyApprovedWorkspaceImport } from "../src/domain/approved-workspace-import.ts";
import { createImportApprovalBinding } from "../src/domain/import-approval-binding.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
import { canonicalizeSourcePayload, fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const workspaceId = "workspace-a";
const principalId = "20000000-0000-4000-8000-000000000001";
const requesterId = "30000000-0000-4000-8000-000000000001";
const sourceRecords = {
  projects: [{ id: "local-p1", key: "local-project", name: "Local Project", status: "active", owner: "local-person-1" }],
  tasks: [],
  people: [{ id: "local-person-1", name: "Project Owner" }],
};
const reviewed = [{ localPersonId: "local-person-1", principalId }];
const resolution = resolveImportPrincipalMappings({
  people: sourceRecords.people, projects: sourceRecords.projects, tasks: sourceRecords.tasks,
  directory: [{ id: principalId, status: "active" }], mappings: reviewed,
});
const preview = {
  workspaceId, generatedAt: "2026-12-05T10:00:00.000Z",
  sourceCounts: { projects: 1, tasks: 0, people: 1, decisions: 0, plans: 0 },
  cloudCounts: { projects: 0, tasks: 0 }, cloudVersions: { projects: [], tasks: [] },
  projects: [{ localProjectId: "local-p1", status: "candidate_create", cloudStatusMapping: "direct" }],
  tasks: [], writesEnabled: false,
};
const decisions = [{
  sourceRecordKind: "project", sourceRecordId: "local-p1",
  sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]),
  action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null,
}];
function fixture(overrides = {}) {
  const binding = createImportApprovalBinding({
    organizationId, sourceWorkspaceId: workspaceId, mappingContractVersion: "mapping-v1",
    preview, decisions, sourceRecords, reviewedPrincipalMappings: reviewed,
    principalMappingResolution: resolution,
  });
  const snapshot = {
    actionType: binding.actionType, target: binding.target, payloadHash: binding.payloadHash,
    previewHash: binding.previewHash, payloadSnapshot: binding.immutableSnapshot,
  };
  const approval = {
    id: "a1000000-0000-4000-8000-000000000001", organizationId,
    requesterPrincipalId: requesterId, state: "approved", version: 2,
    actionType: binding.actionType, target: binding.target, payloadHash: binding.payloadHash,
    policyVersion: "policy-v1", expiresAt: "2026-12-06T10:00:00.000Z",
    decision: { outcome: "approved", decidedByPrincipalId: requesterId, decidedAt: "2026-12-05T10:05:00.000Z", payloadHash: binding.payloadHash, reason: "Reviewed", findings: [] },
    revokedByPrincipalId: null, revocationReason: null, expiredAt: null,
    consumedByPrincipalId: null, consumedAt: null,
    createdAt: "2026-12-05T10:00:00.000Z", updatedAt: "2026-12-05T10:05:00.000Z",
    ...overrides,
  };
  return { binding, snapshot, approval };
}
const input = (overrides = {}) => ({ organizationId, sourceWorkspaceId: workspaceId, now: "2026-12-05T11:00:00.000Z", ...fixture(), ...overrides });

test("verifies approved state, exact tenant/workspace target, canonical snapshot and recomputed hashes", () => {
  const value = input();
  const result = verifyApprovedWorkspaceImport(value);
  assert.equal(result.approval.state, "approved");
  assert.equal(result.binding.payloadHash, value.snapshot.payloadHash);
  assert.equal(result.snapshot.sourceRecords.projects.length, 1);
  assert.equal(result.snapshot.principalMappings.resolved.projectOwnerPrincipalIds["local-p1"], principalId);
  assert.equal(Object.isFrozen(result.snapshot.sourceRecords.projects), true);
  assert.equal(Object.isFrozen(result.snapshot.sourceRecords.projects[0]), true);
  assert.equal(Object.isFrozen(result.snapshot.principalMappings.resolved.projectOwnerPrincipalIds), true);
});

test("rejects drafts, requested or rejected approvals before reading their snapshot", () => {
  for (const state of ["draft", "requested", "rejected", "consumed", "revoked"]) {
    const value = input({ approval: { ...fixture().approval, state } });
    assert.throws(() => verifyApprovedWorkspaceImport(value), /not an approved workspace-import action/);
  }
});

test("rejects a different tenant or source workspace target", () => {
  const value = input();
  assert.throws(() => verifyApprovedWorkspaceImport({ ...value, sourceWorkspaceId: "other-workspace" }), /exact organization and source workspace/);
  assert.throws(() => verifyApprovedWorkspaceImport({ ...value, organizationId: "40000000-0000-4000-8000-000000000001" }), /exact organization and source workspace/);
});

test("rejects expired approvals and malformed server time", () => {
  const value = input({ approval: { ...fixture().approval, expiresAt: "2026-12-05T10:30:00.000Z" } });
  assert.throws(() => verifyApprovedWorkspaceImport(value), /decision, payload digest, policy version or expiry/);
  assert.throws(() => verifyApprovedWorkspaceImport({ ...input(), now: "not-a-time" }), /valid server timestamp/);
});

test("rejects changed payload hashes, snapshots and decision hashes", () => {
  const value = input();
  assert.throws(() => verifyApprovedWorkspaceImport({
    ...value, snapshot: { ...value.snapshot, payloadSnapshot: value.snapshot.payloadSnapshot.replace("Local Project", "Tampered Project") },
  }), /canonical JSON|recomputed payload digest|source fingerprint/);
  assert.throws(() => verifyApprovedWorkspaceImport({
    ...value, approval: { ...value.approval, decision: { ...value.approval.decision, payloadHash: "sha256:" + "f".repeat(64) } },
  }), /decision, payload digest/);
  assert.throws(() => verifyApprovedWorkspaceImport({
    ...value, snapshot: { ...value.snapshot, previewHash: "sha256:" + "f".repeat(64) },
  }), /recomputed payload digest/);
});

test("rejects non-canonical snapshot JSON and invalid source fingerprints", () => {
  const value = input();
  const parsed = JSON.parse(value.snapshot.payloadSnapshot);
  const nonCanonical = JSON.stringify(parsed, null, 2);
  assert.throws(() => verifyApprovedWorkspaceImport({
    ...value, snapshot: { ...value.snapshot, payloadSnapshot: nonCanonical },
  }), /canonical JSON/);
  const bad = structuredClone(parsed);
  bad.sourceRecords.projects[0].name = "Tampered Project";
  const badText = canonicalizeSourcePayload(bad);
  assert.throws(() => verifyApprovedWorkspaceImport({
    ...value, snapshot: { ...value.snapshot, payloadSnapshot: badText },
  }), /source fingerprint/);
});
