import test from "node:test";
import assert from "node:assert/strict";
import { buildApiApp } from "../src/interfaces/http/app.ts";

const principalId = "11000000-0000-4000-8000-000000000001";
const organizationId = "10000000-0000-4000-8000-000000000001";
const projectId = "81000000-0000-4000-8000-000000000001";
const taskId = "91000000-0000-4000-8000-000000000001";
const context = { principalId, principalKind: "human", organizationId };

function identity() {
  return {
    authentication: {
      async verifyCredential(credential) {
        if (credential.value !== "valid-token") throw new Error("invalid credential");
        return { principalId, kind: "human", status: "active" };
      },
    },
    memberships: {
      async findForPrincipalInOrganization(id, orgId) {
        return id === principalId && orgId === organizationId
          ? [{ principalId: id, organizationId: orgId, status: "active" }]
          : [];
      },
    },
  };
}
const authHeaders = {
  authorization: "Bearer valid-token",
  "x-organization-id": organizationId,
};

test("project creation requires verified identity and derives tenant from context", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    projects: {
      async create(ctx, command) { calls.push({ ctx, command }); return { ok: true, project: { id: projectId, ...command, organizationId } }; },
      async get() { throw new Error("not expected"); },
    },
  });
  try {
    const unauthenticated = await app.inject({
      method: "POST", url: "/api/v1/projects", headers: { "x-organization-id": organizationId },
      payload: { key: "ai-company-os", name: "AI Company OS", ownerPrincipalId: principalId },
    });
    assert.equal(unauthenticated.statusCode, 401);
    assert.equal(calls.length, 0);

    const response = await app.inject({
      method: "POST", url: "/api/v1/projects", headers: authHeaders,
      payload: { key: "ai-company-os", name: "AI Company OS", ownerPrincipalId: principalId },
    });
    assert.equal(response.statusCode, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].ctx.organizationId, organizationId);
    assert.equal(calls[0].ctx.principalId, principalId);
    assert.equal(calls[0].command.key, "ai-company-os");
  } finally {
    await app.close();
  }
});

test("project API ignores caller-supplied organization identity and uses verified tenant context", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    projects: {
      async create(ctx, command) { calls.push({ ctx, command }); return { ok: true, project: { id: projectId, ...command, organizationId: ctx.organizationId } }; },
      async get() { throw new Error("unused"); },
    },
  });
  try {
    const response = await app.inject({
      method: "POST", url: "/api/v1/projects", headers: authHeaders,
      payload: { key: "bad-tenant", name: "Bad tenant", ownerPrincipalId: principalId, organizationId: "20000000-0000-4000-8000-000000000002" },
    });
    assert.equal(response.statusCode, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].ctx.organizationId, organizationId);
    assert.equal(Object.hasOwn(calls[0].command, "organizationId"), false);
  } finally {
    await app.close();
  }
});

test("task creation is tenant-bound and returns the service result", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    tasks: {
      async create(ctx, command) { calls.push({ ctx, command }); return { ok: true, task: { id: taskId, organizationId, ...command, state: "draft", version: 0 } }; },
      async get() { throw new Error("unused"); },
      async transition() { throw new Error("unused"); },
    },
  });
  try {
    const response = await app.inject({
      method: "POST", url: "/api/v1/tasks", headers: authHeaders,
      payload: { projectId, title: "Build the CEO workspace", description: "Persist tasks safely." },
    });
    assert.equal(response.statusCode, 201);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].ctx.organizationId, organizationId);
    assert.equal(calls[0].ctx.principalId, principalId);
    assert.equal(calls[0].command.projectId, projectId);
  } finally {
    await app.close();
  }
});

test("task transition forwards expected version and authenticated context", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    tasks: {
      async create() { throw new Error("unused"); },
      async get() { throw new Error("unused"); },
      async transition(ctx, id, command, expectedVersion) {
        calls.push({ ctx, id, command, expectedVersion });
        return { ok: false, code: "unsupported_transition", message: "Review is gated." };
      },
    },
  });
  try {
    const response = await app.inject({
      method: "PATCH", url: `/api/v1/tasks/${taskId}`, headers: authHeaders,
      payload: { expectedVersion: 3, command: { type: "review", outcome: "passed", findings: [] } },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, "UNSUPPORTED_TRANSITION");
    assert.deepEqual(calls, [{
      ctx: context, id: taskId,
      command: { type: "review", outcome: "passed", findings: [] },
      expectedVersion: 3,
    }]);
  } finally {
    await app.close();
  }
});

