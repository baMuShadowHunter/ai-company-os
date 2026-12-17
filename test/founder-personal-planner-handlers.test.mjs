import test from "node:test";
import assert from "node:assert/strict";
import { createFounderPersonalPlannerHandlers } from "../src/interfaces/http/founder-personal-planner-handlers.ts";
import { FounderPersonalPlannerService } from "../src/application/personal-planner/founder-personal-planner-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const item = {
  id: "function-item",
  title: "Test Vercel Function",
  kind: "task",
  priority: "medium",
  date: "2026-12-09",
  startTime: "",
  endTime: "",
  details: "",
  status: "open",
};

function setup({ failContext = false, conflict = false } = {}) {
  const calls = [];
  let document = { items: [], version: 0, updatedAt: null };
  const contextProvider = {
    async load() {
      calls.push("context");
      if (failContext) throw new Error("database unavailable");
      return context;
    },
  };
  const repository = {
    async get() {
      calls.push("get");
      return document;
    },
    async replace(received, expectedVersion, items) {
      calls.push("replace");
      if (conflict || expectedVersion !== document.version) return null;
      document = { items, version: document.version + 1, updatedAt: "2026-12-09T05:00:00.000Z" };
      return document;
    },
  };
  const planner = new FounderPersonalPlannerService({ repository });
  return { handlers: createFounderPersonalPlannerHandlers({ contextProvider, planner }), calls };
}

const sameOriginRequest = (payload) => new Request("https://company-os.example/api/v1/personal-planner", {
  method: "PUT",
  headers: { origin: "https://company-os.example", host: "company-os.example", "content-type": "application/json" },
  body: JSON.stringify(payload),
});

test("Vercel-compatible GET handler returns versioned Planner data without an app credential", async () => {
  const fake = setup();
  const response = await fake.handlers.GET(new Request("https://company-os.example/api/v1/personal-planner"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { document: { items: [], version: 0, updatedAt: null } });
  assert.deepEqual(fake.calls, ["context", "get"]);
});

test("Vercel-compatible PUT handler saves same-origin updates", async () => {
  const fake = setup();
  const response = await fake.handlers.PUT(sameOriginRequest({ expectedVersion: 0, items: [item] }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).document.version, 1);
  assert.deepEqual(fake.calls, ["context", "replace"]);
});

test("Vercel-compatible PUT handler rejects cross-origin requests before database access", async () => {
  const fake = setup();
  const response = await fake.handlers.PUT(new Request("https://company-os.example/api/v1/personal-planner", {
    method: "PUT",
    headers: { origin: "https://attacker.example", host: "company-os.example", "content-type": "application/json" },
    body: JSON.stringify({ expectedVersion: 0, items: [item] }),
  }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, "CROSS_ORIGIN_REQUEST_REJECTED");
  assert.deepEqual(fake.calls, []);
});

test("Vercel-compatible PUT handler rejects malformed and oversized input", async () => {
  const fake = setup();
  const malformed = await fake.handlers.PUT(new Request("https://company-os.example/api/v1/personal-planner", {
    method: "PUT",
    headers: { origin: "https://company-os.example", host: "company-os.example" },
    body: "{",
  }));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, "INVALID_JSON");
  const invalid = await fake.handlers.PUT(sameOriginRequest({ expectedVersion: -1, items: [] }));
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).error.code, "VALIDATION_ERROR");
  assert.deepEqual(fake.calls, []);
});

test("Vercel-compatible handlers return safe 503 when server-derived database context is unavailable", async () => {
  const fake = setup({ failContext: true });
  const response = await fake.handlers.GET(new Request("https://company-os.example/api/v1/personal-planner"));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, "FOUNDER_WORKSPACE_UNAVAILABLE");
});
