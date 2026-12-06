import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const projectId = "21000000-0000-4000-8000-000000000001";
const headers = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
const context = { principalId, principalKind: "human", organizationId };
const route = `/api/v1/projects/${projectId}/manager-plans`;
const planId = "31000000-0000-4000-8000-000000000001";
const decisionRoute = `/api/v1/manager-plans/${planId}/decision`;
const draft = {
  id: "plan-1", organizationId, projectId, proposedByPrincipalId: principalId,
  managerProfileId: "ceo-profile", state: "awaiting_ceo_review",
  highRiskApprovalRequired: false, plan: { id: "plan-1", goal: "Ship a release", workItems: [] },
  createdAt: "2026-12-06T10:00:00.000Z",
};
function identity() {
  return {
    authentication: {
      async verifyCredential(value) {
        assert.equal(value.value, "valid-token");
        return { principalId, kind: "human", status: "active" };
      },
    },
    memberships: {
      async findForPrincipalInOrganization(id, org) {
        return id === principalId && org === organizationId
          ? [{ principalId: id, organizationId: org, status: "active" }]
          : [];
      },
    },
  };
}
function appFor(managerPlanning, geminiConfigured = true) {
  return buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    managerPlanning,
    geminiConfigured,
  });
}

test("manager planning endpoint authenticates and uses project scope from the URL", async () => {
  const calls = [];
  const app = appFor({
    async propose(ctx, command) { calls.push({ ctx, command }); return { ok: true, draft }; },
    async listForProject(ctx, id) { calls.push({ ctx, id }); return { ok: true, items: [draft] }; },
  });
  try {
    const response = await app.inject({
      method: "POST", url: route, headers,
      payload: { goal: "Ship a release", constraints: "No production deployment" },
    });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().draft.state, "awaiting_ceo_review");
    assert.deepEqual(calls[0], {
      ctx: context,
      command: { projectId, goal: "Ship a release", constraints: "No production deployment" },
    });
    const listed = await app.inject({ method: "GET", url: route, headers });
    assert.equal(listed.statusCode, 200);
    assert.equal(listed.json().items.length, 1);
  } finally { await app.close(); }
});

test("manager planning endpoint rejects forged organization and unknown fields", async () => {
  const calls = [];
  const app = appFor({
    async propose(ctx, command) { calls.push(command); return { ok: true, draft }; },
    async listForProject() { return { ok: true, items: [] }; },
  });
  try {
    const forged = await app.inject({
      method: "POST", url: route, headers,
      payload: { goal: "Ship", organizationId: "20000000-0000-4000-8000-000000000002" },
    });
    assert.equal(forged.statusCode, 201);
    assert.deepEqual(calls[0], { projectId, goal: "Ship" });
    const invalidProject = await app.inject({
      method: "POST", url: "/api/v1/projects/not-a-uuid/manager-plans", headers,
      payload: { goal: "Ship" },
    });
    assert.equal(invalidProject.statusCode, 400);
    assert.equal(calls.length, 1);
  } finally { await app.close(); }
});

test("manager planning endpoint fails closed when Gemini is not configured", async () => {
  let calls = 0;
  const app = appFor({ async propose() { calls += 1; return { ok: true, draft }; } }, false);
  try {
    const response = await app.inject({ method: "POST", url: route, headers, payload: { goal: "Ship" } });
    assert.equal(response.statusCode, 503);
    assert.equal(calls, 0);
  } finally { await app.close(); }
});

test("manager planning endpoint maps forbidden proposals", async () => {
  const app = appFor({
    async propose() { return { ok: false, code: "forbidden", message: "Denied" }; },
    async listForProject() { return { ok: false, code: "forbidden", message: "Denied" }; },
  });
  try {
    const response = await app.inject({ method: "POST", url: route, headers, payload: { goal: "Ship" } });
    assert.equal(response.statusCode, 403);
    const listed = await app.inject({ method: "GET", url: route, headers });
    assert.equal(listed.statusCode, 403);
  } finally { await app.close(); }
});


test("CEO manager-plan decision endpoint authenticates, validates and forwards the exact versioned decision", async () => {
  const calls = [];
  const approved = { ...draft, id: planId, state: "approved", version: 1, decision: {
    outcome: "approved", decidedByPrincipalId: principalId, decidedAt: "2026-12-06T11:00:00.000Z",
    reason: "Evidence is complete.", findings: [],
  } };
  const app = appFor({
    async propose() { return { ok: true, draft }; },
    async listForProject() { return { ok: true, items: [draft] }; },
    async decide(ctx, id, command) { calls.push({ ctx, id, command }); return { ok: true, plan: approved }; },
  });
  try {
    const response = await app.inject({
      method: "PATCH", url: decisionRoute, headers,
      payload: { expectedVersion: 0, outcome: "approved", reason: "Evidence is complete." },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().plan.state, "approved");
    assert.deepEqual(calls[0], {
      ctx: context, id: planId,
      command: { expectedVersion: 0, outcome: "approved", reason: "Evidence is complete.", findings: [] },
    });
    const invalid = await app.inject({
      method: "PATCH", url: decisionRoute, headers,
      payload: { expectedVersion: 0, outcome: "approved", reason: "Evidence is complete.", admin: true },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(calls.length, 1);
  } finally { await app.close(); }
});

test("CEO manager-plan decision endpoint maps authorization and version conflicts", async () => {
  const app = appFor({
    async propose() { return { ok: true, draft }; },
    async listForProject() { return { ok: true, items: [draft] }; },
    async decide() { return { ok: false, code: "forbidden", message: "CEO decision permission required." }; },
  });
  try {
    const denied = await app.inject({ method: "PATCH", url: decisionRoute, headers,
      payload: { expectedVersion: 0, outcome: "rejected", reason: "Not authorized." } });
    assert.equal(denied.statusCode, 403);
  } finally { await app.close(); }

  const conflictApp = appFor({
    async propose() { return { ok: true, draft }; },
    async listForProject() { return { ok: true, items: [draft] }; },
    async decide() { return { ok: false, code: "version_conflict", message: "Refresh the plan." }; },
  });
  try {
    const conflict = await conflictApp.inject({ method: "PATCH", url: decisionRoute, headers,
      payload: { expectedVersion: 0, outcome: "approved", reason: "Reviewed." } });
    assert.equal(conflict.statusCode, 409);
  } finally { await conflictApp.close(); }
});
