import test from "node:test";
import assert from "node:assert/strict";
import { readCompanyOsRuntimeConfig, InvalidCompanyOsRuntimeConfigError } from "../src/infrastructure/config/company-os-runtime-config.ts";

const auth={SUPABASE_URL:"https://example.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test"};
const database="postgresql://company_os_backend:pw@db.example.com:5432/postgres?sslmode=require";
const hash="$argon2id$v=19$m=65536,t=3,p=1$MDEyMzQ1Njc4OWFiY2RlZg$MDEyMzQ1Njc4OWFiY2RlZg";
const owner={OWNER_EMAIL:"founder@example.com",OWNER_PASSWORD_HASH:hash,OWNER_WORKSPACE_ID:"e3219384-261a-4619-8e17-fb4ae7c7676b",OWNER_PRINCIPAL_ID:"8b1db0ed-44fe-4a45-ad1e-284a43e1305c"};

test("no cloud variables preserves local-only mode",()=>assert.equal(readCompanyOsRuntimeConfig({}),null));
test("public Supabase client config is optional and validated as a pair",()=>{
 assert.deepEqual(readCompanyOsRuntimeConfig(auth),{supabaseUrl:auth.SUPABASE_URL,supabasePublishableKey:auth.SUPABASE_PUBLISHABLE_KEY,sessionTtlHours:168});
 assert.throws(()=>readCompanyOsRuntimeConfig({SUPABASE_URL:auth.SUPABASE_URL}),InvalidCompanyOsRuntimeConfigError);
});
test("database connection uses restricted backend role and TLS without requiring Supabase Auth",()=>{
 assert.equal(readCompanyOsRuntimeConfig({DATABASE_URL:database})?.databaseUrl,database);
 assert.throws(()=>readCompanyOsRuntimeConfig({DATABASE_URL:"postgresql://postgres:pw@db.example.com:5432/postgres?sslmode=require"}),/company_os_backend/);
 assert.throws(()=>readCompanyOsRuntimeConfig({DATABASE_URL:"postgresql://company_os_backend:pw@db.example.com:5432/postgres"}),/TLS/);
});
test("owner account requires one complete server-side configuration",()=>{
 const config=readCompanyOsRuntimeConfig({...owner,DATABASE_URL:database});
 assert.equal(config?.ownerEmail,"founder@example.com");
 assert.equal(config?.ownerPasswordHash,hash);
 assert.equal(config?.ownerWorkspaceId,owner.OWNER_WORKSPACE_ID);
 assert.equal(config?.ownerPrincipalId,owner.OWNER_PRINCIPAL_ID);
 assert.equal(config?.sessionTtlHours,168);
 assert.throws(()=>readCompanyOsRuntimeConfig({OWNER_EMAIL:owner.OWNER_EMAIL}),/must be configured together/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...owner,OWNER_PASSWORD_HASH:"plaintext"}),/Argon2id/);
 assert.throws(()=>readCompanyOsRuntimeConfig({...owner,OWNER_WORKSPACE_ID:"not-a-uuid"}),/UUID/);
});
test("remote Supabase URLs must use HTTPS",()=>assert.throws(()=>readCompanyOsRuntimeConfig({...auth,SUPABASE_URL:"http://example.supabase.co"}),/HTTPS/));
test("Gemini configuration remains an explicit key and model pair",()=>{
 assert.throws(()=>readCompanyOsRuntimeConfig({GEMINI_API_KEY:"key"}),/GEMINI_API_KEY and GEMINI_MODEL/);
 assert.equal(readCompanyOsRuntimeConfig({GEMINI_API_KEY:"key",GEMINI_MODEL:"gemini-2.5-pro"})?.geminiModel,"gemini-2.5-pro");
});
test("session lifetime is bounded",()=>{
 assert.throws(()=>readCompanyOsRuntimeConfig({SESSION_TTL_HOURS:"0"}),/between 1 and 720/);
 assert.equal(readCompanyOsRuntimeConfig({GEMINI_API_KEY:"test",GEMINI_MODEL:"gemini-2.5-pro",SESSION_TTL_HOURS:"24"})?.sessionTtlHours,24);
});
