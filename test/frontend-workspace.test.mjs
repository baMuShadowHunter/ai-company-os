import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { backupEnvelope, canUseBrowserOnlyWorkspace, createWorkspaceId, readWorkspace, summarizeWorkspace, validateBackup, WORKSPACE_STORAGE_KEY } from "../frontend/workspace.ts";

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem(key) { assert.equal(key, WORKSPACE_STORAGE_KEY); return value; },
    setItem(_key, next) { value = next; },
  };
}

test("React workspace uses the existing local workspace key and keeps the legacy backup contract", async () => {
  const source = await readFile(new URL("../frontend/workspace.ts", import.meta.url), "utf8");
  assert.match(source, /company-os\.local\.v1/);
  assert.match(source, /company-os-backup-v1/);
  const initial = readWorkspace(memoryStorage());
  assert.equal(initial.state.people.length, 10);
  assert.match(initial.state.workspaceId, /^([0-9a-f-]{36}|workspace-)/);
});

test("workspace reader preserves valid existing local records without reshaping them", () => {
  const existing = { projects: [{ id: "p1", name: "Existing", key: "existing", customField: "preserve" }], tasks: [], people: [{ id: "role-ceo", name: "Founder / CEO", customField: "preserve" }], decisions: [], plans: [] };
  const result = readWorkspace(memoryStorage(JSON.stringify(existing)));
  assert.equal(result.recovery, null);
  assert.equal(result.state.projects[0].customField, "preserve");
  assert.equal(result.state.people[0].customField, "preserve");
});

test("malformed or structurally invalid saved data enters recovery without losing the raw value", () => {
  for (const raw of ["{broken", JSON.stringify({ projects: "not-an-array" }), JSON.stringify([])]) {
    const result = readWorkspace(memoryStorage(raw));
    assert.ok(result.recovery);
    assert.equal(result.recovery.raw, raw);
    assert.deepEqual(result.state.projects, []);
  }
});

test("backup validator accepts the existing format and rejects invalid records", () => {
  const valid = { format: "company-os-backup-v1", data: { projects: [{ id: "p", name: "Project", key: "project" }], tasks: [], people: [{ id: "ceo", name: "Founder" }], decisions: [], plans: [] } };
  assert.equal(validateBackup(valid).projects[0].name, "Project");
  assert.throws(() => validateBackup({ ...valid, data: { ...valid.data, projects: [{ id: "p", name: "", key: "project" }] } }), /Invalid projects record/);
});


test("React Founder workspace exposes the editable operating workflows and honest execution gates", async () => {
  const app = await readFile(new URL("../frontend/App.tsx", import.meta.url), "utf8");
  const operations = await readFile(new URL("../frontend/workspace-operations.ts", import.meta.url), "utf8");
  for (const form of ["ProjectForm", "TaskForm", "PersonForm", "DecisionForm", "PlanForm"]) assert.match(app, new RegExp("function " + form + "\\("));
  assert.match(app, /hasReportingCycle\(person, state\.people\)/);
  assert.match(app, /Approve & create drafts/);
  assert.match(operations, /Evidence submission and independent review are not connected yet/);
  assert.match(operations, /executionReadiness: "needs_contract"/);
  assert.match(operations, /accountableManagerProfileId: manager\.id/);
});


test("Vite development keeps the React and legacy workspaces on one browser origin", async () => {
  const vite = await readFile(new URL("../vite.config.ts", import.meta.url), "utf8");
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  const apiRunner = await readFile(new URL("../scripts/start-api-dev.mjs", import.meta.url), "utf8");
  assert.match(vite, /port: 4317/);
  assert.match(vite, /target: "http:\/\/127\.0\.0\.1:4318"/);
  assert.match(vite, /"\/legacy"/);
  assert.match(vite, /"\/workspace-storage\.js"/);
  assert.equal(packageJson.scripts["dev:api"], "node --env-file-if-exists=.env scripts/start-api-dev.mjs");
  assert.match(apiRunner, /process\.env\.PORT = "4318"/);
});


test("React workspace provides searchable portfolio views and a provenance-labelled daily brief", async () => {
  const app = await readFile(new URL("../frontend/App.tsx", import.meta.url), "utf8");
  assert.match(app, /aria-label="Search projects"/);
  assert.match(app, /aria-label="Filter projects by status"/);
  assert.match(app, /aria-label="Search tasks"/);
  assert.match(app, /aria-label="Filter tasks by project"/);
  assert.match(app, /aria-label="Filter tasks by status"/);
  assert.match(app, /aria-label="Search workforce"/);
  assert.match(app, /const exportDailyBrief = \(\) =>/);
  assert.match(app, /not an AI-generated assessment or proof that work was performed/);
  assert.match(app, /company-os-daily-brief-/);
});


test("backup restore preview reports the exact record counts without changing the active workspace", () => {
  const state = {
    projects: [{ id: "p1", name: "Project", key: "project" }],
    tasks: [{ id: "t1", title: "Task", projectId: "p1" }, { id: "t2", title: "Task 2", projectId: "p1" }],
    people: [{ id: "ceo", name: "Founder" }],
    decisions: [{ id: "d1", title: "Decision" }],
    plans: [],
  };
  assert.deepEqual(summarizeWorkspace(state), {
    projects: 1, tasks: 2, people: 1, decisions: 1, plans: 0,
  });
});


test("legacy local workspaces receive one durable identity without changing their records", () => {
  const existing = { projects: [{ id: "p1", name: "Existing", key: "existing", customField: "preserve" }], tasks: [], people: [{ id: "role-ceo", name: "Founder" }], decisions: [], plans: [] };
  const storage = memoryStorage(JSON.stringify(existing));
  const first = readWorkspace(storage);
  const persisted = JSON.parse(storage.getItem(WORKSPACE_STORAGE_KEY));
  const second = readWorkspace(storage);
  assert.ok(first.state.workspaceId);
  assert.equal(persisted.workspaceId, first.state.workspaceId);
  assert.equal(second.state.workspaceId, first.state.workspaceId);
  assert.equal(second.state.projects[0].customField, "preserve");
});

test("workspace identity survives backup export and restore validation", () => {
  const state = readWorkspace(memoryStorage()).state;
  const restored = validateBackup(JSON.parse(backupEnvelope(state)));
  assert.equal(restored.workspaceId, state.workspaceId);
});

test("workspace IDs are unique across newly initialized browser workspaces", () => {
  assert.notEqual(createWorkspaceId(), createWorkspaceId());
});


test("browser-only writes are allowed only in development, never in a production release", () => {
  assert.equal(canUseBrowserOnlyWorkspace(true), true);
  assert.equal(canUseBrowserOnlyWorkspace(false), false);
});

test("production workspace saves and backup restores require a database-linked path", async () => {
  const app = await readFile(new URL("../frontend/App.tsx", import.meta.url), "utf8");
  assert.match(app, /cloud\.status !== "linked" && !canUseBrowserOnlyWorkspace\(import\.meta\.env\.DEV\)/);
  assert.match(app, /const shouldWriteToCloud = cloud\.status === "linked" \|\| cloud\.status === "needs-import"/);
  assert.match(app, /No local-only save was accepted/);
  assert.match(app, /Development-only browser save/);
});
