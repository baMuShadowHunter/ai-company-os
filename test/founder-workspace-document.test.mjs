import test from "node:test";
import assert from "node:assert/strict";
import { validateFounderWorkspaceState } from "../src/domain/founder-workspace-document.ts";

const valid = {
  workspaceId: "source-browser-workspace-id",
  projects: [{ id: "project-1", name: "Product", key: "product", type: "Product", unknownField: { keep: true } }],
  tasks: [{ id: "task-1", title: "Task", projectId: "project-1", customField: "preserve" }],
  people: [{ id: "role-ceo", name: "Founder", customProfileField: ["keep", 2] }],
  decisions: [{ id: "decision-1", title: "Decision", extra: "retain" }],
  plans: [{ id: "plan-1", title: "Plan", projectId: "project-1", proposal: { task: true } }],
  futureTopLevelField: { source: "legacy" },
};

test("preserves all collections, workspace source identity, and unknown fields losslessly", () => {
  const result = validateFounderWorkspaceState(valid);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(JSON.parse(result.serialized), valid);
  assert.deepEqual(result.state, valid);
});

test("rejects missing source workspace identity or any missing required collection", () => {
  for (const state of [
    { ...valid, workspaceId: "" },
    { ...valid, workspaceId: 99 },
    { ...valid, tasks: undefined },
    { ...valid, decisions: "not-an-array" },
  ]) {
    assert.equal(validateFounderWorkspaceState(state).ok, false);
  }
});

test("rejects malformed records and duplicate IDs within a collection", () => {
  const cases = [
    { ...valid, projects: [{ ...valid.projects[0], id: "" }] },
    { ...valid, tasks: [{ ...valid.tasks[0], id: null }] },
    { ...valid, people: [{ ...valid.people[0] }, { ...valid.people[0] }] },
    { ...valid, decisions: [null] },
    { ...valid, plans: [{ title: "Missing ID" }] },
  ];
  for (const state of cases) assert.equal(validateFounderWorkspaceState(state).ok, false);
});

test("does not treat the browser workspaceId as a database workspace authorization key", () => {
  const changedSourceIdentity = { ...valid, workspaceId: "another-browser-provenance-id" };
  const result = validateFounderWorkspaceState(changedSourceIdentity);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.state.workspaceId, "another-browser-provenance-id");
});

test("rejects a workspace exceeding per-collection or total size limits", () => {
  const tooMany = Array.from({ length: 10001 }, (_, index) => ({ id: "p-" + index }));
  assert.equal(validateFounderWorkspaceState({ ...valid, projects: tooMany }).ok, false);
  const large = { ...valid, projects: [{ id: "huge", data: "x".repeat(4 * 1024 * 1024) }] };
  assert.equal(validateFounderWorkspaceState(large).ok, false);
});
