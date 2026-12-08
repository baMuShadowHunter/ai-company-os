import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { PostgresPersonalPlannerRepository } from "../../src/infrastructure/postgres/personal-planner-repository.ts";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for Personal Planner repository integration tests.");

const pool = new Pool({ connectionString: databaseUrl, max: 4, connectionTimeoutMillis: 5000 });
const repository = new PostgresPersonalPlannerRepository(pool);
const organizationOne = "10000000-0000-4000-8000-000000000001";
const organizationTwo = "20000000-0000-4000-8000-000000000002";
const otherPrincipal = "12000000-0000-4000-8000-000000000002";
const secondTenantPrincipal = "22000000-0000-4000-8000-000000000002";
const testPrincipal = randomUUID();
let membershipCreated = false;

after(async () => {
  if (membershipCreated) {
    await pool.query(
      "DELETE FROM public.personal_planner_documents WHERE organization_id=$1::uuid AND principal_id=$2::uuid",
      [organizationOne, testPrincipal],
    );
    await pool.query(
      "DELETE FROM public.principal_memberships WHERE organization_id=$1::uuid AND principal_id=$2::uuid",
      [organizationOne, testPrincipal],
    );
  }
  await pool.end();
});

function item(id, title) {
  return {
    id,
    title,
    kind: "task",
    priority: "high",
    date: "2026-12-08",
    startTime: "09:00",
    endTime: "09:30",
    details: "Repository persistence integration proof.",
    status: "open",
  };
}

test("Personal Planner repository persists owner-scoped documents with compare-and-swap concurrency", async () => {
  await pool.query(
    "INSERT INTO public.principal_memberships (id, principal_id, organization_id, status, valid_from) " +
    "VALUES ($1::uuid, $2::uuid, $3::uuid, 'active', clock_timestamp())",
    [randomUUID(), testPrincipal, organizationOne],
  );
  membershipCreated = true;

  const empty = await repository.get(organizationOne, testPrincipal);
  assert.deepEqual(empty, { items: [], version: 0, updatedAt: null });

  const first = await repository.replace(
    organizationOne,
    testPrincipal,
    0,
    [item("entry-one", "Initial cloud task")],
  );
  assert.ok(first);
  assert.equal(first.version, 1);
  assert.equal(first.items[0].id, "entry-one");
  assert.ok(first.updatedAt);

  const updated = await repository.replace(
    organizationOne,
    testPrincipal,
    1,
    [item("entry-one", "Edited cloud task"), item("entry-two", "Second task")],
  );
  assert.ok(updated);
  assert.equal(updated.version, 2);
  assert.deepEqual(updated.items.map((entry) => entry.title), ["Edited cloud task", "Second task"]);

  const stale = await repository.replace(
    organizationOne,
    testPrincipal,
    1,
    [item("stale-entry", "Must not replace the current document")],
  );
  assert.equal(stale, null);
  const afterStale = await repository.get(organizationOne, testPrincipal);
  assert.equal(afterStale.version, 2);
  assert.deepEqual(afterStale.items.map((entry) => entry.id), ["entry-one", "entry-two"]);

  const race = await Promise.all([
    repository.replace(organizationOne, testPrincipal, 2, [item("race-a", "First concurrent writer")]),
    repository.replace(organizationOne, testPrincipal, 2, [item("race-b", "Second concurrent writer")]),
  ]);
  assert.equal(race.filter((result) => result !== null).length, 1);
  assert.equal(race.filter((result) => result === null).length, 1);
  const afterRace = await repository.get(organizationOne, testPrincipal);
  assert.equal(afterRace.version, 3);
  assert.ok(["race-a", "race-b"].includes(afterRace.items[0].id));

  const otherOwner = await repository.get(organizationOne, otherPrincipal);
  assert.deepEqual(otherOwner.items.map((entry) => entry.id), ["owner-two"]);
  const otherTenant = await repository.get(organizationTwo, secondTenantPrincipal);
  assert.deepEqual(otherTenant.items.map((entry) => entry.id), ["tenant-two"]);
  assert.equal(otherOwner.version, 1);
  assert.equal(otherTenant.version, 1);
});
