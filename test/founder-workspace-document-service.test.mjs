import test from "node:test";
import assert from "node:assert/strict";
import { FounderWorkspaceDocumentService } from "../src/application/workspace/founder-workspace-document-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const state = {
  workspaceId: "source-browser-id",
  projects: [{ id: "project-1", name: "Project", key: "project", futureField: "kept" }],
  tasks: [],
  people: [{ id: "role-ceo", name: "Founder" }],
  decisions: [],
  plans: [],
};

function setup({ document = null, conflict = false } = {}) {
  const calls = [];
  let current = document;
  const repository = {
    async get(received) {
      calls.push({ operation: "get", received });
      return current;
    },
    async replace(received, expectedVersion, incoming) {
      calls.push({ operation: "replace", received, expectedVersion, incoming });
      if (conflict || (current?.version ?? 0) !== expectedVersion) return null;
      current = { state: incoming, version: expectedVersion + 1, updatedAt: "2026-12-09T05:00:00.000Z" };
      return current;
    },
  };
  return {
    service: new FounderWorkspaceDocumentService({ repository }),
    calls,
    get current() { return current; },
  };
}

test("reads an empty cloud workspace without importing browser data", async () => {
  const fake = setup();
  const result = await fake.service.read(context);
  assert.deepEqual(result, { ok: true, document: null });
  assert.deepEqual(fake.calls, [{ operation: "get", received: context }]);
});

test("creates the first cloud workspace document only after an explicit version-zero write", async () => {
  const fake = setup();
  const result = await fake.service.replace(context, 0, state);
  assert.equal(result.ok, true);
  assert.equal(result.document.version, 1);
  assert.equal(result.document.state.workspaceId, "source-browser-id");
  assert.equal(result.document.state.projects[0].futureField, "kept");
  assert.equal(fake.calls.find(call => call.operation === "replace").expectedVersion, 0);
});

test("rejects non-Founder actors before accessing the repository", async () => {
  const fake = setup();
  for (const actorKind of ["ai_employee", "system"]) {
    const actor = { ...context, actorKind };
    assert.equal((await fake.service.read(actor)).code, "forbidden");
    assert.equal((await fake.service.replace(actor, 0, state)).code, "forbidden");
  }
  assert.equal(fake.calls.length, 0);
});

test("rejects partial or malformed workspace snapshots before persistence", async () => {
  const fake = setup();
  assert.equal((await fake.service.replace(context, 0, { workspaceId: "x", projects: [] })).code, "invalid_input");
  assert.equal((await fake.service.replace(context, 0, { ...state, projects: [{ id: "duplicate" }, { id: "duplicate" }] })).code, "invalid_input");
  assert.equal((await fake.service.replace(context, -1, state)).code, "invalid_input");
  assert.equal(fake.calls.length, 0);
});

test("stale device save returns latest version and does not overwrite", async () => {
  const latest = { state, version: 5, updatedAt: "2026-12-09T05:00:00.000Z" };
  const fake = setup({ document: latest, conflict: true });
  const result = await fake.service.replace(context, 4, { ...state, projects: [] });
  assert.deepEqual(result, {
    ok: false,
    code: "version_conflict",
    message: "The cloud workspace changed on another device. The newer version was not overwritten; reload it and review your local copy before trying again.",
    currentVersion: 5,
  });
  assert.deepEqual(fake.current, latest);
});
