import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";
import { FounderWorkspaceDocumentService } from "../src/application/workspace/founder-workspace-document-service.ts";
import { FounderPersonalPlannerService } from "../src/application/personal-planner/founder-personal-planner-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const state = {
  workspaceId: "browser-source-id",
  projects: [{ id: "project-1", name: "Project", key: "project", custom: "preserved" }],
  tasks: [{ id: "task-1", title: "Task", projectId: "project-1" }],
  people: [{ id: "role-ceo", name: "Founder" }],
  decisions: [{ id: "decision-1", title: "Decision", extra: { preserve: true } }],
  plans: [{ id: "plan-1", title: "Plan" }],
};

function setup({ conflict = false } = {}) {
  const calls = [];
  let document = null;
  const provider = {
    async load() {
      calls.push("context");
      return context;
    },
  };
  const workspaceDocument = new FounderWorkspaceDocumentService({ repository: {
    async get(received) {
      calls.push("get");
      return document;
    },
    async replace(received, expectedVersion, nextState) {
      calls.push("replace");
      if (conflict || (document?.version ?? 0) !== expectedVersion) return null;
      document = { state: nextState, version: expectedVersion + 1, updatedAt: "2026-12-09T06:00:00.000Z" };
      return document;
    },
  } });
  const planner = new FounderPersonalPlannerService({ repository: {
    async get() { return { items: [], version: 0, updatedAt: null }; },
    async replace() { return null; },
  } });
  const app = buildApiApp({
    async checkReadiness() { return true; },
    founderWorkspaceContextProvider: provider,
    founderWorkspaceDocument: workspaceDocument,
    founderPersonalPlanner: planner,
  });
  return { app, calls, get document() { return document; } };
}

const put = (payload, origin = "https://company-os.test") => ({
  method: "PUT",
  url: "/api/v1/workspace",
  headers: { origin, host: "company-os.test", "content-type": "application/json" },
  payload,
});

test("local Founder workspace GET uses the singleton context and returns an empty document before first upload", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject({ method: "GET", url: "/api/v1/workspace" });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.deepEqual(response.json(), { document: null, version: 0 });
    assert.deepEqual(fake.calls, ["context", "get"]);
  } finally {
    await fake.app.close();
  }
});

test("local Founder workspace PUT saves an explicit initial upload with the expected version", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject(put({ expectedVersion: 0, state }));
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().version, 1);
    assert.deepEqual(response.json().document.state, state);
    assert.equal(fake.document.version, 1);
    assert.deepEqual(fake.calls, ["context", "replace"]);
  } finally {
    await fake.app.close();
  }
});

test("local Founder workspace PUT rejects cross-origin writes before database access", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject(put({ expectedVersion: 0, state }, "https://attacker.example"));
    assert.equal(response.statusCode, 403);
    assert.equal(response.json().error.code, "CROSS_ORIGIN_REQUEST_REJECTED");
    assert.deepEqual(fake.calls, []);
  } finally {
    await fake.app.close();
  }
});

test("local Founder workspace PUT returns the latest cloud version for stale device snapshots", async () => {
  const fake = setup({ conflict: true });
  try {
    const response = await fake.app.inject(put({ expectedVersion: 3, state }));
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, "VERSION_CONFLICT");
    assert.equal(response.json().currentVersion, 0);
    assert.equal(fake.document, null);
  } finally {
    await fake.app.close();
  }
});

test("local Founder workspace routes fail closed when the database is not configured", async () => {
  const app = buildApiApp({ async checkReadiness() { return false; } });
  try {
    const get = await app.inject({ method: "GET", url: "/api/v1/workspace" });
    assert.equal(get.statusCode, 503);
    assert.equal(get.json().error.code, "FOUNDER_DATABASE_NOT_CONFIGURED");
    const putResponse = await app.inject(put({ expectedVersion: 0, state }));
    assert.equal(putResponse.statusCode, 503);
    assert.equal(putResponse.json().error.code, "FOUNDER_DATABASE_NOT_CONFIGURED");
    const planner = await app.inject({ method: "GET", url: "/api/v1/personal-planner" });
    assert.equal(planner.statusCode, 503);
    assert.equal(planner.json().error.code, "FOUNDER_DATABASE_NOT_CONFIGURED");
  } finally {
    await app.close();
  }
});

test("a Founder workspace API cannot be mixed with the legacy tenant repositories", () => {
  assert.throws(() => buildApiApp({
    async checkReadiness() { return true; },
    founderWorkspaceContextProvider: { async load() { return context; } },
    founderWorkspaceDocument: new FounderWorkspaceDocumentService({ repository: {
      async get() { return null; },
      async replace() { return null; },
    } }),
    founderPersonalPlanner: new FounderPersonalPlannerService({ repository: {
      async get() { return { items: [], version: 0, updatedAt: null }; },
      async replace() { return null; },
    } }),
    projects: {},
  }), /cannot be mixed with legacy organization\/principal or membership-scoped services/);
});
