import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL("../db/legacy-migrations/20261205000100_company_work_management_foundation.sql", import.meta.url);

test("legacy tenant-scoped work-management migration matches the project and task repository contracts", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  for (const fragment of [
    "CREATE TYPE public.project_status AS ENUM ('active', 'archived')",
    "CREATE TYPE public.task_state AS ENUM",
    "CREATE TABLE public.projects",
    "CREATE TABLE public.tasks",
    "CREATE TABLE public.task_acceptance_criteria",
    "active_execution_run_id uuid",
    "blockers jsonb",
    "evidence jsonb",
    "review jsonb",
    "scope_resource_type text",
    "UNIQUE (organization_id, key)",
    "UNIQUE (organization_id, task_id, position)",
  ]) assert.ok(sql.includes(fragment), `missing legacy schema contract: ${fragment}`);
  assert.match(sql, /FOREIGN KEY \(organization_id, project_id\)[\s\S]*REFERENCES public\.projects\(organization_id, id\)/);
  assert.match(sql, /FOREIGN KEY \(organization_id, created_by_principal_id\)[\s\S]*REFERENCES public\.principal_memberships\(organization_id, principal_id\)/);
});

test("production work-management tables enforce tenant RLS and deny API-facing client roles", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /ALTER TABLE public\.%I ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /ALTER TABLE public\.%I FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /current_setting\(''app\.organization_id'', true\)/);
  assert.match(sql, /FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(sql, /TO company_os_runtime/);
  assert.doesNotMatch(sql, /INSERT INTO public\.(projects|tasks|task_acceptance_criteria)/i);
});

test("production migration establishes the composite membership key required by tenant foreign keys", async () => {
  const sql = await readFile(migrationUrl, "utf8");
  assert.match(sql, /ADD CONSTRAINT principal_memberships_org_principal_unique\s+UNIQUE \(organization_id, principal_id\)/);
});
