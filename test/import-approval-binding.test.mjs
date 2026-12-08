import test from "node:test";
import assert from "node:assert/strict";
import { createImportApprovalBinding } from "../src/domain/import-approval-binding.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
const organizationId = "10000000-0000-4000-8000-000000000001";
const workspaceId = "workspace-a";
const principalId = "20000000-0000-4000-8000-000000000001";
const sourcePeople = [{ id: "local-person-1", name: "Project Owner" }];
const reviewedPrincipalMappings = [{ localPersonId: "local-person-1", principalId }];
const preview = { workspaceId, sourceCounts: { people: 1 }, generatedAt: "2026-12-05T10:00:00.000Z", writesEnabled: false, projects: [{ localProjectId: "local-p1", status: "candidate_create", cloudStatusMapping: "direct" }], tasks: [{ localTaskId: "local-t1", status: "manual_identity_review" }], cloudVersions: { projects: [{ id: "cloud-p1", version: 4 }], tasks: [{ id: "cloud-t1", version: 2 }] } };
const sourceRecords = { people: sourcePeople, projects: [{ id: "local-p1", name: "Project", status: "active", owner: "local-person-1" }], tasks: [{ id: "local-t1", title: "Task", projectId: "local-p1", description: "Do the task" }] };
const projectFingerprint = fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]);
const taskFingerprint = fingerprintSourceRecord("mapping-v1", sourceRecords.tasks[0]);
const decisions = [
  { sourceRecordKind: "project", sourceRecordId: "local-p1", sourceFingerprint: projectFingerprint, action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
  { sourceRecordKind: "task", sourceRecordId: "local-t1", sourceFingerprint: taskFingerprint, action: "reuse", targetRecordId: "cloud-t1", expectedTargetVersion: 2, statusDecision: null },
];
const principalMappingResolution = resolveImportPrincipalMappings({
  people: sourcePeople,
  projects: sourceRecords.projects,
  tasks: sourceRecords.tasks,
  directory: [{ id: principalId, status: "active" }],
  mappings: reviewedPrincipalMappings,
});
function build(overrides = {}) { return createImportApprovalBinding({ organizationId, sourceWorkspaceId: workspaceId, mappingContractVersion: "mapping-v1", preview, decisions, sourceRecords, reviewedPrincipalMappings, principalMappingResolution, ...overrides }); }
test("approval binding names a narrow action and exact tenant/workspace target", () => {
  const binding = build();
  assert.equal(binding.actionType, "company.workspace_import.commit");
  assert.deepEqual(binding.target, { resourceType: "company_workspace_import", resourceId: organizationId + ":" + workspaceId });
  assert.match(binding.previewHash, /^sha256:[a-f0-9]{64}$/);
  assert.match(binding.payloadHash, /^sha256:[a-f0-9]{64}$/);
});
test("binding is deterministic when decision input order changes", () => {
  const original = build();
  const reordered = build({ decisions: [...decisions].reverse() });
  assert.equal(original.payloadHash, reordered.payloadHash);
  assert.equal(original.immutableSnapshot, reordered.immutableSnapshot);
});
test("changing the preview invalidates both preview and approval payload hashes", () => {
  const original = build();
  const changed = build({ preview: { ...preview, generatedAt: "2026-12-05T10:01:00.000Z" } });
  assert.notEqual(original.previewHash, changed.previewHash);
  assert.notEqual(original.payloadHash, changed.payloadHash);
});
test("changing a human-reviewed decision invalidates the approval payload", () => {
  const reviewPreview = { ...preview, projects: [{ ...preview.projects[0], cloudStatusMapping: "requires_review" }] };
  const original = build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "active" } : item) });
  const changed = build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "archived" } : item) });
  assert.notEqual(original.payloadHash, changed.payloadHash);
});
test("every preview record must have exactly one reviewed decision", () => {
  assert.throws(() => build({ decisions: decisions.slice(0, 1) }), /Every preview source record/);
  assert.throws(() => build({ decisions: [...decisions, decisions[0]] }), /exactly once/);
});
test("approval binding rejects a different workspace identity or a write-enabled preview", () => {
  assert.throws(() => build({ sourceWorkspaceId: "workspace-b" }), /does not match/);
  assert.throws(() => build({ preview: { ...preview, writesEnabled: true } }), /read-only/);
});
test("reuse decision must match the captured cloud target version", () => {
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "task" ? { ...item, expectedTargetVersion: 1 } : item) }), /does not match/);
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "task" ? { ...item, targetRecordId: "missing" } : item) }), /does not match/);
});
test("create and skip decisions cannot smuggle an existing target", () => {
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, targetRecordId: "cloud-p1" } : item) }), /must not claim/);
});
test("source fingerprints are recomputed from complete source records, not trusted from decision input", () => {
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, sourceFingerprint: "client-hash" } : item) }), /server-computed source record payload/);
  assert.throws(() => build({ sourceRecords: { ...sourceRecords, tasks: [] } }), /match every preview identity/);
  assert.throws(() => build({ sourceRecords: { ...sourceRecords, projects: [{ ...sourceRecords.projects[0], name: "tampered" }] } }), /server-computed source record payload/);
});
test("the immutable approval snapshot contains the complete source project and task records", () => {
  const binding = build();
  assert.match(binding.immutableSnapshot, /"sourceRecords"/);
  assert.match(binding.immutableSnapshot, /"Do the task"/);
  assert.match(binding.immutableSnapshot, /"Project Owner"/);
  assert.match(binding.immutableSnapshot, /"principalMappings"/);
  assert.match(binding.immutableSnapshot, new RegExp(principalId));
});
test("duplicate cloud version evidence and duplicate preview identities fail closed", () => {
  assert.throws(() => build({ preview: { ...preview, cloudVersions: { ...preview.cloudVersions, tasks: [...preview.cloudVersions.tasks, preview.cloudVersions.tasks[0]] } } }), /duplicate cloud task version/);
  assert.throws(() => build({ preview: { ...preview, projects: [...preview.projects, preview.projects[0]] } }), /duplicate source record/);
});
test("a reviewed project status decision is included in the immutable approval snapshot", () => {
  const reviewPreview = { ...preview, projects: [{ ...preview.projects[0], cloudStatusMapping: "requires_review" }] };
  const first = build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "active" } : item) });
  const second = build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "archived" } : item) });
  assert.notEqual(first.payloadHash, second.payloadHash);
});
test("non-active local project states cannot be approved without an explicit cloud status decision", () => {
  const reviewPreview = { ...preview, projects: [{ ...preview.projects[0], cloudStatusMapping: "requires_review" }] };
  assert.throws(() => build({ preview: reviewPreview }), /explicit reviewed cloud status/);
  const approved = build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "active" } : item) });
  assert.match(approved.payloadHash, /^sha256:/);
});

