import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PostgresWorkspaceImportExecutionRepository } from "../src/infrastructure/postgres/workspace-import-execution-repository.ts";

const sourceUrl = new URL("../src/infrastructure/postgres/workspace-import-execution-repository.ts", import.meta.url);
const planUrl = new URL("../src/domain/workspace-import-execution-plan.ts", import.meta.url);
const membershipLockUrl = new URL("../supabase/migrations/20261206000500_company_runtime_membership_read.sql", import.meta.url);
const principalLockUrl = new URL("../supabase/migrations/20261206000600_lock_active_tenant_principals.sql", import.meta.url);

test("workspace import execution is one ordered tenant transaction with approval, identity, grant, target and ledger locks", async () => {
  const source = await readFile(sourceUrl, "utf8");
  const ordered = [
    "withTenantTransaction(this.pool",
    "await this.lockMappedOwnerMemberships",
    "company_os_lock_workspace_import_executor",
    "company_os_lock_workspace_import_approval_grant",
    "await this.lockReusedProjects",
    "await this.lockReusedTasks",
    "await this.persistProjects",
    "await this.persistTasks",
    "await this.appendLedger",
    "transitionApproval(approval",
    "INSERT INTO public.approval_events",
  ].map((token) => source.indexOf(token));
  assert.ok(ordered.every((index) => index >= 0));
  assert.deepEqual(ordered, [...ordered].sort((a, b) => a - b));
  assert.match(source, /company_os_lock_active_tenant_principals/);
  const [membershipLock, principalLock] = await Promise.all([
    readFile(membershipLockUrl, "utf8"),
    readFile(principalLockUrl, "utf8"),
  ]);
  assert.match(membershipLock, /SECURITY DEFINER/);
  assert.match(membershipLock, /ORDER BY membership\.principal_id\s+FOR SHARE/);
  assert.match(principalLock, /company_os_lock_active_tenant_memberships/);
  assert.match(principalLock, /ORDER BY principal\.id FOR SHARE/);
  assert.match(source, /ORDER BY id FOR UPDATE/);
  assert.match(source, /INSERT INTO public\.task_acceptance_criteria/);
  assert.match(source, /INSERT INTO public\.workspace_import_ledger/);
  assert.match(source, /UPDATE public\.approval_requests/);
  assert.ok(source.includes('SELECT clock_timestamp() AS "databaseNow"'));
  assert.ok(source.includes("AND expires_at > clock_timestamp()"));
  assert.equal(source.includes("this.clock()"), false);
  assert.match(source, /CommitOutcomeUnknownError/);
  assert.match(source, /readOnly: true/);
});

test("invalid execution identity and approval versions fail before checking out a database connection", async () => {
  let connectCalled = false;
  const repository = new PostgresWorkspaceImportExecutionRepository({
    connect() {
      connectCalled = true;
      throw new Error("Database must not be touched for invalid input.");
    },
  });
  await assert.rejects(
    repository.execute({
      organizationId: "not-a-uuid",
      approvalRequestId: "51000000-0000-4000-8000-000000000001",
      expectedApprovalVersion: 2,
      executorPrincipalId: "44000000-0000-4000-8000-000000000004",
    }),
    TypeError,
  );
  await assert.rejects(
    repository.execute({
      organizationId: "10000000-0000-4000-8000-000000000001",
      approvalRequestId: "51000000-0000-4000-8000-000000000001",
      expectedApprovalVersion: -1,
      executorPrincipalId: "44000000-0000-4000-8000-000000000004",
    }),
    TypeError,
  );
  assert.equal(connectCalled, false);
});

test("task plans expose the same stable idempotency contract as project plans", async () => {
  const plan = await readFile(planUrl, "utf8");
  assert.match(plan, /export interface TaskImportPlan\s*\{[\s\S]*?readonly idempotencyKey: string;/);
});
