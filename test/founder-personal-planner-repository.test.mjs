import test from "node:test";
import assert from "node:assert/strict";
import { PostgresFounderPersonalPlannerRepository } from "../src/infrastructure/postgres/founder-personal-planner-repository.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const item = {
  id: "planner-id",
  title: "Review the plan",
  kind: "task",
  priority: "high",
  date: "2026-12-09",
  startTime: "09:00",
  endTime: "09:30",
  details: "Check the milestones.",
  status: "open",
};

function setup(handler) {
  const calls = [];
  const releases = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      return handler(sql, values);
    },
    release(error) { releases.push(error); },
  };
  return {
    repository: new PostgresFounderPersonalPlannerRepository({
      async connect() { return client; },
    }),
    calls,
    releases,
  };
}

const row = (items, version = 1) => ({
  rows: [{
    items,
    version,
    updated_at: "2026-12-09T05:00:00.000Z",
  }],
});

test("reads a missing Founder Planner document as an empty version zero", async () => {
  const fake = setup(() => ({ rows: [] }));
  const document = await fake.repository.get(context);
  assert.deepEqual(document, { items: [], version: 0, updatedAt: null });
  assert.ok(fake.calls.some(c => c.sql.includes("FROM company_os.personal_planner_documents")));
  assert.ok(fake.calls.some(c => c.sql.includes("set_config('app.workspace_id'")));
  assert.ok(fake.calls.some(c => c.sql.includes("set_config('app.actor_id'")));
  assert.ok(fake.calls.some(c => c.sql.includes("set_config('app.actor_kind'")));
  assert.deepEqual(fake.releases, [undefined]);
});

test("creates the first versioned document using the Founder actor as provenance", async () => {
  const fake = setup(sql => sql.startsWith("INSERT INTO company_os.personal_planner_documents")
    ? row([item], 1)
    : { rows: [] });
  const saved = await fake.repository.replace(context, 0, [item]);
  assert.equal(saved.version, 1);
  assert.equal(saved.items[0].id, item.id);
  const insert = fake.calls.find(c => c.sql.startsWith("INSERT INTO company_os.personal_planner_documents"));
  assert.deepEqual(insert.values, [context.workspaceId, JSON.stringify([item]), context.actorId]);
  assert.match(insert.sql, /ON CONFLICT \(workspace_id\) DO NOTHING/);
  assert.doesNotMatch(insert.sql, /organization_id|principal_id|membership/i);
});

test("updates only when the expected workspace document version matches", async () => {
  const fake = setup(sql => sql.startsWith("UPDATE company_os.personal_planner_documents")
    ? row([{ ...item, title: "Updated" }], 6)
    : { rows: [] });
  const saved = await fake.repository.replace(context, 5, [{ ...item, title: "Updated" }]);
  assert.equal(saved.version, 6);
  assert.equal(saved.items[0].title, "Updated");
  const update = fake.calls.find(c => c.sql.startsWith("UPDATE company_os.personal_planner_documents"));
  assert.deepEqual(update.values, [context.workspaceId, JSON.stringify([{ ...item, title: "Updated" }]), context.actorId, 5]);
  assert.match(update.sql, /WHERE workspace_id = \$1::uuid AND version = \$4/);
  assert.doesNotMatch(update.sql, /organization_id|principal_id|membership/i);
});

test("returns null for an optimistic version conflict without writing a replacement row", async () => {
  const fake = setup(() => ({ rows: [] }));
  const saved = await fake.repository.replace(context, 9, [item]);
  assert.equal(saved, null);
});

test("rejects malformed persisted Planner JSON instead of serving corrupt records", async () => {
  const fake = setup(sql => sql.startsWith("SELECT items")
    ? row([{ ...item, date: "not-a-date" }], 3)
    : { rows: [] });
  await assert.rejects(fake.repository.get(context), /invalid Founder Planner item collection/);
});

test("rejects non-Founder actors before opening a transaction", async () => {
  let connects = 0;
  const repository = new PostgresFounderPersonalPlannerRepository({
    async connect() { connects += 1; throw new Error("should not connect"); },
  });
  await assert.rejects(
    repository.get({ ...context, actorKind: "ai_employee" }),
    /Only the Founder can access the personal Planner/,
  );
  assert.equal(connects, 0);
});
