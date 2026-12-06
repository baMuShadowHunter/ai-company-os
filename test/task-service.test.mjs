import test from "node:test";
import assert from "node:assert/strict";
import { TaskService } from "../src/application/tasks/task-service.ts";
import { createDraftTask } from "../src/domain/task.ts";

const context = {
  principalId: "11000000-0000-4000-8000-000000000001",
  principalKind: "human",
  organizationId: "10000000-0000-4000-8000-000000000001",
};
const projectId = "81000000-0000-4000-8000-000000000001";
const taskId = "91000000-0000-4000-8000-000000000001";
const now = "2026-12-04T10:00:00.000Z";
const baseTask = () => createDraftTask({
  id: taskId, organizationId: context.organizationId, projectId,
  title: "Implement task service", description: "Persist tasks safely.",
  createdByPrincipalId: context.principalId,
  accountableOwnerPrincipalId: context.principalId,
  scope: { resourceType: "project", resourceId: projectId },
  acceptanceCriteria: [{ id: "ac-1", description: "Task is persisted." }],
  createdAt: now,
});

function setup({ allowed = true, initial = null, save = true, planTaskApprovalRequired = false } = {}) {
  const calls = { auth: [], creates: [], finds: [], updates: [], lists: [], approvalGates: [] };
  let stored = initial;
  const service = new TaskService({
    authorization: {
      async isAllowed(input) { calls.auth.push(input); return allowed; },
    },
    repository: {
      async create(task) { calls.creates.push(task); stored = task; return task; },
      async findById(orgId, id) {
        calls.finds.push({ orgId, id });
        return stored && stored.organizationId === orgId && stored.id === id ? stored : null;
      },
      async update(task, expectedVersion) {
        calls.updates.push({ task, expectedVersion });
        if (!save || !stored || stored.version !== expectedVersion) return null;
        stored = task;
        return task;
      },
      async list(orgId, page) {
        calls.lists.push({ orgId, page });
        return { items: stored ? [stored] : [], total: stored ? 1 : 0, limit: page.limit, offset: page.offset };
      },
      async requiresPlanTaskApproval(orgId, id) { calls.approvalGates.push({ orgId, id }); return planTaskApprovalRequired; },
    },
    ids: { next: () => taskId },
    clock: { now: () => now },
  });
  return { service, calls, read: () => stored };
}

test("create derives tenant and creator from authenticated context", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, {
    projectId, title: "  First task  ", description: "Context",
    accountableOwnerPrincipalId: context.principalId,
    acceptanceCriteria: [{ id: "ac-1", description: "Criterion" }],
  });
  assert.equal(result.ok, true);
  assert.equal(calls.creates.length, 1);
  assert.equal(calls.creates[0].organizationId, context.organizationId);
  assert.equal(calls.creates[0].createdByPrincipalId, context.principalId);
  assert.deepEqual(calls.auth[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "task.create",
  });
});

test("create rejects empty titles before authorization or persistence", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, {
    projectId, title: "   ", description: "Context",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_input");
  assert.equal(calls.auth.length, 0);
  assert.equal(calls.creates.length, 0);
});

test("create is denied before repository access", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.create(context, {
    projectId, title: "Task", description: "Context",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.creates.length, 0);
});

test("get authorizes exact task before lookup", async () => {
  const { service, calls } = setup({ initial: baseTask() });
  const result = await service.get(context, taskId);
  assert.equal(result.ok, true);
  assert.deepEqual(calls.auth[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "task.read",
    resourceId: taskId,
  });
  assert.deepEqual(calls.finds[0], { orgId: context.organizationId, id: taskId });
});

test("transition persists only a valid versioned domain result", async () => {
  const { service, calls, read } = setup({ initial: baseTask() });
  const result = await service.transition(context, taskId, { type: "mark_ready" }, 0);
  assert.equal(result.ok, true);
  assert.equal(read()?.state, "ready");
  assert.equal(read()?.version, 1);
  assert.equal(calls.updates.length, 1);
  assert.equal(calls.updates[0].expectedVersion, 0);
});

