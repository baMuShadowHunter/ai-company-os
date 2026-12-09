import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";
import { FounderPersonalPlannerService } from "../src/application/personal-planner/founder-personal-planner-service.ts";
import { FounderWorkspaceDocumentService } from "../src/application/workspace/founder-workspace-document-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const item = {
  id: "planner-api-item",
  title: "Test the Founder Planner API",
  kind: "task",
  priority: "high",
  date: "2026-12-09",
  startTime: "09:00",
  endTime: "09:30",
  details: "No legacy membership context.",
  status: "open",
};

function setup({ conflict = false } = {}) {
  const calls = [];
  let document = { items: [], version: 0, updatedAt: null };
  const provider = {
    async load() {
      calls.push({ operation: "load-context" });
      return context;
    },
  };
  const repository = {
    async get(received) {
      calls.push({ operation: "get", received });
      return document;
    },
    async replace(received, expectedVersion, items) {
      calls.push({ operation: "replace", received, expectedVersion, items });
      if (conflict || expectedVersion !== document.version) return null;
      document = { items, version: document.version + 1, updatedAt: "2026-12-09T05:00:00.000Z" };
      return document;
    },
  };
  const planner = new FounderPersonalPlannerService({ repository });
  const workspaceDocument = new FounderWorkspaceDocumentService({ repository: {
    async get() { return null; },
    async replace() { return null; },
  } });
  const app = buildApiApp({
    async checkReadiness() { return true; },
    founderWorkspaceContextProvider: provider,
    founderPersonalPlanner: planner,
    founderWorkspaceDocument: workspaceDocument,
  });
  return { app, calls, get document() { return document; } };
}

test("Founder Planner GET uses server-derived context without Company OS login", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject({ method: "GET", url: "/api/v1/personal-planner" });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.deepEqual(response.json(), { document: { items: [], version: 0, updatedAt: null } });
    assert.equal(fake.calls.some(call => call.operation === "load-context"), true);
    assert.equal(fake.calls.some(call => call.operation === "get"), true);
    assert.equal(fake.calls.some(call => call.operation === "replace"), false);
  } finally {
    await fake.app.close();
  }
});

test("Founder Planner PUT accepts same-origin changes and returns the saved cloud version", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: {
        origin: "https://company-os.test",
        host: "company-os.test",
        "content-type": "application/json",
      },
      payload: { expectedVersion: 0, items: [item] },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().document.version, 1);
    assert.equal(response.json().document.items[0].id, item.id);
    assert.equal(fake.calls.find(call => call.operation === "replace").expectedVersion, 0);
  } finally {
    await fake.app.close();
  }
});

test("Founder Planner PUT rejects cross-origin writes before resolving or touching storage", async () => {
  const fake = setup();
  try {
    const response = await fake.app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: {
        origin: "https://attacker.example",
        host: "company-os.test",
        "content-type": "application/json",
      },
      payload: { expectedVersion: 0, items: [item] },
    });
    assert.equal(response.statusCode, 403);
    assert.equal(response.json().error.code, "CROSS_ORIGIN_REQUEST_REJECTED");
    assert.equal(fake.calls.length, 0);
  } finally {
    await fake.app.close();
  }
});

test("Founder Planner PUT returns 409 on a stale device version", async () => {
  const fake = setup({ conflict: true });
  try {
    const response = await fake.app.inject({
      method: "PUT",
      url: "/api/v1/personal-planner",
      headers: {
        origin: "https://company-os.test",
        host: "company-os.test",
        "content-type": "application/json",
      },
      payload: { expectedVersion: 4, items: [item] },
    });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, "VERSION_CONFLICT");
    assert.equal(response.json().currentVersion, 0);
  } finally {
    await fake.app.close();
  }
});

test("Founder Planner routes cannot be combined with the legacy organization or principal Planner", () => {
  assert.throws(() => buildApiApp({
    async checkReadiness() { return true; },
    founderWorkspaceContextProvider: { async load() { return context; } },
    founderPersonalPlanner: new FounderPersonalPlannerService({ repository: {
      async get() { return { items: [], version: 0, updatedAt: null }; },
      async replace() { return null; },
    } }),
    founderWorkspaceDocument: new FounderWorkspaceDocumentService({ repository: {
      async get() { return null; },
      async replace() { return null; },
    } }),
    founderContext: {
      principalId: "11000000-0000-4000-8000-000000000001",
      principalKind: "human",
      organizationId: "10000000-0000-4000-8000-000000000001",
    },
  }), /cannot be mixed with legacy/);
});
