import test from "node:test";
import assert from "node:assert/strict";
import { createProject, transitionProject } from "../src/domain/project.ts";
const timestamp = "2026-12-03T10:00:00.000Z";
function project(overrides = {}) {
  return createProject({
    id: "project-1", organizationId: "org-1", key: "ai-company-os",
    name: "AI Company OS", ownerPrincipalId: "human-ceo",
    createdByPrincipalId: "human-ceo", createdAt: timestamp, ...overrides,
  });
}
function transition(current, command, expectedVersion = current.version) {
  return transitionProject(current, command, {
    actorPrincipalId: "human-ceo", expectedVersion,
    occurredAt: "2026-12-03T11:00:00.000Z",
  });
}
test("new project starts active at version zero with owner and creator attribution", () => {
  const created = project();
  assert.equal(created.status, "active");
  assert.equal(created.version, 0);
  assert.equal(created.ownerPrincipalId, "human-ceo");
  assert.equal(created.createdByPrincipalId, "human-ceo");
});
test("project name is trimmed and must be non-empty and bounded", () => {
  assert.equal(project({ name: "  Platform  " }).name, "Platform");
  assert.throws(() => project({ name: "  " }), /Project name/);
  assert.throws(() => project({ name: "x".repeat(121) }), /Project name/);
});
test("project key must be lowercase and URL-safe", () => {
  assert.throws(() => project({ key: "AI Company OS" }), /Project key/);
  assert.throws(() => project({ key: "ai_company_os" }), /Project key/);
  assert.throws(() => project({ key: "a".repeat(49) }), /Project key/);
});
test("creation requires organization, owner, creator and valid timestamp", () => {
  assert.throws(() => project({ organizationId: " " }), /Project identity/);
  assert.throws(() => project({ ownerPrincipalId: "" }), /Project identity/);
  assert.throws(() => project({ createdByPrincipalId: "" }), /Project identity/);
  assert.throws(() => project({ createdAt: "not-a-date" }), /Project identity/);
});
test("rename increments version and emits an attributable event", () => {
  const original = project();
  const result = transition(original, { type: "rename", name: "  New Name  " });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.project.name, "New Name");
  assert.equal(result.project.version, 1);
  assert.equal(result.event.actorPrincipalId, "human-ceo");
  assert.equal(result.event.previousVersion, 0);
  assert.equal(result.event.newVersion, 1);
  assert.equal(original.name, "AI Company OS");
});
test("rename rejects empty or overlong names", () => {
  const original = project();
  const empty = transition(original, { type: "rename", name: " " });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.code, "invalid_project_name");
  const long = transition(original, { type: "rename", name: "x".repeat(121) });
  assert.equal(long.ok, false);
  if (!long.ok) assert.equal(long.code, "invalid_project_name");
});
test("stale expected version is rejected without mutation", () => {
  const original = project();
  const result = transition(original, { type: "rename", name: "Changed" }, 1);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(original.version, 0);
});
test("archive requires a reason and archived projects cannot be renamed", () => {
  const original = project();
  const missing = transition(original, { type: "archive", reason: " " });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "missing_reason");
  const archived = transition(original, { type: "archive", reason: "Superseded." });
  assert.equal(archived.ok, true);
  if (!archived.ok) return;
  assert.equal(archived.project.status, "archived");
  assert.equal(archived.project.version, 1);
  const rename = transition(archived.project, { type: "rename", name: "No" });
  assert.equal(rename.ok, false);
  if (!rename.ok) assert.equal(rename.code, "invalid_transition");
});
test("invalid transition context is rejected", () => {
  const result = transitionProject(project(), { type: "rename", name: "Changed" }, {
    actorPrincipalId: " ", expectedVersion: 0, occurredAt: timestamp,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_context");
});
