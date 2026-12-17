import test from "node:test";
import assert from "node:assert/strict";
import { readFounderWorkspaceRuntimeConfig } from "../src/infrastructure/config/founder-workspace-runtime-config.ts";

const validDatabaseUrl = "postgresql://company_os_backend:secret@db.example.test:5432/postgres?sslmode=require";

test("Founder runtime config accepts only the restricted backend database URL", () => {
  assert.deepEqual(readFounderWorkspaceRuntimeConfig({ DATABASE_URL: validDatabaseUrl }), {
    databaseUrl: validDatabaseUrl,
  });
});

test("Founder runtime config returns null when the database connection is absent", () => {
  assert.equal(readFounderWorkspaceRuntimeConfig({}), null);
});

test("Founder runtime config rejects old workspace/principal ID aliases", () => {
  assert.throws(
    () => readFounderWorkspaceRuntimeConfig({
      DATABASE_URL: validDatabaseUrl,
      FOUNDER_WORKSPACE_ID: "10000000-0000-4000-8000-000000000001",
      FOUNDER_PRINCIPAL_ID: "11000000-0000-4000-8000-000000000001",
    }),
    /legacy Founder ID aliases are not part of the current runtime/,
  );
});

test("Founder runtime config rejects postgres and service-role connection strings", () => {
  for (const username of ["postgres", "service_role", "anon"]) {
    const url = new URL(validDatabaseUrl);
    url.username = username;
    assert.throws(() => readFounderWorkspaceRuntimeConfig({ DATABASE_URL: url.toString() }), /restricted company_os_backend role/);
  }
});

test("Founder runtime config requires TLS for remote PostgreSQL connections", () => {
  const url = new URL(validDatabaseUrl);
  url.searchParams.delete("sslmode");
  assert.throws(() => readFounderWorkspaceRuntimeConfig({ DATABASE_URL: url.toString() }), /require TLS/);
});

test("Founder runtime config rejects old app-login and Supabase browser-auth variables", () => {
  for (const variable of ["OWNER_EMAIL", "OWNER_PASSWORD_HASH", "SESSION_TTL_HOURS", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"]) {
    assert.throws(() => readFounderWorkspaceRuntimeConfig({
      DATABASE_URL: validDatabaseUrl,
      [variable]: "not-allowed",
    }), /not part of the current runtime/);
  }
});
