import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { createDraftTask, transitionTask } from "../../src/domain/task.ts";
import {
  PostgresTaskRepository,
} from "../../src/infrastructure/postgres/task-repository.ts";
import {
  TaskPrincipalNotActiveMemberError,
  TaskProjectNotFoundError,
} from "../../src/application/tasks/task-service.ts";
import { withTenantTransaction } from "../../src/infrastructure/postgres/tenant-transaction.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for task repository integration tests.");
const pool = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 5000 });
const repository = new PostgresTaskRepository(pool);
const organizationOne = "10000000-0000-4000-8000-000000000001";
const organizationTwo = "20000000-0000-4000-8000-000000000002";
const projectOne = "81000000-0000-4000-8000-000000000001";
const principalOne = "11000000-0000-4000-8000-000000000001";
const principalTwo = "22000000-0000-4000-8000-000000000002";
const createdIds = [];
const timestamp = "2026-12-04T10:00:00.000Z";

after(async () => {
  if (createdIds.length) {
    await withTenantTransaction(pool, organizationOne, async (client) => {
      await client.query(
        "DELETE FROM public.tasks WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])",
        [organizationOne, createdIds],
      );
    });
  }
  await pool.end();
});

function draft(overrides = {}) {
  return createDraftTask({
    id: randomUUID(),
    organizationId: organizationOne,
    projectId: projectOne,
    title: "PostgreSQL task repository integration",
    description: "Verify aggregate persistence and concurrency.",
    createdByPrincipalId: principalOne,
    accountableOwnerPrincipalId: principalOne,
    scope: { resourceType: "project", resourceId: projectOne },
    acceptanceCriteria: [
      { id: "ac-1", description: "Task aggregate round-trips." },
      { id: "ac-2", description: "Criteria retain order." },
    ],
    createdAt: timestamp,
    ...overrides,
  });
}

async function createTracked(task) {
  const saved = await repository.create(task);
  createdIds.push(saved.id);
  return saved;
}

test("creates and reads a tenant-owned task with ordered acceptance criteria", async () => {
  const input = draft();
  const created = await createTracked(input);
  assert.equal(created.id, input.id);
  assert.equal(created.projectId, projectOne);
  assert.equal(created.state, "draft");
  assert.equal(created.version, 0);
  assert.deepEqual(created.acceptanceCriteria, input.acceptanceCriteria);
  assert.deepEqual(await repository.findById(organizationOne, input.id), created);\n  const page = await repository.list(organizationOne, { limit: 10, offset: 0, projectId: projectOne });\n  assert.equal(page.total >= 1, true);\n  assert.equal(page.items.some((item) => item.id === input.id && item.acceptanceCriteria.length === 2), true);
});

test("a task is not visible through another organization's tenant context", async () => {
  const task = await createTracked(draft());
  assert.equal(await repository.findById(organizationTwo, task.id), null);\n  const foreignPage = await repository.list(organizationTwo, { limit: 100, offset: 0 });\n  assert.equal(foreignPage.items.some((item) => item.id === task.id), false);
});

test("task update uses compare-and-swap and rejects a stale writer", async () => {
  const task = await createTracked(draft());
  const transition = transitionTask(task, { type: "mark_ready" }, {
    actorPrincipalId: principalOne,
    expectedVersion: 0,
    occurredAt: timestamp,
  });
  assert.equal(transition.ok, true);
  if (!transition.ok) return;
  const saved = await repository.update(transition.task, 0);
  assert.equal(saved?.state, "ready");
  assert.equal(saved?.version, 1);
  assert.equal(await repository.update(transition.task, 0), null);
  assert.equal((await repository.findById(organizationOne, task.id))?.version, 1);
});

test("invalid acceptance-criteria replacement rolls back the task-row update", async () => {
  const task = await createTracked(draft());
  const transition = transitionTask(task, {
    type: "revise_draft",
    title: "Must roll back",
    description: task.description,
    accountableOwnerPrincipalId: principalOne,
    scope: task.scope,
    acceptanceCriteria: [{ id: "x".repeat(121), description: "Too long for the database constraint." }],
  }, {
    actorPrincipalId: principalOne,
    expectedVersion: 0,
    occurredAt: timestamp,
  });
  assert.equal(transition.ok, true);
  if (!transition.ok) return;
  await assert.rejects(repository.update(transition.task, 0));
  const afterFailure = await repository.findById(organizationOne, task.id);
  assert.equal(afterFailure?.version, 0);
  assert.equal(afterFailure?.title, task.title);
  assert.deepEqual(afterFailure?.acceptanceCriteria, task.acceptanceCriteria);
});

test("rejects an owner without active membership in the task organization", async () => {
  const task = draft({ accountableOwnerPrincipalId: principalTwo });
  await assert.rejects(repository.create(task), TaskPrincipalNotActiveMemberError);
});

test("rejects a project that is not active in the selected organization", async () => {
  const task = draft({ projectId: "82000000-0000-4000-8000-000000000002" });
  await assert.rejects(repository.create(task), TaskProjectNotFoundError);
});
