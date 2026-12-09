import test from "node:test";
import assert from "node:assert/strict";
import { readCompanyOsRuntimeConfig, InvalidCompanyOsRuntimeConfigError } from "../src/infrastructure/config/company-os-runtime-config.ts";

const database = "postgresql://company_os_backend:pw@db.example.com:5432/postgres?sslmode=verify-full";
const founder = {
  FOUNDER_WORKSPACE_ID: "e3219384-261a-4619-8e17-fb4ae7c7676b",
  FOUNDER_PRINCIPAL_ID: "8b1db0ed-44fe-4a45-ad1e-284a43e1305c",
};

test("no cloud variables preserves local-only mode", () => {
  assert.equal(readCompanyOsRuntimeConfig({}), null);
});

test("database connection uses the restricted backend role and requires TLS remotely", () => {
  assert.equal(readCompanyOsRuntimeConfig({ DATABASE_URL: database })?.databaseUrl, database);
  assert.throws(
    () => readCompanyOsRuntimeConfig({ DATABASE_URL: "postgresql://postgres:pw@db.example.com:5432/postgres?sslmode=require" }),
    /company_os_backend/,
  );
  assert.throws(
    () => readCompanyOsRuntimeConfig({ DATABASE_URL: "postgresql://company_os_backend:pw@db.example.com:5432/postgres" }),
    /TLS/,
  );
});

test("Founder workspace context is configured as a pair and is not a login credential", () => {
  const config = readCompanyOsRuntimeConfig({ ...founder, DATABASE_URL: database });
  assert.equal(config?.founderWorkspaceId, founder.FOUNDER_WORKSPACE_ID);
  assert.equal(config?.founderPrincipalId, founder.FOUNDER_PRINCIPAL_ID);
  assert.equal(config?.databaseUrl, database);
  assert.equal("ownerEmail" in (config ?? {}), false);
  assert.throws(
    () => readCompanyOsRuntimeConfig({ FOUNDER_WORKSPACE_ID: founder.FOUNDER_WORKSPACE_ID }),
    /must be configured together/,
  );
  assert.throws(
    () => readCompanyOsRuntimeConfig({ ...founder, FOUNDER_PRINCIPAL_ID: "not-a-uuid" }),
    /FOUNDER_PRINCIPAL_ID must be a UUID/,
  );
});

test("deferred Company OS login and browser Supabase Auth variables are rejected", () => {
  assert.throws(() => readCompanyOsRuntimeConfig({ OWNER_EMAIL: "founder@example.com" }), /app-login.*deferred/);
  assert.throws(() => readCompanyOsRuntimeConfig({ OWNER_PASSWORD_HASH: "$argon2id$..." }), /app-login.*deferred/);
  assert.throws(() => readCompanyOsRuntimeConfig({ SUPABASE_URL: "https://example.supabase.co" }), /Supabase browser-auth variables are deferred/);
});

test("Gemini configuration remains an explicit server-side key and model pair", () => {
  assert.throws(() => readCompanyOsRuntimeConfig({ GEMINI_API_KEY: "key" }), /GEMINI_API_KEY and GEMINI_MODEL/);
  assert.equal(
    readCompanyOsRuntimeConfig({ GEMINI_API_KEY: "key", GEMINI_MODEL: "gemini-2.5-pro" })?.geminiModel,
    "gemini-2.5-pro",
  );
});
