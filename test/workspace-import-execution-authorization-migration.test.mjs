import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000100_workspace_import_execution_authorization.sql", import.meta.url);

test("workspace import execution is a critical CEO invocation permission, separate from approval consumption", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /'workspace_import\.execute'[\s\S]*'critical'/);
  assert.match(sql, /WHERE role\.role_key = 'founder-ceo'/);
  assert.match(sql, /approval\.consume remains reserved for explicitly granted service principals/);
  assert.doesNotMatch(sql, /'approval\.consume'[\s\S]*INSERT INTO public\.organization_role_permissions/);
});
