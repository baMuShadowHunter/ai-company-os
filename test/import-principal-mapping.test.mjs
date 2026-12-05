import test from "node:test";
import assert from "node:assert/strict";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
const organizationId = "10000000-0000-4000-8000-000000000001";
const sourceWorkspaceId = "workspace-a";
const p1 = "20000000-0000-4000-8000-000000000001";
const p2 = "20000000-0000-4000-8000-000000000002";
const base = {
  organizationId, sourceWorkspaceId,
  people: [{ id: "person-ceo", name: "Founder / CEO" }, { id: "person-cto", name: "CTO" }],
  directory: [{ id: p1, status: "active" }, { id: p2, status: "active" }],
  projects: [{ id: "local-p1", owner: "person-ceo", managerProfileId: "person-cto" }],
  tasks: [{ id: "local-t1", projectId: "local-p1", accountableManagerProfileId: "person-cto", assignee: "Engineering Specialist" }],
  mappings: [{ localPersonId: "person-ceo", principalId: p1 }, { localPersonId: "person-cto", principalId: p2 }],
};
test("resolves project owner and task accountable owner only through reviewed active directory mappings", () => {
  const result = resolveImportPrincipalMappings(base);
  assert.equal(result.safeToCommit, true);
  assert.deepEqual(result.projectOwnerPrincipalIds, { "local-p1": p1 });
  assert.deepEqual(result.taskAccountableOwnerPrincipalIds, { "local-t1": p2 });
});
test("supports exact unique local profile names but rejects ambiguous names", () => {
  const byName = resolveImportPrincipalMappings({ ...base, projects: [{ id: "local-p1", owner: "Founder / CEO" }] });
  assert.equal(byName.projectOwnerPrincipalIds["local-p1"], p1);
  const ambiguous = resolveImportPrincipalMappings({ ...base, projects: [{ id: "local-p1", owner: "Founder / CEO" }], people: [...base.people, { id: "person-alt", name: "Founder / CEO" }] });
  assert.equal(ambiguous.safeToCommit, false);
  assert.equal(ambiguous.issues[0].code, "ambiguous_reference");
});
test("missing project owner or reviewed mapping fails closed", () => {
  const missingOwner = resolveImportPrincipalMappings({ ...base, projects: [{ id: "local-p1" }] });
  assert.equal(missingOwner.safeToCommit, false);
  assert.equal(missingOwner.issues[0].code, "unresolved_reference");
  const unmapped = resolveImportPrincipalMappings({ ...base, mappings: base.mappings.slice(1) });
  assert.equal(unmapped.safeToCommit, false);
});
test("inactive, absent, malformed, duplicate and unknown mappings are rejected", () => {
  const inactive = resolveImportPrincipalMappings({ ...base, directory: [{ id: p1, status: "inactive" }, { id: p2, status: "active" }] });
  assert.equal(inactive.safeToCommit, false);
  const unknown = resolveImportPrincipalMappings({ ...base, mappings: [...base.mappings, { localPersonId: "ghost", principalId: p1 }] });
  assert.equal(unknown.safeToCommit, false);
  assert.throws(() => resolveImportPrincipalMappings({ ...base, directory: [{ id: "not-a-uuid", status: "active" }] }), /invalid or duplicate principal/);
  const duplicate = resolveImportPrincipalMappings({ ...base, mappings: [...base.mappings, base.mappings[0]] });
  assert.equal(duplicate.safeToCommit, false);
});
test("does not collapse distinct local profiles onto one cloud principal", () => {
  const result = resolveImportPrincipalMappings({ ...base, mappings: [{ localPersonId: "person-ceo", principalId: p1 }, { localPersonId: "person-cto", principalId: p1 }] });
  assert.equal(result.safeToCommit, false);
});
test("preserves unsupported manager and assignee references instead of silently converting them", () => {
  const result = resolveImportPrincipalMappings(base);
  assert.deepEqual(result.preservedLocalOnlyReferences.map(item => item.field).sort(), ["assignee", "managerProfileId"]);
  assert.match(result.preservedLocalOnlyReferences.find(item => item.field === "assignee").reason, /draft state/);
});
test("task accountable owner is optional but invalid supplied references are not ignored", () => {
  const optional = resolveImportPrincipalMappings({ ...base, tasks: [{ id: "local-t1", projectId: "local-p1" }] });
  assert.equal(optional.safeToCommit, true);
  const invalid = resolveImportPrincipalMappings({ ...base, tasks: [{ id: "local-t1", accountableManagerProfileId: "missing-person" }] });
  assert.equal(invalid.safeToCommit, false);
});
