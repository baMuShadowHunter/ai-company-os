import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261209000400_permission_catalog_rls_hardening.sql", import.meta.url);

test("permission catalog is forced-RLS and runtime read-only", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql, /FORCE ROW LEVEL SECURITY/i);
  assert.match(sql, /FOR SELECT\s+TO company_os_runtime/i);
  assert.match(sql, /USING \(true\)/i);
  assert.match(sql, /REVOKE ALL PRIVILEGES[\s\S]*FROM PUBLIC, anon, authenticated, service_role, company_os_backend/i);
  assert.match(sql, /GRANT SELECT[\s\S]*TO company_os_runtime/i);
  assert.doesNotMatch(sql, /GRANT (?:INSERT|UPDATE|DELETE|ALL)[\s\S]*TO company_os_runtime/i);
});

test("permission catalog migration does not modify catalog rows or legacy memberships", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.doesNotMatch(sql, /INSERT\s+INTO\s+public\.permission_catalog/i);
  assert.doesNotMatch(sql, /UPDATE\s+public\.permission_catalog/i);
  assert.doesNotMatch(sql, /DELETE\s+FROM\s+public\.permission_catalog/i);
  assert.doesNotMatch(sql, /principal_memberships|organization_roles|principal_role_assignments/i);
});
