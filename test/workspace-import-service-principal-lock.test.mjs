import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000400_workspace_import_service_principal_subtype.sql", import.meta.url);
const proofUrl = new URL("../db/proof/009-service-principal-lock.sql", import.meta.url);
const scriptUrl = new URL("../scripts/test-postgres-proof.sh", import.meta.url);

test("service executor helper validates and locks the active service principal inside the tenant transaction", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /v_principal_type <> 'service'/);
  assert.match(sql, /membership\.status = 'active'/);
  assert.match(sql, /FOR SHARE/);
  assert.match(sql, /SET search_path = pg_catalog, public/);
  assert.match(sql, /current_setting\('app\.organization_id', true\)/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.company_os_lock_workspace_import_executor/);
});

test("isolated PostgreSQL proof rejects wrong principal type, tenant and revoked membership", async () => {
  const [proof, script] = await Promise.all([
    readFile(proofUrl, "utf8"),
    readFile(scriptUrl, "utf8"),
  ]);
  assert.match(script, /20261206000400_workspace_import_service_principal_subtype\.sql/);
  assert.match(script, /009-service-principal-lock\.sql/);
  assert.match(proof, /agent principal must not be accepted/);
  assert.match(proof, /a different service key must not be accepted/);
  assert.match(proof, /revoked service membership must fail closed/);
});
