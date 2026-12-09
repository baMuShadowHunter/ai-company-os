import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../supabase/migrations/20261209000200_founder_workspace_document.sql", import.meta.url), "utf8");

test("workspace document migration acquires and releases its temporary schema-owner role", () => {
  const grant = sql.indexOf("GRANT company_os_schema_owner TO postgres;");
  const setRole = sql.indexOf("SET ROLE company_os_schema_owner;");
  const resetRole = sql.lastIndexOf("RESET ROLE;");
  const revoke = sql.lastIndexOf("REVOKE company_os_schema_owner FROM postgres;");
  assert.ok(grant >= 0 && setRole > grant, "temporary role grant must precede SET ROLE");
  assert.ok(resetRole > setRole && revoke > resetRole, "temporary role membership must be revoked after RESET ROLE");
});
