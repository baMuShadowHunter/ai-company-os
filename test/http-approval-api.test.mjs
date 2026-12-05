import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const approvalId = "a1000000-0000-4000-8000-000000000001";
const context = { principalId, principalKind: "human", organizationId };
const headers = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
function identity() {
  return {
    authentication: { async verifyCredential(value) { assert.equal(value.value, "valid-token"); return { principalId, kind: "human", status: "active" }; } },
    memberships: { async findForPrincipalInOrganization(id, org) { return id === principalId && org === organizationId ? [{ principalId: id, organizationId: org, status: "active" }] : []; } },
  };
}
function approval() {
  return { id: approvalId, organizationId, requesterPrincipalId: principalId, state: "draft", version: 0, actionType: null, target: null, payloadHash: null, policyVersion: null, expiresAt: null, decision: null, revokedByPrincipalId: null, revocationReason: null, expiredAt: null, consumedByPrincipalId: null, consumedAt: null, createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z" };
}

test("approval draft API requires verified organization context and returns a created draft", async () => {
  const calls = [];
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), approvals: {
    async createDraft(ctx) { calls.push(ctx); return approval(); },
  } });
  try {
    const denied = await app.inject({ method: "POST", url: "/api/v1/approvals" });
    assert.equal(denied.statusCode, 400);
    assert.equal(calls.length, 0);
    const response = await app.inject({ method: "POST", url: "/api/v1/approvals", headers });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().approval.state, "draft");
    assert.deepEqual(calls, [context]);
  } finally { await app.close(); }
});

test("approval transition API forwards the expected version, command and immutable snapshot", async () => {
  const calls = [];
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), approvals: {
    async createDraft() { throw new Error("unused"); },
    async transition(...args) { calls.push(args); return { ok: true, approval: { ...approval(), state: "requested", version: 1 }, event: { type: "approval.transitioned", from: "draft", to: "requested", previousVersion: 0, newVersion: 1 } }; },
  } });
  const snapshot = { actionType: "project.publish", target: { resourceType: "project", resourceId: approvalId }, payloadHash: "sha256:" + "a".repeat(64), previewHash: null, payloadSnapshot: "{\"action\":\"publish\"}" };
  const command = { type: "request", actionType: "project.publish", target: snapshot.target, payloadHash: snapshot.payloadHash, policyVersion: "v1", expiresAt: "2026-12-06T00:00:00.000Z" };
  try {
    const response = await app.inject({ method: "PATCH", url: "/api/v1/approvals/" + approvalId, headers, payload: { expectedVersion: 0, command, snapshot } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().approval.state, "requested");
    assert.deepEqual(calls, [[context, approvalId, 0, command, snapshot]]);
  } finally { await app.close(); }
});

test("approval transition API rejects malformed versions and never trusts a body-supplied tenant", async () => {
  let called = false;
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), approvals: {
    async createDraft() { throw new Error("unused"); },
    async transition() { called = true; return null; },
  } });
  try {
    const response = await app.inject({ method: "PATCH", url: "/api/v1/approvals/" + approvalId, headers, payload: { expectedVersion: -1, command: { type: "decide" }, organizationId: "20000000-0000-4000-8000-000000000002" } });
    assert.equal(response.statusCode, 400);
    assert.equal(called, false);
  } finally { await app.close(); }
});

test("approval inbox API requires verified context and passes bounded filters to the service", async () => {
  const calls = [];
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), approvals: {
    async createDraft() { throw new Error("unused"); },
    async transition() { throw new Error("unused"); },
    async list(ctx, options) { calls.push({ ctx, options }); return { items: [], total: 0, ...options }; },\n    async events(ctx, id) { calls.push({ ctx, id }); return []; },
  } });
  try {
    const denied = await app.inject({ method: "GET", url: "/api/v1/approvals" });
    assert.equal(denied.statusCode, 400);
    const response = await app.inject({ method: "GET", url: "/api/v1/approvals?state=requested&limit=20&offset=40", headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(calls, [{ ctx: context, options: { limit: 20, offset: 40, state: "requested" } }]);
    const invalid = await app.inject({ method: "GET", url: "/api/v1/approvals?state=unknown", headers });
    assert.equal(invalid.statusCode, 400);
  } finally { await app.close(); }
});

test("approval event history API is authenticated and tenant-bound", async () => {
  const calls = [];
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), approvals: {
    async createDraft() { throw new Error("unused"); }, async transition() { throw new Error("unused"); },
    async list() { return { items: [], total: 0, limit: 50, offset: 0 }; },
    async events(ctx, id) { calls.push({ ctx, id }); return []; },
  } });
  try {
    const response = await app.inject({ method: "GET", url: "/api/v1/approvals/" + approvalId + "/events", headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { events: [] });
    assert.deepEqual(calls, [{ ctx: context, id: approvalId }]);
  } finally { await app.close(); }
});
