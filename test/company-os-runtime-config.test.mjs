import test from "node:test";
import assert from "node:assert/strict";
import { readCompanyOsRuntimeConfig, InvalidCompanyOsRuntimeConfigError } from "../src/infrastructure/config/company-os-runtime-config.ts";
const auth={SUPABASE_URL:"https://example.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"};
const database="postgresql://company_os_backend:pw@db.example.com:5432/postgres?sslmode=require";
test("no cloud variables preserves local-only mode",()=>assert.equal(readCompanyOsRuntimeConfig({}),null));
test("public Supabase Auth config works without a database password",()=>assert.deepEqual(readCompanyOsRuntimeConfig(auth),{supabaseUrl:auth.SUPABASE_URL,supabasePublishableKey:auth.SUPABASE_PUBLISHABLE_KEY}));
test("partial Supabase public config is rejected",()=>assert.throws(()=>readCompanyOsRuntimeConfig({SUPABASE_URL:auth.SUPABASE_URL}),InvalidCompanyOsRuntimeConfigError));
test("database connection requires restricted backend role and Supabase identity pair",()=>{
 assert.equal(readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database})?.databaseUrl,database);
 assert.throws(()=>readCompanyOsRuntimeConfig({DATABASE_URL:database}),/SUPABASE_URL/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:"postgresql://postgres:pw@db.example.com:5432/postgres?sslmode=require"}),/company_os_backend/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:"postgresql://company_os_backend:pw@db.example.com:5432/postgres"}),/TLS/);
});
test("non-HTTPS Supabase URLs are rejected for remote environments",()=>assert.throws(()=>readCompanyOsRuntimeConfig({...auth,SUPABASE_URL:"http://example.supabase.co"}),/HTTPS/));
test("Gemini configuration remains an explicit key and model pair",()=>{
 assert.throws(()=>readCompanyOsRuntimeConfig({GEMINI_API_KEY:"key"}),/GEMINI_API_KEY and GEMINI_MODEL/);
 assert.equal(readCompanyOsRuntimeConfig({GEMINI_API_KEY:"key",GEMINI_MODEL:"gemini-2.5-pro"})?.geminiModel,"gemini-2.5-pro");
});

test("workspace import approval requires an explicit paired server policy and bounded expiry",()=>{
 const policy={WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION:"workspace-import-policy-v1",WORKSPACE_IMPORT_APPROVAL_TTL_SECONDS:"3600"};
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION:policy.WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION}),/configured together/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy,WORKSPACE_IMPORT_APPROVAL_TTL_SECONDS:"59"}),/between 60 and 2592000/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy,WORKSPACE_IMPORT_APPROVAL_TTL_SECONDS:"1h"}),/configuration is invalid/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...policy}),/requires authenticated Supabase and PostgreSQL/);
 const config=readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy});
 assert.equal(config?.workspaceImportApprovalPolicyVersion,policy.WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION);
 assert.equal(config?.workspaceImportApprovalTtlSeconds,3600);
});

test("task readiness approval requires an explicit paired policy and bounded expiry",()=>{
 const policy={TASK_READINESS_APPROVAL_POLICY_VERSION:"task-readiness-policy-v1",TASK_READINESS_APPROVAL_TTL_SECONDS:"7200"};
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,TASK_READINESS_APPROVAL_POLICY_VERSION:policy.TASK_READINESS_APPROVAL_POLICY_VERSION}),/configured together/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy,TASK_READINESS_APPROVAL_TTL_SECONDS:"59"}),/between 60 and 2592000/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...policy}),/requires authenticated Supabase and PostgreSQL/);
 const config=readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy});
 assert.equal(config?.taskReadinessApprovalPolicyVersion,policy.TASK_READINESS_APPROVAL_POLICY_VERSION);
 assert.equal(config?.taskReadinessApprovalTtlSeconds,7200);
});

test("workspace import executor identity is server-only, UUID-validated and opt-in",()=>{
 const policy={WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION:"workspace-import-policy-v1",WORKSPACE_IMPORT_APPROVAL_TTL_SECONDS:"3600"};
 const executorId="44000000-0000-4000-8000-000000000004";
 assert.throws(()=>readCompanyOsRuntimeConfig({WORKSPACE_IMPORT_EXECUTOR_PRINCIPAL_ID:executorId}),/requires the workspace import approval policy configuration/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy,WORKSPACE_IMPORT_EXECUTOR_PRINCIPAL_ID:"not-a-uuid"}),/valid UUID/);
 const config=readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy,WORKSPACE_IMPORT_EXECUTOR_PRINCIPAL_ID:executorId});
 assert.equal(config?.workspaceImportExecutorPrincipalId,executorId);
 assert.equal(readCompanyOsRuntimeConfig({...auth,DATABASE_URL:database,...policy})?.workspaceImportExecutorPrincipalId,undefined);
});
