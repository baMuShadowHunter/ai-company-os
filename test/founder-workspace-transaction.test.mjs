import test from "node:test";
import assert from "node:assert/strict";
import {
  FounderWorkspaceCommitOutcomeUnknownError,
  FounderWorkspaceTransactionRollbackError,
  InvalidFounderWorkspaceContextError,
  withFounderWorkspaceTransaction,
} from "../src/infrastructure/postgres/founder-workspace-transaction.ts";

const context = {
  workspaceId: "10000000-0000-4000-8000-000000000001",
  actorId: "11000000-0000-4000-8000-000000000001",
  actorKind: "founder",
};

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
    pool: { async connect() { return client; } },
    calls,
    releases,
  };
}

test("Founder transaction sets workspace and typed actor context transaction-locally", async () => {
  const fake = fakePool();
  const result = await withFounderWorkspaceTransaction(fake.pool, context, async (client) => {
    await client.query("SELECT 1");
    return "done";
  });

  assert.equal(result, "done");
  assert.deepEqual(fake.calls.map((call) => call.sql), [
    "BEGIN",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.workspace_id', $1, true)",
    "SELECT set_config('app.actor_id', $1, true)",
    "SELECT set_config('app.actor_kind', $1, true)",
    "SELECT 1",
    "COMMIT",
  ]);
  assert.deepEqual(fake.calls.slice(2, 5).map((call) => call.values), [
    [context.workspaceId],
    [context.actorId],
    ["founder"],
  ]);
  assert.equal(fake.releases.length, 1);
  assert.equal(fake.releases[0], undefined);
});

test("AI employee and system actor kinds are accepted as explicit internal actor types", async () => {
  for (const actorKind of ["ai_employee", "system"]) {
    const fake = fakePool();
    await withFounderWorkspaceTransaction(fake.pool, { ...context, actorKind }, async () => "done");
    assert.deepEqual(fake.calls[4].values, [actorKind]);
  }
});

test("invalid Founder workspace context is rejected before acquiring a connection", async () => {
  let connectCalls = 0;
  const pool = { async connect() { connectCalls += 1; throw new Error("should not connect"); } };
  const invalid = [
    null,
    {},
    { ...context, workspaceId: "not-a-uuid" },
    { ...context, actorId: "not-a-uuid" },
    { ...context, actorKind: "principal" },
  ];

  for (const value of invalid) {
    await assert.rejects(
      withFounderWorkspaceTransaction(pool, value, async () => "never"),
      InvalidFounderWorkspaceContextError,
    );
  }
  assert.equal(connectCalls, 0);
});

test("Founder transaction applies isolation before role and context", async () => {
  const fake = fakePool();
  await withFounderWorkspaceTransaction(fake.pool, context, async () => "done", {
    isolationLevel: "repeatable read",
    readOnly: true,
  });
  assert.deepEqual(fake.calls.slice(0, 7).map((call) => call.sql), [
    "BEGIN",
    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY",
    "SET LOCAL ROLE company_os_runtime",
    "SELECT set_config('app.workspace_id', $1, true)",
    "SELECT set_config('app.actor_id', $1, true)",
    "SELECT set_config('app.actor_kind', $1, true)",
    "COMMIT",
  ]);
});

test("work failure rolls back and preserves the original error", async () => {
  const original = new Error("workspace operation failed");
  const fake = fakePool();

  await assert.rejects(
    withFounderWorkspaceTransaction(fake.pool, context, async () => { throw original; }),
    (error) => error === original,
  );
  assert.equal(fake.calls.at(-1).sql, "ROLLBACK");
  assert.deepEqual(fake.releases, [undefined]);
});

test("rollback failure discards the client and preserves both errors", async () => {
  const original = new Error("query failed");
  const rollbackError = new Error("rollback connection failure");
  const fake = fakePool({ rollbackFailure: rollbackError });

  await assert.rejects(
    withFounderWorkspaceTransaction(fake.pool, context, async () => { throw original; }),
    (error) => {
      assert.ok(error instanceof FounderWorkspaceTransactionRollbackError);
      assert.equal(error.originalError, original);
      assert.equal(error.rollbackError, rollbackError);
      return true;
    },
  );
  assert.deepEqual(fake.releases, [rollbackError]);
});

test("COMMIT failure is an unknown outcome and the client is discarded", async () => {
  const commitError = new Error("connection lost during commit");
  const fake = fakePool({ failSql: "COMMIT", failure: commitError });

  await assert.rejects(
    withFounderWorkspaceTransaction(fake.pool, context, async () => "complete"),
    (error) => {
      assert.ok(error instanceof FounderWorkspaceCommitOutcomeUnknownError);
      assert.equal(error.originalError, commitError);
      return true;
    },
  );
  assert.deepEqual(fake.releases, [commitError]);
});