test("high-risk task readiness approval request is tenant-bound and version-bound", async () => {
 const calls=[];
 const app=buildApiApp({
  async checkReadiness(){return true;},organizationContext:identity(),
  taskReadinessApproval:{async request(ctx,id,version){calls.push({ctx,id,version});return {ok:true,approvalRequestId:"51000000-0000-4000-8000-000000000001",state:"requested",payloadHash:"sha256:"+"a".repeat(64),alreadyRequested:false};}},
 });
 try{
  const response=await app.inject({method:"POST",url:`/api/v1/tasks/${taskId}/readiness-approval`,headers:authHeaders,payload:{expectedTaskVersion:4}});
  assert.equal(response.statusCode,201);
  assert.equal(response.json().approvalRequestId,"51000000-0000-4000-8000-000000000001");
  assert.deepEqual(calls,[{ctx:context,id:taskId,version:4}]);
  const invalid=await app.inject({method:"POST",url:`/api/v1/tasks/${taskId}/readiness-approval`,headers:authHeaders,payload:{expectedTaskVersion:-1}});
  assert.equal(invalid.statusCode,400);
 }finally{await app.close();}
});

test("project and task collection endpoints require authentication and enforce bounded pagination", async () => {
  const calls = [];
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    projects: {
      async create() { throw new Error("unused"); }, async get() { throw new Error("unused"); },
      async list(ctx, page) { calls.push({ kind: "projects", ctx, page }); return { ok: true, page: { items: [], total: 0, ...page } }; },
    },
    tasks: {
      async create() { throw new Error("unused"); }, async get() { throw new Error("unused"); }, async transition() { throw new Error("unused"); },
      async list(ctx, page) { calls.push({ kind: "tasks", ctx, page }); return { ok: true, page: { items: [], total: 0, ...page } }; },
    },
  });
  try {
    const unauthenticated = await app.inject({ method: "GET", url: "/api/v1/projects", headers: { "x-organization-id": organizationId } });
    assert.equal(unauthenticated.statusCode, 401);
    const projects = await app.inject({ method: "GET", url: "/api/v1/projects?limit=20&offset=40", headers: authHeaders });
    assert.equal(projects.statusCode, 200);
    assert.deepEqual(calls[0], { kind: "projects", ctx: context, page: { limit: 20, offset: 40 } });
    const tasks = await app.inject({ method: "GET", url: `/api/v1/tasks?limit=10&offset=5&projectId=${projectId}`, headers: authHeaders });
    assert.equal(tasks.statusCode, 200);
    assert.deepEqual(calls[1], { kind: "tasks", ctx: context, page: { limit: 10, offset: 5, projectId } });
    const invalid = await app.inject({ method: "GET", url: "/api/v1/tasks?limit=101", headers: authHeaders });
    assert.equal(invalid.statusCode, 400);
  } finally {
    await app.close();
  }
});


test("serves the local workspace storage module required by the browser entry point", async () => {
  const app = buildApiApp({ async checkReadiness() { return true; } });
  try {
    const page = await app.inject({ method: "GET", url: "/" });
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /type="module"/);
    assert.match(page.body, /\.\/workspace-storage\.js/);

    const moduleResponse = await app.inject({ method: "GET", url: "/workspace-storage.js" });
    assert.equal(moduleResponse.statusCode, 200);
    assert.match(moduleResponse.headers["content-type"], /javascript/);
    assert.match(moduleResponse.body, /export function readWorkspaceState/);
  } finally {
    await app.close();
  }
});


test("project and task inventory APIs preserve record versions for migration revalidation", async () => {
  const project = {
    id: projectId, organizationId, key: "versioned-project", name: "Versioned project",
    ownerPrincipalId: principalId, createdByPrincipalId: principalId,
    status: "active", version: 7, createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z",
  };
  const task = {
    id: taskId, organizationId, projectId, title: "Versioned task", description: "Version evidence",
    createdByPrincipalId: principalId, accountableOwnerPrincipalId: principalId,
    assigneePrincipalId: null, state: "ready", version: 4, workCycle: 1,
    activeExecutionRunId: null, blockers: [], evidence: [], submittedByPrincipalId: null,
    review: null, failureReason: null, cancellationReason: null, scope: null,
    acceptanceCriteria: [], createdAt: "2026-12-05T00:00:00.000Z", updatedAt: "2026-12-05T00:00:00.000Z",
  };
  const app = buildApiApp({
    async checkReadiness() { return true; },
    organizationContext: identity(),
    projects: {
      async create() { throw new Error("unused"); }, async get() { throw new Error("unused"); },
      async list(_ctx, page) { return { ok: true, page: { items: [project], total: 1, ...page } }; },
    },
    tasks: {
      async create() { throw new Error("unused"); }, async get() { throw new Error("unused"); }, async transition() { throw new Error("unused"); },
      async list(_ctx, page) { return { ok: true, page: { items: [task], total: 1, ...page } }; },
    },
  });
  try {
    const projects = await app.inject({ method: "GET", url: "/api/v1/projects", headers: authHeaders });
    const tasks = await app.inject({ method: "GET", url: "/api/v1/tasks", headers: authHeaders });
    assert.equal(projects.statusCode, 200);
    assert.equal(tasks.statusCode, 200);
    assert.equal(projects.json().page.items[0].version, 7);
    assert.equal(tasks.json().page.items[0].version, 4);
  } finally {
    await app.close();
  }
});
