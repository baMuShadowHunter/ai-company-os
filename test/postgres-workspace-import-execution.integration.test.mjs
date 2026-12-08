import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { PostgresWorkspaceImportExecutionRepository, WorkspaceImportExecutionNotAuthorizedError } from "../src/infrastructure/postgres/workspace-import-execution-repository.ts";
import { ApprovalService } from "../src/application/approvals/approval-service.ts";
import { PostgresApprovalRepository } from "../src/infrastructure/postgres/postgres-approval-repository.ts";
import { PostgresProjectRepository } from "../src/infrastructure/postgres/project-repository.ts";
import { PostgresTaskRepository } from "../src/infrastructure/postgres/task-repository.ts";
import { createProject } from "../src/domain/project.ts";
import { createDraftTask } from "../src/domain/task.ts";
import { createImportApprovalBinding } from "../src/domain/import-approval-binding.ts";
import { resolveImportPrincipalMappings } from "../src/domain/import-principal-mapping.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";
import { withTenantTransaction } from "../src/infrastructure/postgres/tenant-transaction.ts";

const enabled = Boolean(process.env.DATABASE_URL);
const organizationId = "10000000-0000-4000-8000-000000000001";
const actorId = "11000000-0000-4000-8000-000000000001";
const requesterId = "12000000-0000-4000-8000-000000000001";
const executorId = "44000000-0000-4000-8000-000000000004";

