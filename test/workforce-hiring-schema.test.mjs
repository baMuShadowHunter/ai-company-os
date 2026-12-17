import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("archived legacy workforce schema contains department, profile, charter, requisition and event tables", async () => {
 const sql = await read("../db/legacy-migrations/20261204000300_company_workforce_hiring_foundation.sql");
 for (const table of ["departments","workforce_profiles","workforce_profile_charter_versions","department_history","workforce_requisitions","workforce_requisition_events"]) {
  assert.ok(sql.includes("CREATE TABLE IF NOT EXISTS public."+table), "missing table "+table);
 }
 assert.ok(sql.includes("UNIQUE(organization_id,id)"));
 assert.ok(sql.includes("FOREIGN KEY(organization_id,requisition_id)"));
 assert.ok(sql.includes("workforce_requisitions_idempotency_idx"));
});

test("workforce data is tenant scoped and forced through RLS", async () => {
 const sql = await read("../db/legacy-migrations/20261204000300_company_workforce_hiring_foundation.sql");
 assert.ok(sql.includes("CREATE ROLE company_os_runtime NOLOGIN NOINHERIT"));
 assert.ok(sql.includes("FORCE ROW LEVEL SECURITY"));
 assert.ok(sql.includes("current_setting('app.organization_id',true)"));
 assert.ok(sql.includes("REVOKE UPDATE,DELETE ON public.workforce_profile_charter_versions,public.department_history,public.workforce_requisition_events FROM company_os_runtime"));
});

test("archived legacy workforce migration grants no direct table privileges to Supabase API roles", async () => {
 const sql = await read("../db/legacy-migrations/20261204000300_company_workforce_hiring_foundation.sql");
 assert.ok(!sql.includes(" TO anon"));
 assert.ok(!sql.includes(" TO authenticated"));
 assert.ok(sql.includes("COMMENT ON TABLE public.workforce_requisitions"));
});

test("hiring documentation clearly distinguishes the planned HR profile from a live agent", async () => {
 const doc = await read("../docs/implementation/workforce-hiring-pipeline-v0.1.md");
 assert.ok(doc.includes("HR & Talent Manager workforce profile is currently planned, not active"));
 assert.ok(doc.includes("model adapter are not wired"));
});

test("default API-role table privileges are explicitly removed", async () => {
 const sql = await read("../db/legacy-migrations/20261204000400_restrict_client_table_privileges.sql");
 assert.ok(sql.includes("FROM PUBLIC, anon, authenticated, service_role"));
 assert.ok(sql.includes("GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments, public.workforce_profiles, public.workforce_requisitions TO company_os_runtime"));
});

test("AI principal provisioning is tenant checked and runtime has no direct principal inserts", async () => {
 const sql = await read("../db/legacy-migrations/20261204000500_secure_ai_employee_principal_provisioning.sql");
 assert.ok(sql.includes("SECURITY DEFINER"));
 assert.ok(sql.includes("current_setting('app.organization_id',true)"));
 assert.ok(sql.includes("VALUES('agent','active')"));
 assert.ok(sql.includes("GRANT EXECUTE ON FUNCTION public.provision_ai_employee_principal(uuid) TO company_os_runtime"));
 assert.ok(sql.includes("REVOKE ALL PRIVILEGES ON TABLE"));
 assert.ok(sql.includes("FROM company_os_runtime"));
});
