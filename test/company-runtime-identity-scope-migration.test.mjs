import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000200_company_runtime_identity_scope.sql", import.meta.url);
const proofUrl = new URL("../db/proof/008-runtime-principal-authorization.sql", import.meta.url);
const scriptUrl = new URL("../scripts/test-postgres-proof.sh", import.meta.url);

test("runtime identity migration restores tenant membership RLS without granting global principal reads", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /CREATE POLICY company_os_runtime_tenant_scope/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /current_setting\('app\.organization_id', true\)/);
  assert.match(sql, /REVOKE SELECT ON TABLE public\.principals FROM company_os_runtime/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.company_os_is_active_tenant_principal[^\n]*FROM PUBLIC/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.company_os_is_active_tenant_principal/);
  assert.match(sql, /SET search_path = pg_catalog, public/);
});

test("PostgreSQL principal proof applies the migration and verifies tenant, status and registry isolation", async () => {
  const [proof, script] = await Promise.all([
    readFile(proofUrl, "utf8"),
    readFile(scriptUrl, "utf8"),
  ]);
  assert.match(script, /20261206000200_company_runtime_identity_scope\.sql/);
  assert.match(script, /008-runtime-principal-authorization\.sql/);
  assert.match(proof, /company_os_is_active_tenant_principal/);
  assert.match(proof, /different tenant context/);
  assert.match(proof, /revoked membership must fail closed/);
  assert.match(proof, /generic tenant runtime unexpectedly read the global principal registry/);
});
