import test from "node:test";
import assert from "node:assert/strict";
import { PostgresFounderWorkspaceDocumentRepository } from "../src/infrastructure/postgres/founder-workspace-document-repository.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const state = {
  workspaceId: "browser-id",
  projects: [{ id: "p-1", name: "Product", key: "product", custom: "retain" }],
  tasks: [{ id: "t-1", title: "Task", projectId: "p-1", customNested: { keep: true } }],
  people: [{ id: "role-ceo", name: "Founder" }],
  decisions: [{ id: "d-1", title: "Decision", futureField: "kept" }],
  plans: [{ id: "plan-1", title: "Plan" }],
  extension: { unknown: true },
};

function setup(handler) {
  const calls = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      return handler(sql, values);
    },
    release(error) { calls.push({ release: error }); },
  };
  return {
    repository: new PostgresFounderWorkspaceDocumentRepository({ async connect() { return client; } }),
    calls,
  };
}
const row = (payload, version = 1) => ({
  rows: [{ state: payload, version, updated_at: "2026-12-09T05:00:00.000Z" }],
});

test("returns null when the singleton workspace has no saved cloud document", async () => {
  const fake = setup(() => ({ rows: [] }));
  assert.equal(await fake.repository.get(context), null);
  assert.ok(fake.calls.some(call => call.sql?.includes("company_os.workspace_documents")));
});

test("creates the first workspace snapshot with browser source identity and unknown fields unchanged", async () => {
  const fake = setup(sql => sql.startsWith("INSERT INTO company_os.workspace_documents")
    ? row(state, 1)
    : { rows: [] });
  const saved = await fake.repository.replace(context, 0, state);
  assert.equal(saved.version, 1);
  assert.deepEqual(saved.state, state);
  const insert = fake.calls.find(call => call.sql?.startsWith("INSERT INTO company_os.workspace_documents"));
  assert.deepEqual(insert.values, [context.workspaceId, JSON.stringify(state), context.actorId]);
  assert.match(insert.sql, /ON CONFLICT \(workspace_id\) DO NOTHING/);
  assert.doesNotMatch(insert.sql, /organization_id|principal_id|membership/i);
});

test("replaces only the expected version and keeps the full JSONB snapshot", async () => {
  const updated = { ...state, projects: [{ ...state.projects[0], custom: "updated" }] };
  const fake = setup(sql => sql.startsWith("UPDATE company_os.workspace_documents")
    ? row(updated, 6)
    : { rows: [] });
  const saved = await fake.repository.replace(context, 5, updated);
  assert.equal(saved.version, 6);
  assert.deepEqual(saved.state, updated);
  const update = fake.calls.find(call => call.sql?.startsWith("UPDATE company_os.workspace_documents"));
  assert.deepEqual(update.values, [context.workspaceId, JSON.stringify(updated), context.actorId, 5]);
  assert.match(update.sql, /WHERE workspace_id = \$1::uuid AND version = \$4/);
});

test("returns null when another device has already created or changed the document", async () => {
  const fake = setup(() => ({ rows: [] }));
  assert.equal(await fake.repository.replace(context, 0, state), null);
  assert.equal(await fake.repository.replace(context, 8, state), null);
});

test("rejects AI/system actor direct repository access before getting a connection", async () => {
  let connects = 0;
  const repository = new PostgresFounderWorkspaceDocumentRepository({ async connect() { connects += 1; } });
  await assert.rejects(repository.get({ ...context, actorKind: "system" }), /Only the Founder/);
  assert.equal(connects, 0);
});