function createFixture({ suffix, approvalRequestId, now }) {
  const workspaceId = `workspace-${suffix}`;
  const projectId = `local-project-${suffix}`;
  const taskId = `local-task-${suffix}`;
  const personId = `local-person-${suffix}`;
  const sourceRecords = {
    projects: [{ id: projectId, key: `project-${suffix}`, name: `Project ${suffix}`, status: "active", owner: personId }],
    tasks: [{
      id: taskId, projectId, title: `Task ${suffix}`, description: "Create the page safely",
      accountableManagerProfileId: personId,
      acceptanceCriteria: [{ id: `criterion-${suffix}`, description: "The page renders successfully" }],
    }],
    people: [{ id: personId, name: `Owner ${suffix}` }],
  };
  const mappings = [{ localPersonId: personId, principalId: actorId }];
  const resolution = resolveImportPrincipalMappings({
    people: sourceRecords.people, projects: sourceRecords.projects, tasks: sourceRecords.tasks,
    directory: [{ id: actorId, status: "active" }], mappings,
  });
  const preview = {
    workspaceId, generatedAt: new Date(now - 60_000).toISOString(),
    sourceCounts: { projects: 1, tasks: 1, people: 1, decisions: 0, plans: 0 },
    cloudCounts: { projects: 0, tasks: 0 }, cloudVersions: { projects: [], tasks: [] },
    projects: [{ localProjectId: projectId, status: "candidate_create", cloudStatusMapping: "direct" }],
    tasks: [{ localTaskId: taskId, status: "manual_identity_review" }],
    writesEnabled: false,
  };
  const decisions = [
    { sourceRecordKind: "project", sourceRecordId: projectId, sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.projects[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
    { sourceRecordKind: "task", sourceRecordId: taskId, sourceFingerprint: fingerprintSourceRecord("mapping-v1", sourceRecords.tasks[0]), action: "create", targetRecordId: null, expectedTargetVersion: null, statusDecision: null },
  ];
  const binding = createImportApprovalBinding({
    organizationId, sourceWorkspaceId: workspaceId, mappingContractVersion: "mapping-v1",
    preview, decisions, sourceRecords, reviewedPrincipalMappings: mappings,
    principalMappingResolution: resolution,
  });
  return {
    approvalRequestId,
    binding,
    sourceRecords,
    decidedAt: new Date(now - 30_000).toISOString(),
    expiresAt: new Date(now + 3_600_000).toISOString(),
    createdAt: new Date(now - 60_000).toISOString(),
  };
}

async function insertApprovedFixture(pool, fixture) {
  const { binding } = fixture;
  const times = [fixture.createdAt, fixture.decidedAt];
  const approvalService = new ApprovalService({
    authorization: { async isAllowed() { return true; } },
    repository: new PostgresApprovalRepository(pool),
    ids: { next: () => fixture.approvalRequestId },
    clock: { now: () => times.shift() ?? fixture.decidedAt },
  });
  const requesterContext = { principalId: requesterId, principalKind: "agent", organizationId };
  const approverContext = { principalId: actorId, principalKind: "human", organizationId };
  const snapshot = {
    actionType: binding.actionType,
    target: binding.target,
    payloadHash: binding.payloadHash,
    previewHash: binding.previewHash,
    payloadSnapshot: binding.immutableSnapshot,
  };
  const requested = await approvalService.createRequest(requesterContext, {
    type: "request",
    actionType: binding.actionType,
    target: binding.target,
    payloadHash: binding.payloadHash,
    policyVersion: "policy-v1",
    expiresAt: fixture.expiresAt,
  }, snapshot);
  if (!requested.ok) throw new Error(`Could not create the integration approval request: ${requested.code}`);
  const approved = await approvalService.transition(approverContext, fixture.approvalRequestId, 1, {
    type: "decide",
    outcome: "approved",
    reason: "CEO reviewed the exact immutable source records",
    findings: ["Project and task source records were reviewed."],
  });
  if (!approved?.ok) throw new Error(`Could not approve the integration fixture: ${approved?.code ?? "not_found"}`);
  await pool.query(
    `INSERT INTO public.resource_grants (
      id, organization_id, principal_id, permission_key, resource_type, resource_id,
      status, valid_from, granted_by_kind
    ) VALUES ($1,$2,$3,'approval.consume','approval_request',$4,'active',now() - interval '1 minute','system')`,
    [randomUUID(), organizationId, executorId, fixture.approvalRequestId],
  );
}

test("real PostgreSQL: atomic create, dependent task/criteria, concurrent replay, rollback and membership revocation", { skip: !enabled }, async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
  const now = Date.now();
  const clock = () => new Date(now + 5_000).toISOString();
  const repository = new PostgresWorkspaceImportExecutionRepository(pool);
  const fixtures = [
    createFixture({ suffix: "atomic", approvalRequestId: "a1000000-0000-4000-8000-000000000001", now }),
    createFixture({ suffix: "rollback", approvalRequestId: "a2000000-0000-4000-8000-000000000002", now }),
    createFixture({ suffix: "membership", approvalRequestId: "a3000000-0000-4000-8000-000000000003", now }),
    createFixture({ suffix: "principal-status", approvalRequestId: "a4000000-0000-4000-8000-000000000004", now }),
    (() => { const fixture = createFixture({ suffix: "expired", approvalRequestId: "a5000000-0000-4000-8000-000000000005", now }); fixture.expiresAt = new Date(now - 1_000).toISOString(); return fixture; })(),
  ];
  try {
    await pool.query(
      "INSERT INTO public.service_principals(principal_id,service_key) VALUES ($1,'workspace-import-executor') ON CONFLICT (principal_id) DO NOTHING",
      [executorId],
    );
    for (const fixture of fixtures) await insertApprovedFixture(pool, fixture);

    const command = (fixture) => ({
      organizationId, approvalRequestId: fixture.approvalRequestId,
      expectedApprovalVersion: 2, executorPrincipalId: executorId,
    });

    // The approval decision fixture uses a controlled service clock. Execution
    // must independently reject it once PostgreSQL reports that it has expired.
    await assert.rejects(
      repository.execute(command(fixtures[4])),
      /approved decision, payload digest, policy version or expiry is invalid/i,
    );
    const expiredLedger = await pool.query(
      "SELECT id FROM public.workspace_import_ledger WHERE organization_id=$1 AND approval_request_id=$2",
      [organizationId, fixtures[4].approvalRequestId],
    );
    const expiredApproval = await pool.query(
      "SELECT state,version FROM public.approval_requests WHERE organization_id=$1 AND id=$2",
      [organizationId, fixtures[4].approvalRequestId],
    );
    const expiredProjects = await pool.query(
      "SELECT id FROM public.projects WHERE organization_id=$1 AND key='project-expired'",
      [organizationId],
    );
    const expiredTasks = await pool.query(
      "SELECT id FROM public.tasks WHERE organization_id=$1 AND title='Task expired'",
      [organizationId],
    );
    assert.equal(expiredLedger.rowCount, 0);
    assert.equal(expiredApproval.rows[0].state, "approved");
    assert.equal(expiredApproval.rows[0].version, 2);
    assert.equal(expiredProjects.rowCount, 0);
    assert.equal(expiredTasks.rowCount, 0);

    const visibleMemberships = await withTenantTransaction(pool, organizationId, (client) =>
      client.query("SELECT organization_id,principal_id FROM public.principal_memberships ORDER BY principal_id"),
    );
    assert.ok(visibleMemberships.rows.length >= 2);
    assert.ok(visibleMemberships.rows.every((row) => row.organization_id === organizationId));
    await assert.rejects(
      withTenantTransaction(pool, organizationId, (client) =>
        client.query(
          "UPDATE public.principal_memberships SET status='revoked' WHERE organization_id=$1 AND principal_id=$2",
          [organizationId, actorId],
        ),
      ),
      /permission denied for table principal_memberships/,
    );

    const lockedMemberships = await withTenantTransaction(pool, organizationId, (client) =>
      client.query(
        "SELECT public.company_os_lock_active_tenant_memberships($1::uuid,$2::uuid[]) AS principal_ids",
        [organizationId, [actorId, executorId].sort()],
      ),
    );
    assert.deepEqual(lockedMemberships.rows[0].principal_ids, [actorId, executorId].sort());

    const command = (fixture) => ({
      organizationId, approvalRequestId: fixture.approvalRequestId,
      expectedApprovalVersion: 2, executorPrincipalId: executorId,
    });
    const [first, second] = await Promise.all([
      repository.execute(command(fixtures[0])),
      repository.execute(command(fixtures[0])),
    ]);
    assert.deepEqual([first.status, second.status].sort(), ["executed", "replayed"]);
    const replay = await repository.execute(command(fixtures[0]));
    assert.equal(replay.status, "replayed");

    const projects = await pool.query(
      "SELECT id,key,owner_principal_id,created_by_principal_id,status,version FROM public.projects WHERE organization_id=$1",
      [organizationId],
    );
    const tasks = await pool.query(
      "SELECT id,project_id,title,state,accountable_owner_principal_id,created_by_principal_id,version FROM public.tasks WHERE organization_id=$1",
      [organizationId],
    );
    const criteria = await pool.query(
      "SELECT criterion_id,position,description FROM public.task_acceptance_criteria WHERE organization_id=$1",
      [organizationId],
    );
    const ledger = await pool.query(
      "SELECT approval_request_id,source_record_kind,outcome FROM public.workspace_import_ledger WHERE organization_id=$1 AND approval_request_id=$2",
      [organizationId, fixtures[0].approvalRequestId],
    );
    const approval = await pool.query(
      "SELECT state,version,consumed_by_principal_id,consumed_at,expires_at,consumed_at < expires_at AS consumed_before_expiry FROM public.approval_requests WHERE organization_id=$1 AND id=$2",
      [organizationId, fixtures[0].approvalRequestId],
    );
    const events = await pool.query(
      "SELECT from_state,to_state,actor_principal_id,actor_kind FROM public.approval_events WHERE organization_id=$1 AND approval_request_id=$2 AND to_state='consumed'",
      [organizationId, fixtures[0].approvalRequestId],
    );
    assert.equal(projects.rowCount, 1);
    assert.equal(projects.rows[0].owner_principal_id, actorId);
    assert.equal(projects.rows[0].created_by_principal_id, executorId);
    assert.equal(tasks.rowCount, 1);
    assert.equal(tasks.rows[0].project_id, projects.rows[0].id);
    assert.equal(tasks.rows[0].state, "draft");
    assert.equal(tasks.rows[0].accountable_owner_principal_id, actorId);
    assert.equal(tasks.rows[0].created_by_principal_id, executorId);
    assert.equal(criteria.rowCount, 1);
    assert.equal(criteria.rows[0].position, 0);
    assert.equal(ledger.rowCount, 2);
    assert.equal(approval.rows[0].state, "consumed");
    assert.equal(approval.rows[0].version, 3);
    assert.equal(approval.rows[0].consumed_by_principal_id, executorId);
    assert.equal(approval.rows[0].consumed_before_expiry, true);
    assert.equal(events.rowCount, 1);
    assert.equal(events.rows[0].from_state, "approved");
    assert.equal(events.rows[0].to_state, "consumed");
    assert.equal(events.rows[0].actor_principal_id, executorId);
    assert.equal(events.rows[0].actor_kind, "service");

    await pool.query(`
      CREATE OR REPLACE FUNCTION public.fail_task_import_ledger_for_test() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.source_record_kind = 'task' THEN
          RAISE EXCEPTION 'injected workspace import ledger failure';
        END IF;
        RETURN NEW;
      END;
      $$;
    `);
    await pool.query(`
      CREATE TRIGGER fail_task_import_ledger_for_test
      BEFORE INSERT ON public.workspace_import_ledger
      FOR EACH ROW EXECUTE FUNCTION public.fail_task_import_ledger_for_test()
    `);
    try {
      await assert.rejects(repository.execute(command(fixtures[1])), /injected workspace import ledger failure/);
    } finally {
      await pool.query("DROP TRIGGER IF EXISTS fail_task_import_ledger_for_test ON public.workspace_import_ledger");
      await pool.query("DROP FUNCTION IF EXISTS public.fail_task_import_ledger_for_test()");
    }
    const rollbackLedger = await pool.query(
      "SELECT id FROM public.workspace_import_ledger WHERE organization_id=$1 AND approval_request_id=$2",
      [organizationId, fixtures[1].approvalRequestId],
    );
    const rollbackApproval = await pool.query(
      "SELECT state,version FROM public.approval_requests WHERE organization_id=$1 AND id=$2",
      [organizationId, fixtures[1].approvalRequestId],
    );
    const projectCount = await pool.query("SELECT count(*)::int AS count FROM public.projects WHERE organization_id=$1", [organizationId]);
    const taskCount = await pool.query("SELECT count(*)::int AS count FROM public.tasks WHERE organization_id=$1", [organizationId]);
    assert.equal(rollbackLedger.rowCount, 0);
    assert.equal(rollbackApproval.rows[0].state, "approved");
    assert.equal(rollbackApproval.rows[0].version, 2);
    assert.equal(projectCount.rows[0].count, 1);
    assert.equal(taskCount.rows[0].count, 1);

    await pool.query(
      "UPDATE public.principal_memberships SET status='revoked' WHERE organization_id=$1 AND principal_id=$2",
      [organizationId, actorId],
    );
    try {
      await assert.rejects(repository.execute(command(fixtures[2])), WorkspaceImportExecutionNotAuthorizedError);
    } finally {
      await pool.query(
        "UPDATE public.principal_memberships SET status='active' WHERE organization_id=$1 AND principal_id=$2",
        [organizationId, actorId],
      );
    }
    await pool.query("UPDATE public.principals SET status='suspended' WHERE id=$1", [actorId]);
    try {
      await assert.rejects(repository.execute(command(fixtures[3])), WorkspaceImportExecutionNotAuthorizedError);
    } finally {
      await pool.query("UPDATE public.principals SET status='active' WHERE id=$1", [actorId]);
    }
    const principalStatusLedger = await pool.query(
      "SELECT id FROM public.workspace_import_ledger WHERE organization_id=$1 AND approval_request_id=$2",
      [organizationId, fixtures[3].approvalRequestId],
    );
    const principalStatusApproval = await pool.query(
      "SELECT state FROM public.approval_requests WHERE organization_id=$1 AND id=$2",
      [organizationId, fixtures[3].approvalRequestId],
    );
    assert.equal(principalStatusLedger.rowCount, 0);
    assert.equal(principalStatusApproval.rows[0].state, "approved");

    const membershipLedger = await pool.query(
      "SELECT id FROM public.workspace_import_ledger WHERE organization_id=$1 AND approval_request_id=$2",
      [organizationId, fixtures[2].approvalRequestId],
    );
    const membershipApproval = await pool.query(
      "SELECT state FROM public.approval_requests WHERE organization_id=$1 AND id=$2",
      [organizationId, fixtures[2].approvalRequestId],
    );
    assert.equal(membershipLedger.rowCount, 0);
    assert.equal(membershipApproval.rows[0].state, "approved");

    // Existing project/task adapters also exercise the same tenant-scoped principal lock.
    const projectRepository = new PostgresProjectRepository(pool);
    const taskRepository = new PostgresTaskRepository(pool);
    const project = createProject({
      id: randomUUID(), organizationId, key: "membership-lock-" + randomUUID().slice(0, 8),
      name: "Membership lock helper proof", ownerPrincipalId: actorId,
      createdByPrincipalId: executorId, createdAt: clock(),
    });
    const savedProject = await projectRepository.create(project);
    const task = createDraftTask({
      id: randomUUID(), organizationId, projectId: savedProject.id,
      title: "Membership lock helper task", description: "Verifies safe row locking.",
      createdByPrincipalId: executorId, accountableOwnerPrincipalId: actorId,
      acceptanceCriteria: [], createdAt: clock(),
    });
    const savedTask = await taskRepository.create(task);
    assert.equal(savedProject.ownerPrincipalId, actorId);
    assert.equal(savedTask.accountableOwnerPrincipalId, actorId);
  } finally {
    await pool.end();
  }
});
