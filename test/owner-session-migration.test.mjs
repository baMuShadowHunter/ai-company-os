import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = new URL("../supabase/migrations/20261209000100_founder_owner_sessions.sql", import.meta.url);

test("owner session migration stores only opaque token digests in a private schema", async () => {
  const sql = await readFile(migration, "utf8");
  for (const fragment of [
    "CREATE SCHEMA IF NOT EXISTS app_private",
    "CREATE TABLE IF NOT EXISTS app_private.owner_sessions",
    "token_hash text PRIMARY KEY",
    "ENABLE ROW LEVEL SECURITY",
    "FORCE ROW LEVEL SECURITY",
    "TO company_os_backend",
    "GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE app_private.owner_sessions TO company_os_backend",
  ]) assert.ok(sql.includes(fragment), "missing owner session migration contract: " + fragment);
  assert.ok(sql.includes("CHECK (token_hash ~ '^[0-9a-f]{64}$')"));
});

test("owner sessions are not granted to browser-facing or service roles", async () => {
  const sql = await readFile(migration, "utf8");
  assert.match(sql, /REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(sql, /REVOKE ALL ON TABLE app_private\.owner_sessions FROM PUBLIC, anon, authenticated, service_role/);
  assert.doesNotMatch(sql, /GRANT .* TO (PUBLIC|anon|authenticated|service_role)/i);
});
