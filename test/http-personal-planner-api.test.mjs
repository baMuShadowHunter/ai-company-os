import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const context = { principalId, principalKind: "human", organizationId };
const authHeaders = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
const item = {
  id: "planner-local-string-id",
  title: "Prepare today's plan",
  kind: "task",
  priority: "high",
  date: "2026-12-08",
  startTime: "09:00",
  endTime: "09:30",
  details: "Review the schedule.",
  status: "open",
};

function identity() {
  return {
    authentication: {
      async verifyCredential(credential) {
        if (credential.value !== "valid-token") return null;
        return { principalId, kind: "human", status: "active" };
      },
    },
    memberships: {
      async findForPrincipalInOrganization(id, orgId) {
        return id === principalId && orgId === organizationId
          ? [{ principalId: id, organizationId: orgId, status: "active" }]
          : [];
      },
    },
  };
}

test("Planner document reads require authenticated organization context", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    personalPlanner: {
      async read(ctx) { calls.push(ctx); return { ok: true, document: { items: [item], version: 2, updatedAt: null } }; },
      async replace() { throw new Error("unused"); },
    },
  });
  try {
    const denied = await app.inject({ method: "GET", url: "/api/v1/personal-planner" });
    assert.equal(denied.statusCode, 400);
    const response = await app.inject({ method: "GET", url: "/api/v1/personal-planner", headers: authHeaders });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().document.version, 2);
    assert.equal(response.json().document.items[0].id, item.id);
    assert.deepEqual(calls, [context]);
  } finally {
    await app.close();
  }
});

test("Planner document replacement forwards the expected version and trusted identity", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    personalPlanner: {
      async read() { throw new Error("unused"); },
      async replace(ctx, expectedVersion, items) {
        calls.push({ ctx, expectedVersion, items });
        return { ok: true, document: { items, version: expectedVersion + 1, updatedAt: "2026-12-08T10:00:00.000Z" } };
      },
    },
  });
  try {
    const response = await app.inject({
      method: "PUT", url: "/api/v1/personal-planner", headers: authHeaders,
      payload: { expectedVersion: 3, items: [item] },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().document.version, 4);
    assert.deepEqual(calls, [{ ctx: context, expectedVersion: 3, items: [item] }]);
  } finally {
    await app.close();
  }
});

test("Planner stale-write responses expose the current cloud version without replacing data", async () => {
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    personalPlanner: {
      async read() { throw new Error("unused"); },
      async replace() {
        return { ok: false, code: "version_conflict", message: "Reload before retrying.", currentVersion: 8 };
      },
    },
  });
  try {
    const response = await app.inject({
      method: "PUT", url: "/api/v1/personal-planner", headers: authHeaders,
      payload: { expectedVersion: 7, items: [item] },
    });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().currentVersion, 8);
    assert.equal(response.json().error.code, "VERSION_CONFLICT");
  } finally {
    await app.close();
  }
});

test("Planner API rejects malformed entries and ignores caller-supplied tenant identity", async () => {
  let writes = 0;
  let received: { expectedVersion: number; items: unknown[] } | null = null;
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    personalPlanner: {
      async read() { throw new Error("unused"); },
      async replace(_context, expectedVersion, items) {
        writes += 1;
        received = { expectedVersion, items };
        return { ok: true, document: { items, version: 1, updatedAt: null } };
      },
    },
  });
  try {
    const invalid = await app.inject({
      method: "PUT", url: "/api/v1/personal-planner", headers: authHeaders,
      payload: { expectedVersion: 0, items: [{ ...item, date: "not-a-date" }] },
    });
    assert.equal(invalid.statusCode, 400);
    const unknown = await app.inject({
      method: "PUT", url: "/api/v1/personal-planner", headers: authHeaders,
      payload: { expectedVersion: 0, items: [item], organizationId },
    });
    assert.equal(unknown.statusCode, 200);
    assert.equal(writes, 1);
    assert.deepEqual(received, { expectedVersion: 0, items: [item] });
  } finally {
    await app.close();
  }
});
