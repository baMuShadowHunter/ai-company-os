import test from "node:test";
import assert from "node:assert/strict";
import { WorkspaceImportPreviewService } from "../src/application/imports/workspace-import-preview-service.ts";
const org = "10000000-0000-4000-8000-000000000001";
const principal = "11000000-0000-4000-8000-000000000001";
const cloudOwner = "20000000-0000-4000-8000-000000000001";
const context = { organizationId: org, principalId: principal, principalKind: "human" };
const source = {
  workspaceId: "workspace-a",
  projects: [{ id: "local-p1", key: "project-a", name: "Project A", status: "active", owner: "person-a" }],
  tasks: [{ id: "local-t1", projectId: "local-p1", title: "Task A", description: "Do it", accountableManagerProfileId: "person-a" }],
  people: [{ id: "person-a", name: "Founder" }], decisions: [{ id: "d1" }], plans: [{ id: "plan1" }],
};
const principalMappings = [{ localPersonId: "person-a", principalId: cloudOwner }];
function setup(options = {}) {
  const calls = [];
  const projects = options.projects ?? [{ id: "cloud-p1", key: "cloud-a", name: "Cloud A", status: "active", version: 3 }];
  const tasks = options.tasks ?? [];
  const service = new WorkspaceImportPreviewService({
    authorization: { async isAllowed(input) { calls.push(["auth", input]); return options.allowed ?? true; } },
    projects: { async list(_context, page) {
      calls.push(["projects", page.offset]);
      if (options.projectFailure) return { ok: false, code: "forbidden", message: "denied" };
      const total = typeof options.projectTotal === "function" ? options.projectTotal(page.offset) : options.projectTotal ?? projects.length;
      const slice = projects.slice(page.offset, page.offset + page.limit);
      return { ok: true, page: { items: slice, total, limit: page.limit, offset: page.offset } };
    } },
    tasks: { async list(_context, page) {
      calls.push(["tasks", page.offset]);
      if (options.taskFailure) return { ok: false, code: "forbidden", message: "denied" };
      const total = typeof options.taskTotal === "function" ? options.taskTotal(page.offset) : options.taskTotal ?? tasks.length;
      const slice = tasks.slice(page.offset, page.offset + page.limit);
      return { ok: true, page: { items: slice, total, limit: page.limit, offset: page.offset } };
    } },
    principals: { async listActive(organizationId) { calls.push(["directory", organizationId]); if (options.directoryFailure) throw new Error("offline"); return [{ id: cloudOwner, status: "active" }]; } },
    clock: { now: () => "2026-12-05T12:00:00.000Z" },
  });
  return { service, calls };
}
test("builds a server-side read-only preview from complete cloud inventory and verified directory", async () => {
  const { service, calls } = setup();
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.preview.writesEnabled, false);
  assert.equal(result.preview.projects[0].status, "candidate_create");
  assert.equal(result.principalMappings.safeToCommit, true);
  assert.equal(result.principalMappings.projectOwnerPrincipalIds["local-p1"], cloudOwner);
  assert.deepEqual(result.localOnlyCollections, { people: 1, decisions: 1, plans: 1 });
  assert.deepEqual(calls.map(x => x[0]), ["auth", "projects", "tasks", "directory"]);
});
test("approval.request permission is checked before inventory or directory access", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.deepEqual(calls.map(x => x[0]), ["auth"]);
});
test("rejects invalid source identities before reading cloud inventory", async () => {
  const { service, calls } = setup();
  const result = await service.prepare(context, { sourceWorkspace: { ...source, workspaceId: " " }, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_source");
  assert.deepEqual(calls.map(x => x[0]), ["auth"]);
});
test("rejects an inventory larger than the bounded 5,000-record safety limit", async () => {
  const { service } = setup({ projectTotal: 5001 });
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "inventory_inconsistent");
});
test("detects a cloud inventory total changing between pages", async () => {
  const projects = Array.from({ length: 102 }, (_, i) => ({ id: "p" + i, key: "k" + i, name: "P" + i, status: "active", version: 0 }));
  const { service } = setup({ projects, projectTotal: offset => offset === 0 ? 101 : 102 });
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "inventory_inconsistent");
});
test("directory failure fails closed and creates no approval or cloud write", async () => {
  const { service } = setup({ directoryFailure: true });
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "directory_unavailable");
});
test("unresolved owner mapping is returned as an explicit non-committable result", async () => {
  const { service } = setup();
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings: [] });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.principalMappings.safeToCommit, false);
    assert.equal(result.principalMappings.issues[0].code, "unresolved_reference");
  }
});
test("missing project or task read permission fails closed", async () => {
  const projectDenied = setup({ projectFailure: true });
  const projectResult = await projectDenied.service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(projectResult.ok, false);
  if (!projectResult.ok) assert.equal(projectResult.code, "forbidden");
  const taskDenied = setup({ taskFailure: true });
  const taskResult = await taskDenied.service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(taskResult.ok, false);
  if (!taskResult.ok) assert.equal(taskResult.code, "forbidden");
});
test("incomplete cloud pages fail closed", async () => {
  const projects = Array.from({ length: 101 }, (_, i) => ({ id: "p" + i, key: "k" + i, name: "P" + i, status: "active", version: 0 }));
  const { service } = setup({ projects, projectTotal: 102 });
  const result = await service.prepare(context, { sourceWorkspace: source, principalMappings });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "inventory_inconsistent");
});
