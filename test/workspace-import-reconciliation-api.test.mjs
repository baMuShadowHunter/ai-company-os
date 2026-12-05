import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const context = { principalId, principalKind: "human", organizationId };
const headers = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
const identity = {
  authentication: { async verifyCredential(value) { assert.equal(value.value, "valid-token"); return { principalId, kind: "human", status: "active" }; } },
  memberships: { async findForPrincipalInOrganization(id, org) { return id === principalId && org === organizationId ? [{ principalId: id, organizationId: org, status: "active" }] : []; } },
};
test("workspace import reconciliation API derives tenant from authenticated context and accepts no client fingerprint", async () => {
  const calls = [];
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity, importReconciliation: {
    async reconcile(ctx, input) { calls.push({ ctx, input }); return { sourceFingerprint: "sha256:" + "a".repeat(64), decision: { kind: "new" } }; },
  } });
  const payload = { sourceWorkspaceId: "workspace-a", sourceRecordKind: "project", sourceRecordId: "local-project-1", idempotencyKey: "request-a", mappingContractVersion: "mapping-v1", sourcePayload: { name: "Company OS" } };
  try {
    const denied = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/reconcile", payload });
    assert.equal(denied.statusCode, 400);
    const response = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/reconcile", headers, payload: { ...payload, organizationId: "20000000-0000-4000-8000-000000000002" } });
    assert.equal(response.statusCode, 200);
    assert.equal("organizationId" in calls[0].input, false);
    assert.equal("sourceFingerprint" in calls[0].input, false);
    const valid = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/reconcile", headers, payload });
    assert.equal(valid.statusCode, 200);
    assert.deepEqual(calls, [{ ctx: context, input: payload }, { ctx: context, input: payload }]);
  } finally { await app.close(); }
});
