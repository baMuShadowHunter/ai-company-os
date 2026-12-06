import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000400_workspace_import_service_principal_subtype.sql", import.meta.url);

test("workspace import executor identity is a dedicated, inaccessible service subtype", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.service_principals/);
  assert.match(sql, /v_service_key = 'workspace-import-executor'/);
  assert.match(sql, /FOR SHARE/);
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE public\.service_principals FROM PUBLIC, company_os_runtime/);
  assert.match(sql, /REVOKE ALL PRIVILEGES ON TABLE public\.service_principals FROM %I/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.company_os_lock_workspace_import_executor/);
});