test("reviewed actions cannot bypass preview ambiguity or blocked task dependencies", () => {
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, action: "create", targetRecordId: null, expectedTargetVersion: null } : item), preview: { ...preview, projects: [{ ...preview.projects[0], status: "ambiguous_match" }] } }), /candidate_create/);
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "task" ? { ...item, action: "create", targetRecordId: null, expectedTargetVersion: null } : item), preview: { ...preview, tasks: [{ localTaskId: "local-t1", status: "blocked_unmapped_project" }] } }), /must remain local/);
});
test("cloud project status overrides are limited to explicit create reviews and supported states", () => {
  const reviewPreview = { ...preview, projects: [{ ...preview.projects[0], cloudStatusMapping: "requires_review" }] };
  const withStatus = decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "archived" } : item);
  assert.match(build({ preview: reviewPreview, decisions: withStatus }).payloadHash, /^sha256:/);
  assert.throws(() => build({ preview: reviewPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, statusDecision: "completed" } : item) }), /must be active or archived/);
  const matchedPreview = { ...preview, projects: [{ ...preview.projects[0], status: "candidate_match_review", candidateCloudProjectIds: ["cloud-p1"], candidateCloudProjectVersions: [{ id: "cloud-p1", version: 4 }], cloudStatusMapping: "requires_review" }] };
  assert.throws(() => build({ preview: matchedPreview, decisions: decisions.map(item => item.sourceRecordKind === "project" ? { ...item, action: "reuse", targetRecordId: "cloud-p1", expectedTargetVersion: 4, statusDecision: "active" } : item) }), /only for a create decision/);
  assert.throws(() => build({ decisions: decisions.map(item => item.sourceRecordKind === "task" ? { ...item, statusDecision: "ready" } : item) }), /Task status decisions are not supported/);
});
test("task create and reuse require a non-skipped approved parent project decision", () => {
  const parentSkipped = decisions.map(item => item.sourceRecordKind === "project"
    ? { ...item, action: "skip", targetRecordId: null, expectedTargetVersion: null }
    : item);
  assert.throws(() => build({ decisions: parentSkipped }), /parent project is missing or skipped/);
});

test("reviewed principal mappings and resolved owner IDs are part of the immutable approval hash", () => {
  const first = build();
  const alternateResolution = resolveImportPrincipalMappings({
    people: sourcePeople, projects: sourceRecords.projects, tasks: sourceRecords.tasks,
    directory: [{ id: "20000000-0000-4000-8000-000000000002", status: "active" }],
    mappings: [{ localPersonId: "local-person-1", principalId: "20000000-0000-4000-8000-000000000002" }],
  });
  const second = build({
    reviewedPrincipalMappings: [{ localPersonId: "local-person-1", principalId: "20000000-0000-4000-8000-000000000002" }],
    principalMappingResolution: alternateResolution,
  });
  assert.notEqual(first.payloadHash, second.payloadHash);
  assert.notEqual(first.immutableSnapshot, second.immutableSnapshot);
});
test("unsafe or incomplete principal mapping results cannot enter an approval snapshot", () => {
  assert.throws(() => build({ principalMappingResolution: { ...principalMappingResolution, safeToCommit: false } }), /issue-free principal mapping/);
  assert.throws(() => build({ reviewedPrincipalMappings: [{ localPersonId: "missing-person", principalId }] }), /reference a source person/);
  assert.throws(() => build({ sourceRecords: { ...sourceRecords, people: [] } }), /people count/);
});
