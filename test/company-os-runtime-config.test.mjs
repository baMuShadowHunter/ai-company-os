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
