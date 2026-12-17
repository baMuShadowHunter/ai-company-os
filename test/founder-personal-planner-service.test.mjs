import test from "node:test";
import assert from "node:assert/strict";
import { FounderPersonalPlannerService } from "../src/application/personal-planner/founder-personal-planner-service.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};
const item = {
  id: "planner-founder-item",
  title: "Review the operating plan",
  kind: "task",
  priority: "high",
  date: "2026-12-09",
  startTime: "09:00",
  endTime: "09:30",
  details: "Check the work plan.",
  status: "open",
};

function setup({ initial = { items: [], version: 0, updatedAt: null }, conflict = false } = {}) {
  const calls = [];
  let document = initial;
  const repository = {
    async get(receivedContext) {
      calls.push({ operation: "get", receivedContext });
      return document;
    },
    async replace(receivedContext, expectedVersion, items) {
      calls.push({ operation: "replace", receivedContext, expectedVersion, items });
      if (conflict || expectedVersion !== document.version) return null;
      document = { items, version: document.version + 1, updatedAt: "2026-12-09T05:00:00.000Z" };
      return document;
    },
  };
  return { service: new FounderPersonalPlannerService({ repository }), calls, repository, get document() { return document; } };
}

test("Founder can read the shared personal Planner document", async () => {
  const seeded = { items: [item], version: 2, updatedAt: "2026-12-09T04:00:00.000Z" };
  const fake = setup({ initial: seeded });
  const result = await fake.service.read(context);
  assert.deepEqual(result, { ok: true, document: seeded });
  assert.equal(fake.calls[0].operation, "get");
  assert.deepEqual(fake.calls[0].receivedContext, context);
});

test("Founder can create or replace Planner entries with optimistic versioning", async () => {
  const fake = setup();
  const result = await fake.service.replace(context, 0, [item]);
  assert.equal(result.ok, true);
  assert.equal(result.document.version, 1);
  assert.deepEqual(result.document.items, [item]);
  const call = fake.calls.find(x => x.operation === "replace");
  assert.equal(call.expectedVersion, 0);
  assert.deepEqual(call.items, [item]);
});

test("Founder Planner supports titleless notes for quick capture", async () => {
  const fake = setup();
  const titlelessNote = {
    ...item,
    title: "",
    kind: "note",
    date: "",
    startTime: "",
    endTime: "",
    details: "A note can begin with the text itself.\n- [ ] Follow up",
  };
  const result = await fake.service.replace(context, 0, [titlelessNote]);
  assert.equal(result.ok, true);
  assert.equal(result.document.items[0].title, "");
  assert.equal(result.document.items[0].details, titlelessNote.details);
  assert.equal(fake.calls.find(x => x.operation === "replace").items[0].title, "");
});

test("stale device writes return the latest version without overwriting it", async () => {
  const latest = { items: [item], version: 8, updatedAt: "2026-12-09T04:00:00.000Z" };
  const fake = setup({ initial: latest, conflict: true });
  const result = await fake.service.replace(context, 7, [{ ...item, title: "stale edit" }]);
  assert.deepEqual(result, {
    ok: false,
    code: "version_conflict",
    message: "The Planner changed on another device. The latest cloud version was not overwritten; reload it before trying again.",
    currentVersion: 8,
  });
  assert.deepEqual(fake.document, latest);
});

test("AI employee and system actors cannot read or write the Founder personal Planner", async () => {
  const fake = setup();
  for (const actorKind of ["ai_employee", "system"]) {
    const actorContext = { ...context, actorKind };
    assert.equal((await fake.service.read(actorContext)).code, "forbidden");
    assert.equal((await fake.service.replace(actorContext, 0, [item])).code, "forbidden");
  }
  assert.equal(fake.calls.length, 0);
});

test("invalid Planner collections and expected versions fail before repository writes", async () => {
  const fake = setup();
  assert.equal((await fake.service.replace(context, -1, [item])).code, "invalid_input");
  assert.equal((await fake.service.replace(context, 0, [{ ...item, date: "2026-02-30" }])).code, "invalid_input");
  assert.equal((await fake.service.replace(context, 0, [{ ...item }, { ...item }])).code, "invalid_input");
  assert.equal(fake.calls.length, 0);
});
