import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";
import { WorkspaceImportExecutionForbiddenError } from "../src/application/imports/workspace-import-execution-service.ts";
import { WorkspaceImportExecutionVersionConflictError } from "../src/infrastructure/postgres/workspace-import-execution-repository.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const approvalRequestId = "51000000-0000-4000-8000-000000000001";
const headers = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
const context = { principalId, principalKind: "human", organizationId };
const command = { expectedVersion: 4 };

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
function appFor(service) {
  return buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    workspaceImportExecution: service,
  });
}
const route = `/api/v1/workspace-imports/approval-requests/${approvalRequestId}/execute`;

test("workspace import execution endpoint authenticates and forwards only approval ID and expected version", async () => {
  const calls = [];
  const app = appFor({
    async execute(ctx, input) {
      calls.push({ ctx, input });
      return { status: "executed", organizationId, approvalRequestId, approvalVersion: 5, records: [] };
    },
  });
  try {
    const missingOrg = await app.inject({ method: "POST", url: route, payload: command });
    assert.equal(missingOrg.statusCode, 400);
    assert.equal(calls.length, 0);
    const response = await app.inject({ method: "POST", url: route, headers, payload: command });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().execution.status, "executed");
    assert.deepEqual(calls, [{ ctx: context, input: { approvalRequestId, expectedApprovalVersion: 4 } }]);
  } finally { await app.close(); }
});

test("workspace import execution endpoint rejects extra executor identity fields and invalid versions", async () => {
  let calls = 0;
  const app = appFor({ async execute() { calls += 1; return { status: "executed" }; } });
  try {
    const forgedExecutor = await app.inject({
      method: "POST", url: route, headers,
      payload: { ...command, executorPrincipalId: "44000000-0000-4000-8000-000000000004" },
    });
    assert.equal(forgedExecutor.statusCode, 400);
    const invalidVersion = await app.inject({ method: "POST", url: route, headers, payload: { expectedVersion: -1 } });
    assert.equal(invalidVersion.statusCode, 400);
    const invalidId = await app.inject({
      method: "POST", url: "/api/v1/workspace-imports/approval-requests/not-a-uuid/execute",
      headers, payload: command,
    });
    assert.equal(invalidId.statusCode, 400);
    assert.equal(calls, 0);
  } finally { await app.close(); }
});

test("workspace import execution endpoint maps authorization and optimistic concurrency failures", async () => {
  const forbidden = appFor({ async execute() { throw new WorkspaceImportExecutionForbiddenError(); } });
  const conflict = appFor({ async execute() { throw new WorkspaceImportExecutionVersionConflictError(); } });
  try {
    const denied = await forbidden.inject({ method: "POST", url: route, headers, payload: command });
    assert.equal(denied.statusCode, 403);
    const stale = await conflict.inject({ method: "POST", url: route, headers, payload: command });
    assert.equal(stale.statusCode, 409);
  } finally { await forbidden.close(); await conflict.close(); }
});

test("workspace import execution endpoint is absent until the server execution service is configured", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity() });
  try {
    const response = await app.inject({ method: "POST", url: route, headers, payload: command });
    assert.equal(response.statusCode, 404);
  } finally { await app.close(); }
});
