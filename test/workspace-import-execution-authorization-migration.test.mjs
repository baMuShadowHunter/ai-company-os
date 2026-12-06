import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261206000100_workspace_import_execution_authorization.sql", import.meta.url);
const proofUrl = new URL("../db/proof/approval/004-workspace-import-execution-authorization.sql", import.meta.url);
const scriptUrl = new URL("../scripts/test-approval-migration.sh", import.meta.url);

test("workspace import execution is a critical CEO invocation permission, separate from approval consumption", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /'workspace_import\.execute'[\s\S]*'critical'/);
  assert.match(sql, /WHERE role\.role_key = 'founder-ceo'/);
  assert.match(sql, /approval\.consume remains reserved for explicitly granted service principals/);
  assert.equal(sql.includes("SELECT role.organization_id, role.id, 'approval.consume'"), false);
});

test("isolated PostgreSQL approval proof applies and asserts the execution authorization migration", async () => {
  const [proof, script] = await Promise.all([
    readFile(proofUrl, "utf8"),
    readFile(scriptUrl, "utf8"),
  ]);
  assert.match(script, /20261206000100_workspace_import_execution_authorization\.sql/);
  assert.match(script, /004-workspace-import-execution-authorization\.sql/);
  assert.match(proof, /workspace_import\.execute/);
  assert.match(proof, /approval\.consume/);
  assert.match(proof, /founder-ceo/);
});
