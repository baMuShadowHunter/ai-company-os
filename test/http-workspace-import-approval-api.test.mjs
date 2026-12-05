import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";
import { ApprovalForbiddenError } from "../src/application/approvals/approval-service.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const headers = { authorization: "Bearer valid-token", "x-organization-id": organizationId };
const context = { principalId, principalKind: "human", organizationId };
const command = {
  sourceWorkspace: {
    workspaceId: "local-workspace",
    projects: [{ id: "p-local", key: "p-local", name: "Local project", status: "active", owner: "person-local" }],
    tasks: [{ id: "t-local", projectId: "p-local", title: "Local task" }],
    people: [{ id: "person-local", name: "Owner" }],
  },
  principalMappings: [{ localPersonId: "person-local", principalId }],
  decisions: [{
    sourceRecordKind: "project", sourceRecordId: "p-local", sourceFingerprint: "sha256:" + "a".repeat(64),
    action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null,
  }],
};
function identity() {
  return {
    authentication: { async verifyCredential(value) { assert.equal(value.value, "valid-token"); return { principalId, kind: "human", status: "active" }; } },
    memberships: { async findForPrincipalInOrganization(id, org) { return id === principalId && org === organizationId ? [{ principalId: id, organizationId: org, status: "active" }] : []; } },
  };
}
function success() {
  return {
    approval: { id: "a1000000-0000-4000-8000-000000000001", state: "requested", version: 1 },
    preview: { writesEnabled: false, projects: [], tasks: [] },
    payloadHash: "sha256:" + "b".repeat(64),
    previewHash: "sha256:" + "c".repeat(64),
  };
}
function appFor(service) {
  return buildApiApp({ async checkReadiness() { return true; }, organizationContext: identity(), workspaceImportApproval: service });
}

test("workspace import approval endpoint authenticates and forwards only validated source choices", async () => {
  const calls = [];
  const app = appFor({ async submit(ctx, body) { calls.push({ ctx, body }); return { ok: true, ...success() }; } });
  try {
    const denied = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/approval-requests", payload: command });
    assert.equal(denied.statusCode, 400);
    assert.equal(calls.length, 0);
    const response = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers, payload: command });
    assert.equal(response.statusCode, 201);
    assert.equal(response.json().approval.state, "requested");
    assert.equal(response.json().payloadHash, success().payloadHash);
    assert.deepEqual(calls, [{ ctx: context, body: command }]);
  } finally { await app.close(); }
});

test("workspace import approval endpoint rejects malformed choices and body-supplied tenant data", async () => {
  const calls = [];
  const app = appFor({ async submit(ctx, body) { calls.push({ ctx, body }); return { ok: true, ...success() }; } });
  try {
    const missingDecision = await app.inject({
      method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers,
      payload: { ...command, decisions: [] },
    });
    assert.equal(missingDecision.statusCode, 400);
    const forgedTenant = await app.inject({
      method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers,
      payload: { ...command, organizationId: "20000000-0000-4000-8000-000000000002" },
    });
    assert.equal(forgedTenant.statusCode, 201);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].ctx, context);
    assert.equal(calls[0].body.sourceWorkspace.workspaceId, command.sourceWorkspace.workspaceId);
  } finally { await app.close(); }
});

test("workspace import approval endpoint maps application failures without leaking internals", async () => {
  const app = appFor({ async submit() {
    return { ok: false, code: "unresolved_principal_mapping", message: "Owner mapping is unresolved." };
  } });
  try {
    const response = await app.inject({ method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers, payload: command });
    assert.equal(response.statusCode, 422);
    assert.equal(response.json().error.code, "UNRESOLVED_PRINCIPAL_MAPPING");
    assert.equal(response.json().error.message, "Owner mapping is unresolved.");
  } finally { await app.close(); }
});

test("workspace import approval endpoint handles authorization denial and policy outages", async () => {
  const forbidden = appFor({ async submit() { throw new ApprovalForbiddenError(); } });
  const unavailable = appFor({ async submit() { return { ok: false, code: "policy_unavailable", message: "Approval policy unavailable." }; } });
  try {
    const denied = await forbidden.inject({ method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers, payload: command });
    assert.equal(denied.statusCode, 403);
    const outage = await unavailable.inject({ method: "POST", url: "/api/v1/workspace-imports/approval-requests", headers, payload: command });
    assert.equal(outage.statusCode, 503);
  } finally { await forbidden.close(); await unavailable.close(); }
});

test("workspace import approval endpoint reports rolled-back persistence failures as unavailable",async()=>{
 const app=appFor({async submit(){return{ok:false,code:"approval_submission_failed",message:"The atomic approval request could not be persisted."};}});
 try{
  const response=await app.inject({method:"POST",url:"/api/v1/workspace-imports/approval-requests",headers,payload:command});
  assert.equal(response.statusCode,503);
  assert.equal(response.json().error.code,"APPROVAL_SUBMISSION_FAILED");
 }finally{await app.close();}
});

test("workspace import approval endpoint is absent when no explicit approval service and policy are configured",async()=>{
 const app=buildApiApp({async checkReadiness(){return true;},organizationContext:identity()});
 try{
  const response=await app.inject({method:"POST",url:"/api/v1/workspace-imports/approval-requests",headers,payload:command});
  assert.equal(response.statusCode,404);
  assert.equal(response.json().error.code,"NOT_FOUND");
 }finally{await app.close();}
});
