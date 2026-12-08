import test from "node:test";
import assert from "node:assert/strict";
import {
  CommitOutcomeUnknownError,
  InvalidOrganizationIdError,
  InvalidPrincipalIdError,
  TransactionRollbackError,
  withTenantTransaction,
} from "../src/infrastructure/postgres/tenant-transaction.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";

function fakePool({ failSql = null, failure = null, rollbackFailure = null } = {}) {
  const calls = [];
  const releases = [];
  const client = {
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql === failSql) throw failure;
      if (sql === "ROLLBACK" && rollbackFailure) throw rollbackFailure;
      return { rows: [{ value: "ok" }] };
    },
    release(error) {
      releases.push(error);
    },
  };
  return {
    pool: {
      async connect() {
        return client;
      },
    },
    calls,
    releases,
  };
}

test("tenant transaction uses one client and sets tenant context transaction-locally", async () => {
  const fake = fakePool();
  const result = await withTenantTransaction(fake.pool, organizationId, async (client) => {
    await client.query("SELECT 1");
    return "done";
  });

  assert.equal(result, "done");
  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.organization_id', $1, true)",
    "SELECT 1",
    "COMMIT",
  ]);
  assert.deepEqual(fake.calls[2].values, [organizationId]);
  assert.equal(fake.releases.length, 1);
  assert.equal(fake.releases[0], undefined);
});

test("invalid organization UUID is rejected before acquiring a connection", async () => {
  let connectCalls = 0;
  const pool = {
    async connect() {
      connectCalls += 1;
      throw new Error("should not connect");
    },
  };

  await assert.rejects(
    withTenantTransaction(pool, "not-a-uuid", async () => "never"),
    InvalidOrganizationIdError,
  );
  assert.equal(connectCalls, 0);
});

test("work failure rolls back and preserves the original error", async () => {
  const original = new Error("business operation failed");
  const fake = fakePool();

  await assert.rejects(
    withTenantTransaction(fake.pool, organizationId, async () => {
      throw original;
    }),
    (error) => error === original,
  );

  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.organization_id', $1, true)",
    "ROLLBACK",
  ]);
  assert.equal(fake.releases.length, 1);
  assert.equal(fake.releases[0], undefined);
});

test("rollback failure discards the client and preserves both errors", async () => {
  const original = new Error("query failed");
  const rollbackError = new Error("rollback connection failure");
  const fake = fakePool({ rollbackFailure: rollbackError });

  await assert.rejects(
    withTenantTransaction(fake.pool, organizationId, async () => {
      throw original;
    }),
    (error) => {
      assert.ok(error instanceof TransactionRollbackError);
      assert.equal(error.originalError, original);
      assert.equal(error.rollbackError, rollbackError);
      return true;
    },
  );

  assert.equal(fake.releases.length, 1);
  assert.equal(fake.releases[0], rollbackError);
});

test("COMMIT failure is treated as an unknown outcome and the client is discarded", async () => {
  const commitError = new Error("connection lost during commit");
  const fake = fakePool({ failSql: "COMMIT", failure: commitError });

  await assert.rejects(
    withTenantTransaction(fake.pool, organizationId, async () => "work complete"),
    (error) => {
      assert.ok(error instanceof CommitOutcomeUnknownError);
      assert.equal(error.originalError, commitError);
      return true;
    },
  );

  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.organization_id', $1, true)",
    "COMMIT",
  ]);
  assert.equal(fake.releases.length, 1);
  assert.equal(fake.releases[0], commitError);
});

test("tenant transaction sets read isolation before role and tenant context", async () => {
  const fake = fakePool();
  const result = await withTenantTransaction(fake.pool, organizationId, async () => "read complete", {
    isolationLevel: "repeatable read",
    readOnly: true,
  });
  assert.equal(result, "read complete");
  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.organization_id', $1, true)",
    "COMMIT",
  ]);
});


test("owner-scoped tenant transaction sets principal context after organization context", async () => {
  const fake = fakePool();
  const principalId = "11000000-0000-4000-8000-000000000001";
  await withTenantTransaction(fake.pool, organizationId, async () => "done", { principalId });
  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.organization_id', $1, true)",
    "SELECT set_config('app.principal_id', $1, true)",
    "COMMIT",
  ]);
  assert.deepEqual(fake.calls[3].values, [principalId]);
});

test("invalid principal UUID is rejected before acquiring a connection", async () => {
  let connectCalls = 0;
  const pool = { async connect() { connectCalls += 1; throw new Error("should not connect"); } };
  await assert.rejects(
    withTenantTransaction(pool, organizationId, async () => "never", { principalId: "not-a-uuid" }),
    InvalidPrincipalIdError,
  );
  assert.equal(connectCalls, 0);
});
