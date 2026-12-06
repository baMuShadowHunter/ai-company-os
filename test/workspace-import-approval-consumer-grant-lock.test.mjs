import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000400_workspace_import_service_principal_subtype.sql", import.meta.url);
const proofUrl = new URL("../db/proof/010-approval-consumer-grant-lock.sql", import.meta.url);
const scriptUrl = new URL("../scripts/test-postgres-proof.sh", import.meta.url);

test("executor approval grant helper locks only the exact active approval.consume resource grant", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /resource_grant\.permission_key = 'approval\.consume'/);
  assert.match(sql, /resource_grant\.resource_type = 'approval_request'/);
  assert.match(sql, /resource_grant\.resource_id = p_approval_request_id/);
  assert.match(sql, /resource_grant\.status = 'active'/);
  assert.match(sql, /FOR SHARE/);
  assert.match(sql, /current_setting\('app\.organization_id', true\)/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.company_os_lock_workspace_import_approval_grant/);
});

test("isolated PostgreSQL proof rejects other approval IDs, principals, tenants and revoked grants", async () => {
  const [proofText, scriptText] = await Promise.all([
    readFile(proofUrl, "utf8"),
    readFile(scriptUrl, "utf8"),
  ]);
  assert.match(scriptText, /010-approval-consumer-grant-lock\.sql/);
  assert.match(proofText, /different approval request/);
  assert.match(proofText, /cross the verified tenant boundary/);
  assert.match(proofText, /revoked approval.consume grant must fail closed/);
});
