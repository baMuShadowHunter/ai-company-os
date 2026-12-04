import test from "node:test";
import assert from "node:assert/strict";
import { ProjectService } from "../src/application/projects/project-service.ts";

const context = {
  principalId: "11000000-0000-4000-8000-000000000001",
  principalKind: "human",
  organizationId: "10000000-0000-4000-8000-000000000001",
};
const project = {
  id: "81000000-0000-4000-8000-000000000099",
  organizationId: context.organizationId,
  key: "ai-company-os",
  name: "AI Company OS",
  ownerPrincipalId: context.principalId,
  createdByPrincipalId: context.principalId,
  status: "active",
  version: 0,
  createdAt: "2026-12-03T10:00:00.000Z",
  updatedAt: "2026-12-03T10:00:00.000Z",
};

function setup({ allowed = true, existing = project } = {}) {
  const calls = { authorization: [], creates: [], lookups: [], lists: [] };
  const service = new ProjectService({
    authorization: {
      async isAllowed(input) {
        calls.authorization.push(input);
        return allowed;
      },
    },
    repository: {
      async create(value) {
        calls.creates.push(value);
        return value;
      },
      async findById(organizationId, projectId) {
        calls.lookups.push({ organizationId, projectId });
        return existing;
      },
      async list(organizationId, page) {
        calls.lists.push({ organizationId, page });
        return { items: [project], total: 1, limit: page.limit, offset: page.offset };
      },
    },
    ids: { next: () => project.id },
    clock: { now: () => project.createdAt },
  });
  return { service, calls };
}

test("create derives organization and creator from verified context", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, {
    key: "ai-company-os",
    name: " AI Company OS ",
    ownerPrincipalId: context.principalId,
  });
  assert.equal(result.ok, true);
  assert.equal(calls.creates.length, 1);
  assert.equal(calls.creates[0].organizationId, context.organizationId);
  assert.equal(calls.creates[0].createdByPrincipalId, context.principalId);
  assert.equal(calls.creates[0].name, "AI Company OS");
  assert.deepEqual(calls.authorization[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "project.create",
  });
});

test("create denies before repository access when policy denies", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.create(context, {
    key: "ai-company-os",
    name: "AI Company OS",
    ownerPrincipalId: context.principalId,
  });
  assert.deepEqual(result, {
    ok: false,
    code: "forbidden",
    message: "The principal cannot create projects in this organization.",
  });
  assert.equal(calls.creates.length, 0);
});

test("invalid project data is returned as a validation result", async () => {
  const { service, calls } = setup();
  const result = await service.create(context, {
    key: "INVALID KEY",
    name: "AI Company OS",
    ownerPrincipalId: context.principalId,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_input");
  assert.equal(calls.creates.length, 0);
});

test("get authorizes the exact resource before repository lookup", async () => {
  const { service, calls } = setup();
  const result = await service.get(context, project.id);
  assert.equal(result.ok, true);
  assert.deepEqual(calls.authorization[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "project.read",
    resourceId: project.id,
  });
  assert.deepEqual(calls.lookups[0], {
    organizationId: context.organizationId,
    projectId: project.id,
  });
});

test("get returns not found when resource is absent in the selected tenant", async () => {
  const { service } = setup({ existing: null });
  const result = await service.get(context, project.id);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "not_found");
});

test("get denies before repository lookup when policy denies", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.get(context, project.id);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.lookups.length, 0);
});

test("list checks organization read permission and delegates bounded page", async () => {
  const { service, calls } = setup();
  const result = await service.list(context, { limit: 25, offset: 50 });
  assert.equal(result.ok, true);
  assert.deepEqual(calls.authorization[0], { actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "project.read" });
  assert.deepEqual(calls.lists[0], { organizationId: context.organizationId, page: { limit: 25, offset: 50 } });
});

test("list rejects invalid page bounds before authorization", async () => {
  const { service, calls } = setup();
  const result = await service.list(context, { limit: 101, offset: 0 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_input");
  assert.equal(calls.authorization.length, 0);
  assert.equal(calls.lists.length, 0);
});

test("list is denied before repository access", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.list(context, { limit: 10, offset: 0 });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.lists.length, 0);
});
