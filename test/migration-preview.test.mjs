import test from "node:test";
import assert from "node:assert/strict";
import { buildMigrationPreview } from "../frontend/migration-preview.ts";

const workspace = (projects, tasks = []) => ({ workspaceId: "workspace-test", projects, tasks, people: [], decisions: [], plans: [] });
const project = (id, key, name, status = "active") => ({ id, key, name, status });
const task = (id, projectId, title) => ({ id, projectId, title });

test("unmatched projects are create candidates but preview never enables writes", () => {
  const result = buildMigrationPreview(workspace([project("p1", "new", "New")]), { projects: [], tasks: [] }, "2026-12-05T00:00:00.000Z");
  assert.equal(result.projects[0].status, "candidate_create");
  assert.equal(result.projects[0].localStatus, "active");
  assert.equal(result.projects[0].cloudStatusMapping, "direct");
  assert.equal(result.summary.candidateCreate, 1);
  assert.equal(result.writesEnabled, false);
  assert.equal(result.generatedAt, "2026-12-05T00:00:00.000Z");
});

test("matching project keys require review even when names match", () => {
  const result = buildMigrationPreview(workspace([project("p1", "same", "Same")]), { projects: [{ id: "c1", key: " SAME ", name: "Same", status: "active", version: 3 }], tasks: [] });
  assert.equal(result.projects[0].status, "candidate_match_review");
  assert.deepEqual(result.projects[0].candidateCloudProjectIds, ["c1"]);
  assert.deepEqual(result.projects[0].candidateCloudProjectVersions, [{ id: "c1", version: 3 }]);
  assert.deepEqual(result.cloudVersions.projects, [{ id: "c1", version: 3 }]);
  assert.deepEqual(result.cloudVersions.tasks, []);
});

test("duplicate local and cloud keys remain ambiguous", () => {
  const result = buildMigrationPreview(workspace([project("p1", "dup", "One"), project("p2", "dup", "Two")]), {
    projects: [{ id: "c1", key: "dup", name: "One", status: "active", version: 3 }, { id: "c2", key: "dup", name: "One", status: "active", version: 3 }], tasks: [],
  });
  assert.deepEqual(result.projects.map(item => item.status), ["duplicate_local_key", "duplicate_local_key"]);
  assert.deepEqual(result.projects[0].candidateCloudProjectIds, ["c1", "c2"]);
  assert.deepEqual(result.projects[0].candidateCloudProjectVersions, [{ id: "c1", version: 3 }, { id: "c2", version: 3 }]);
  assert.equal(result.summary.ambiguous, 2);
});

test("unsupported project states are kept local and block dependent tasks", () => {
  const result = buildMigrationPreview(workspace([project("p1", "legacy-state", "Legacy state", "legacy-state")], [task("t1", "p1", "Task")]), { projects: [], tasks: [] });
  assert.equal(result.projects[0].status, "unsupported_status");
  assert.equal(result.tasks[0].status, "blocked_unmapped_project");
  assert.equal(result.summary.localOnly, 1);
  assert.equal(result.summary.blockedTasks, 1);
});

test("tasks are never matched by title and require durable idempotency", () => {
  const result = buildMigrationPreview(workspace([project("p1", "same", "Same")], [task("t1", "p1", "Repeated")]), {
    projects: [{ id: "c1", key: "same", name: "Same", status: "active", version: 3 }],
    tasks: [{ id: "ct1", projectId: "c1", title: "Repeated", state: "ready", version: 2 }],
  });
  assert.equal(result.tasks[0].status, "manual_identity_review");
  assert.match(result.tasks[0].reason, /idempotency/);
  assert.deepEqual(result.cloudVersions.tasks, [{ id: "ct1", version: 2 }]);
});

test("local project statuses are classified conservatively without rejecting valid Founder workspace states", () => {
  const statuses = ["planning", "active", "paused", "completed"];
  const result = buildMigrationPreview(workspace(statuses.map((status, index) => project("p" + index, "key-" + index, status, status))), { projects: [], tasks: [] });
  assert.deepEqual(result.projects.map(item => item.status), statuses.map(() => "candidate_create"));
  assert.deepEqual(result.projects.map(item => item.localStatus), statuses);
  assert.deepEqual(result.projects.map(item => item.cloudStatusMapping), ["requires_review", "direct", "requires_review", "requires_review"]);
  assert.match(result.projects[0].reason, /defaults to active/);
  assert.ok(result.projects.filter(item => item.localStatus !== "active").every(item => /explicit status decision/.test(item.reason)));
});

test("unknown project statuses remain local and dependent tasks stay blocked", () => {
  const result = buildMigrationPreview(workspace([project("p1", "custom", "Custom", "custom-state")], [task("t1", "p1", "Task")]), { projects: [], tasks: [] });
  assert.equal(result.projects[0].status, "unsupported_status");
  assert.equal(result.tasks[0].status, "blocked_unmapped_project");
});

test("version evidence is mandatory for every cloud inventory record", () => {
  assert.throws(() => buildMigrationPreview(workspace([]), { projects: [{ id: "c1", key: "x", name: "X", status: "active", version: 3 }], tasks: [] }), /missing a valid version/);
  assert.throws(() => buildMigrationPreview(workspace([]), { projects: [], tasks: [{ id: "t1", projectId: "p1", title: "Task", state: "ready", version: -1 }] }), /missing a valid version/);
});