test("high-risk plan tasks cannot be marked ready without separate CEO approval", async () => {
  const { service, calls, read } = setup({ initial: baseTask(), planTaskApprovalRequired: true });
  const result = await service.transition(context, taskId, { type: "mark_ready" }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "approval_required");
  assert.equal(read()?.state, "draft");
  assert.equal(calls.updates.length, 0);
  assert.deepEqual(calls.approvalGates[0], { orgId: context.organizationId, id: taskId });
});

test("task contract cannot be revised while a readiness approval is pending", async () => {
  const initial={...baseTask(),readinessApprovalState:"requested"};
  const {service,calls,read}=setup({initial});
  const result=await service.transition(context,taskId,{type:"revise_draft",title:"Changed title",description:"Changed",accountableOwnerPrincipalId:context.principalId,scope:{resourceType:"project",resourceId:projectId},acceptanceCriteria:[{id:"ac-1",description:"Changed criterion"}]},0);
  assert.equal(result.ok,false);
  if(!result.ok)assert.equal(result.code,"approval_pending");
  assert.equal(read()?.title,"Implement task service");
  assert.equal(calls.updates.length,0);
});

test("transition uses action-specific authorization before reading task", async () => {
  const { service, calls } = setup({ allowed: false, initial: baseTask() });
  const result = await service.transition(context, taskId, {
    type: "assign", assigneePrincipalId: "22000000-0000-4000-8000-000000000001",
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.auth[0].permission, "task.assign");
  assert.equal(calls.finds.length, 0);
});

test("stale version is rejected and no write occurs", async () => {
  const { service, calls } = setup({ initial: baseTask() });
  const result = await service.transition(context, taskId, { type: "mark_ready" }, 4);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(calls.updates.length, 0);
});

test("database compare-and-swap miss is surfaced as version conflict", async () => {
  const { service, calls } = setup({ initial: baseTask(), save: false });
  const result = await service.transition(context, taskId, { type: "mark_ready" }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(calls.updates.length, 1);
});

test("review submission and review decision stay gated without evidence/policy services", async () => {
  const { service, calls } = setup({ initial: baseTask() });
  const result = await service.transition(context, taskId, {
    type: "submit_for_review", evidence: [{ criterionId: "ac-1", artifactId: "artifact-1" }],
  }, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "unsupported_transition");
  assert.equal(calls.finds.length, 0);
  assert.equal(calls.updates.length, 0);
});

test("start requires execution.admit rather than generic task update", async () => {
  const { service, calls } = setup({ allowed: false, initial: baseTask() });
  const result = await service.transition(context, taskId, {
    type: "start", executionRunId: "31000000-0000-4000-8000-000000000001",
  }, 0);
  assert.equal(result.ok, false);
  assert.equal(calls.auth[0].permission, "execution.admit");
});

test("list authorizes organization task read and supports project filtering", async () => {
  const { service, calls } = setup({ initial: baseTask() });
  const result = await service.list(context, { limit: 15, offset: 30, projectId });
  assert.equal(result.ok, true);
  assert.deepEqual(calls.auth[0], { actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "task.read" });
  assert.deepEqual(calls.lists[0], { orgId: context.organizationId, page: { limit: 15, offset: 30, projectId } });
});

test("list rejects invalid project filters and page sizes before repository access", async () => {
  const { service, calls } = setup();
  const badPage = await service.list(context, { limit: 0, offset: 0 });
  assert.equal(badPage.ok, false);
  const badProject = await service.list(context, { limit: 10, offset: 0, projectId: "not-a-uuid" });
  assert.equal(badProject.ok, false);
  assert.equal(calls.auth.length, 0);
  assert.equal(calls.lists.length, 0);
});
