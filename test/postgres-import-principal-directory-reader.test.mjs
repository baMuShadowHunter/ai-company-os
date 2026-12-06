import test from "node:test";
import assert from "node:assert/strict";
import { PostgresImportPrincipalDirectoryReader } from "../src/infrastructure/postgres/postgres-import-principal-directory-reader.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const p1 = "20000000-0000-4000-8000-000000000001";
function setup(rows = []) {
  const statements = [];
  const client = {
    async query(sql, values = []) {
      statements.push({ sql, values });
      return sql.includes("FROM public.principal_memberships") ? { rows } : { rows: [] };
    },
    release(error) { assert.equal(error, undefined); },
  };
  return { reader: new PostgresImportPrincipalDirectoryReader({ connect: async () => client }), statements };
}
test("reads only active tenant members in a read-only repeatable-read transaction", async () => {
  const { reader, statements } = setup([{ principalId: p1, status: "active" }]);
  assert.deepEqual(await reader.listActive(organizationId), [{ id: p1, status: "active" }]);
  assert.equal(statements[0].sql, "BEGIN");
  assert.ok(statements.some(x => x.sql.includes("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")));
  assert.ok(statements.some(x => x.sql.includes("SET LOCAL ROLE company_os_runtime")));
  const scope = statements.find(x => x.sql.includes("app.organization_id"));
  assert.deepEqual(scope.values, [organizationId]);
  const query = statements.find(x => x.sql.includes("FROM public.principal_memberships"));
  assert.deepEqual(query.values, [organizationId]);
  assert.match(query.sql, /membership\.status = 'active'/);
  assert.match(query.sql, /company_os_is_active_tenant_principal/);
  assert.doesNotMatch(query.sql, /FROM public\.principals/);
  assert.match(query.sql, /valid_until IS NULL/);
  assert.equal(statements.at(-1).sql, "COMMIT");
});
test("rejects malformed tenant scope before acquiring a database connection", async () => {
  let connections = 0;
  const reader = new PostgresImportPrincipalDirectoryReader({ connect: async () => { connections++; throw new Error("unexpected"); } });
  await assert.rejects(reader.listActive("not-a-uuid"), /verified organization UUID/);
  assert.equal(connections, 0);
});
test("rejects duplicate or malformed principal evidence and rolls back", async () => {
  const duplicate = setup([{ principalId: p1, status: "active" }, { principalId: p1, status: "active" }]);
  await assert.rejects(duplicate.reader.listActive(organizationId), /invalid, inactive or duplicate/);
  assert.equal(duplicate.statements.at(-1).sql, "ROLLBACK");
  const malformed = setup([{ principalId: "not-a-uuid", status: "active" }]);
  await assert.rejects(malformed.reader.listActive(organizationId), /invalid, inactive or duplicate/);
});
test("rejects unexpected inactive principal rows rather than returning them", async () => {
  const inactive = setup([{ principalId: p1, status: "suspended" }]);
  await assert.rejects(inactive.reader.listActive(organizationId), /invalid, inactive or duplicate/);
});
