import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../supabase/migrations/20261208000100_personal_planner_cloud_sync.sql", import.meta.url);

test("Planner cloud migration creates one private, versioned document per principal", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  for (const fragment of [
    "CREATE TABLE public.personal_planner_documents",
    "items jsonb NOT NULL DEFAULT '[]'::jsonb",
    "version integer NOT NULL DEFAULT 1 CHECK (version > 0)",
    "PRIMARY KEY (organization_id, principal_id)",
    "jsonb_array_length(items) <= 2000",
    "personal_planner_owner_membership_fk",
    "personal_planner.read",
    "personal_planner.write",
    "WHERE r.role_key = 'founder-ceo'",
  ]) assert.ok(sql.includes(fragment), "missing Planner cloud contract: " + fragment);
  assert.match(sql, /REFERENCES public\.principal_memberships\(organization_id, principal_id\)/);
});

test("Planner cloud migration forces owner-scoped RLS and denies direct API access", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /current_setting\('app\.organization_id', true\)/);
  assert.match(sql, /current_setting\('app\.principal_id', true\)/);
  assert.match(sql, /FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(sql, /TO company_os_runtime/);
});

test("Planner cloud migration is additive and does not upload, overwrite or seed user entries", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.doesNotMatch(sql, /INSERT INTO public\.personal_planner_documents/i);
  assert.doesNotMatch(sql, /UPDATE public\.personal_planner_documents/i);
  assert.doesNotMatch(sql, /DELETE FROM public\.personal_planner_documents/i);
});
