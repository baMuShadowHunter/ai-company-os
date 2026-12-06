import test from "node:test";
import assert from "node:assert/strict";
import { PostgresOrganizationAuthorization } from "../src/infrastructure/postgres/postgres-organization-authorization.ts";

const organizationId = "20000000-0000-4000-8000-000000000002";
const principalId = "40000000-0000-4000-8000-000000000004";
const resourceId = "50000000-0000-4000-8000-000000000005";

function fixture(allowed) {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.startsWith("SELECT (")) return { rows: [{ allowed }] };
      return { rows: [] };
    },
    release() {},
  };
  return {
    subject: new PostgresOrganizationAuthorization({ async connect() { return client; } }),
    calls,
  };
}

test("organization role permission is checked against current active membership and principal state", async () => {
  const f = fixture(true);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "task.create" }), true);
  assert.deepEqual(f.calls[3].values, [organizationId, principalId, "task.create", null, "task"]);
  assert.match(f.calls[3].sql, /principal_role_assignments/);
  assert.match(f.calls[3].sql, /company_os_is_active_tenant_principal/);
  assert.equal(f.calls[3].sql.includes("public.principals"), false);
});

test("manager-plan decisions and draft-task creation both require an executive role", async () => {
  const f = fixture(true);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "workflow.plan.tasks.create" }), true);
  assert.deepEqual(f.calls[3].values, [organizationId, principalId, "workflow.plan.tasks.create", null, "project"]);
  assert.match(f.calls[3].sql, /NOT IN \\('workflow\\.plan\\.decide','workflow\\.plan\\.tasks\\.create'\\) OR r\\.role_level='executive'/);
});

test("resource-scoped grants are evaluated only for a valid resource ID", async () => {
  const f = fixture(true);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "workflow.plan", resourceId }), true);
  assert.deepEqual(f.calls[3].values, [organizationId, principalId, "workflow.plan", resourceId, "project"]);
  assert.match(f.calls[3].sql, /public.resource_grants/);
});

test("malformed identity, permission or resource is denied before database access", async () => {
  const f = fixture(true);
  assert.equal(await f.subject.isAllowed({ organizationId: "bad", actorPrincipalId: principalId, permission: "task.read" }), false);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "*", resourceId }), false);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "task.read", resourceId: "bad" }), false);
  assert.equal(f.calls.length, 0);
});

test("missing permission denies by default", async () => {
  const f = fixture(false);
  assert.equal(await f.subject.isAllowed({ organizationId, actorPrincipalId: principalId, permission: "task.delete" }), false);
});


test("approval permissions support exact approval-request resource grants", async () => {
  const f = fixture(true);
  assert.equal(await f.subject.isAllowed({
    organizationId, actorPrincipalId: principalId, permission: "approval.consume", resourceId,
  }), true);
  assert.deepEqual(f.calls[3].values, [organizationId, principalId, "approval.consume", resourceId, "approval_request"]);
  assert.match(f.calls[3].sql, /public.resource_grants/);
});
