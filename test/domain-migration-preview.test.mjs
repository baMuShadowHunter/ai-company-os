import test from "node:test";
import assert from "node:assert/strict";
import { buildMigrationPreview } from "../src/domain/migration-preview.ts";
test("server-shareable domain preview is deterministic and read-only", () => {
  const result = buildMigrationPreview({
    workspaceId: "workspace-a",
    projects: [{ id: "p1", key: "alpha", name: "Alpha", status: "active" }],
    tasks: [{ id: "t1", projectId: "p1", title: "Task" }],
    people: [{ id: "person-1" }], decisions: [], plans: [],
  }, { projects: [], tasks: [] }, "2026-12-05T00:00:00.000Z");
  assert.equal(result.projects[0].status, "candidate_create");
  assert.equal(result.tasks[0].status, "manual_identity_review");
  assert.equal(result.sourceCounts.people, 1);
  assert.equal(result.writesEnabled, false);
});
test("domain preview fails closed when any cloud version is missing or invalid", () => {
  assert.throws(() => buildMigrationPreview({ workspaceId: "w", projects: [], tasks: [] }, {
    projects: [{ id: "p", key: "a", name: "A", status: "active", version: 0 }], tasks: [{ id: "t", projectId: "p", title: "T", state: "draft", version: -1 }],
  }), /missing a valid version/);
});
