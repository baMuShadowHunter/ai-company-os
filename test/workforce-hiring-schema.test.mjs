import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const migrationPath=new URL("../supabase/migrations/20261204000300_company_workforce_hiring_foundation.sql",import.meta.url);
test("production hiring schema creates requisitions, candidate links and attributed events",async()=>{const sql=await readFile(migrationPath,"utf8");for(const table of ["departments","workforce_profiles","workforce_profile_charter_versions","department_history","workforce_requisitions","workforce_requisition_events"])assert.match(sql,new RegExp("CREATE TABLE IF NOT EXISTS public\\."+table));assert.match(sql,/UNIQUE\\(organization_id,id\\)/);assert.match(sql,/FOREIGN KEY\\(organization_id,requisition_id\\)/);assert.match(sql,/idempotency_idx/);});
test("runtime role is non-login and tenant records are forced through RLS",async()=>{const sql=await readFile(migrationPath,"utf8");assert.match(sql,/CREATE ROLE company_os_runtime NOLOGIN NOINHERIT/);assert.match(sql,/ALTER TABLE public.%I FORCE ROW LEVEL SECURITY/);assert.match(sql,/current_setting\\(''app\\.organization_id'',true\\)/);assert.match(sql,/REVOKE UPDATE,DELETE ON public\\.workforce_profile_charter_versions,public\\.department_history,public\\.workforce_requisition_events FROM company_os_runtime/);});
test("the hiring schema does not silently expose tenant records through Supabase client roles",async()=>{const sql=await readFile(migrationPath,"utf8");assert.doesNotMatch(sql,/GRANT [^;]+ TO (anon|authenticated)/);assert.match(sql,/COMMENT ON TABLE public\\.workforce_requisitions/);});
test("the hiring operating record states the autonomous HR runtime is not live",async()=>{const doc=await readFile(new URL("../docs/implementation/workforce-hiring-pipeline-v0.1.md",import.meta.url),"utf8");assert.match(doc,/HR & Talent Manager workforce profile is currently planned, not active/);assert.match(doc,/model adapter are not wired/);});

test("API-facing client roles have no table privileges after explicit hardening",async()=>{
 const sql=await readFile(new URL("../supabase/migrations/20261204000400_restrict_client_table_privileges.sql",import.meta.url),"utf8");
 assert.ok(sql.includes("FROM PUBLIC, anon, authenticated, service_role"));
 assert.ok(sql.includes("GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.departments, public.workforce_profiles, public.workforce_requisitions TO company_os_runtime"));
});
