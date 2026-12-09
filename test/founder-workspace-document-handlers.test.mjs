import test from "node:test";
import assert from "node:assert/strict";
import { createFounderWorkspaceDocumentHandlers } from "../src/interfaces/http/founder-workspace-document-handlers.ts";
import { FounderWorkspaceDocumentService } from "../src/application/workspace/founder-workspace-document-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const state = {
  workspaceId: "browser-workspace-id",
  projects: [{ id: "p-1", name: "Project", key: "project", custom: "keep" }],
  tasks: [{ id: "t-1", title: "Task", projectId: "p-1" }],
  people: [{ id: "role-ceo", name: "Founder" }],
  decisions: [{ id: "d-1", title: "Decision" }],
  plans: [{ id: "plan-1", title: "Plan", custom: { preserve: true } }],
};

function setup({ noContext = false, conflict = false } = {}) {
  const calls = [];
  let document = null;
  const contextProvider = {
    async load() {
      calls.push("context");
      if (noContext) throw new Error("Database unavailable");
      return context;
    },
  };
  const repository = {
    async get() {
      calls.push("get");
      return document;
    },
    async replace(received, expectedVersion, nextState) {
      calls.push("replace");
      if (conflict || (document?.version ?? 0) !== expectedVersion) return null;
      document = { state: nextState, version: expectedVersion + 1, updatedAt: "2026-12-09T05:00:00.000Z" };
      return document;
    },
  };
  const workspace = new FounderWorkspaceDocumentService({ repository });
  return { handlers: createFounderWorkspaceDocumentHandlers({ contextProvider, workspace }), calls, get document() { return document; } };
}

const putRequest = (body) => new Request("https://company-os.example/api/v1/workspace", {
  method: "PUT",
  headers: { origin: "https://company-os.example", host: "company-os.example", "content-type": "application/json" },
  body: JSON.stringify(body),
});

test("GET reports an empty cloud workspace without silently uploading local browser state", async () => {
  const fake = setup();
  const response = await fake.handlers.GET(new Request("https://company-os.example/api/v1/workspace"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { document: null, version: 0 });
  assert.deepEqual(fake.calls, ["context", "get"]);
});

test("PUT creates the first cloud workspace document only on explicit version-zero upload", async () => {
  const fake = setup();
  const response = await fake.handlers.PUT(putRequest({ expectedVersion: 0, state }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.version, 1);
  assert.deepEqual(body.document.state, state);
  assert.deepEqual(fake.calls, ["context", "replace"]);
});

test("PUT rejects cross-origin changes before database context is resolved", async () => {
  const fake = setup();
  const response = await fake.handlers.PUT(new Request("https://company-os.example/api/v1/workspace", {
    method: "PUT",
    headers: { origin: "https://attacker.example", host: "company-os.example", "content-type": "application/json" },
    body: JSON.stringify({ expectedVersion: 0, state }),
  }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, "CROSS_ORIGIN_REQUEST_REJECTED");
  assert.deepEqual(fake.calls, []);
});

test("PUT validates payload, size, and expected version before persistence", async () => {
  const fake = setup();
  const invalid = await fake.handlers.PUT(putRequest({ expectedVersion: -1, state }));
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, "VALIDATION_ERROR");
  const malformed = await fake.handlers.PUT(new Request("https://company-os.example/api/v1/workspace", {
    method: "PUT",
    headers: { origin: "https://company-os.example", host: "company-os.example" },
    body: "{",
  }));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, "INVALID_JSON");
  assert.deepEqual(fake.calls, []);
});

test("PUT returns 409 for a stale phone/laptop snapshot and keeps the cloud document", async () => {
  const fake = setup({ conflict: true });
  const response = await fake.handlers.PUT(putRequest({ expectedVersion: 5, state }));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, "VERSION_CONFLICT");
  assert.equal(fake.calls.includes("replace"), true);
  assert.deepEqual(fake.document, null);
});

test("GET fails closed when the private database context is unavailable", async () => {
  const fake = setup({ noContext: true });
  const response = await fake.handlers.GET(new Request("https://company-os.example/api/v1/workspace"));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, "FOUNDER_WORKSPACE_UNAVAILABLE");
});
