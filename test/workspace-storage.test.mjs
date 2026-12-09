import test from "node:test";
import assert from "node:assert/strict";
import { readWorkspaceState } from "../public/workspace-storage.js";

function memoryStorage(value) {
  return {
    getItem() { return value; },
  };
}

const defaults = [{ id: "role-ceo", name: "Founder" }];

test("a new browser workspace starts with empty collections and default roles", () => {
  const result = readWorkspaceState(memoryStorage(null), "workspace", defaults);
  assert.deepEqual(result, {
    state: { projects: [], tasks: [], people: defaults, decisions: [], plans: [] },
    recovery: null,
  });
});

test("valid saved workspace data loads without changing its collections", () => {
  const saved = {
    projects: [{ id: "p1", name: "Product", key: "product" }],
    tasks: [{ id: "t1", title: "Build", projectId: "p1" }],
    people: [{ id: "ceo", name: "Founder" }],
    decisions: [],
    plans: [],
  };
  const result = readWorkspaceState(memoryStorage(JSON.stringify(saved)), "workspace", defaults);
  assert.deepEqual(result.state, saved);
  assert.equal(result.recovery, null);
});

test("malformed JSON is preserved for recovery instead of being treated as empty data", () => {
  const raw = '{"projects": [';
  const result = readWorkspaceState(memoryStorage(raw), "workspace", defaults);
  assert.equal(result.recovery.kind, "malformed-json");
  assert.equal(result.recovery.raw, raw);
  assert.deepEqual(result.state, {
    projects: [], tasks: [], people: defaults, decisions: [], plans: [],
  });
});

test("invalid collection shapes fail closed and preserve the original data", () => {
  const raw = JSON.stringify({ projects: "not-an-array", tasks: [], people: [] });
  const result = readWorkspaceState(memoryStorage(raw), "workspace", defaults);
  assert.equal(result.recovery.kind, "invalid-collection");
  assert.equal(result.recovery.raw, raw);
  assert.match(result.recovery.message, /projects/);
});

test("browser storage read failures are surfaced as a recovery state", () => {
  const result = readWorkspaceState({
    getItem() { throw new Error("Storage is disabled"); },
  }, "workspace", defaults);
  assert.equal(result.recovery.kind, "unavailable");
  assert.match(result.recovery.message, /disabled/);
});
