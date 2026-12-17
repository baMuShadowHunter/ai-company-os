import test from "node:test";
import assert from "node:assert/strict";
import { PostgresFounderWorkspaceContextProvider } from "../src/infrastructure/postgres/founder-workspace-context-provider.ts";

test("loads the one Founder workspace and actor through the private bootstrap function", async () => {
  const calls = [];
  const pool = {
    async query(sql, values) {
      calls.push({ sql, values });
      return {
        rows: [{
          workspace_id: "10000000-0000-4000-8000-000000000001",
          founder_actor_id: "11000000-0000-4000-8000-000000000001",
        }],
      };
    },
  };
  const provider = new PostgresFounderWorkspaceContextProvider(pool);
  assert.deepEqual(await provider.load(), {
    workspaceId: "10000000-0000-4000-8000-000000000001",
    actorId: "11000000-0000-4000-8000-000000000001",
    actorKind: "founder",
  });
  assert.deepEqual(calls, [{
    sql: "SELECT workspace_id, founder_actor_id FROM company_os.bootstrap_founder_context()",
    values: undefined,
  }]);
});

test("fails closed when the database bootstrap returns no or multiple Founder contexts", async () => {
  for (const rows of [[], [
    { workspace_id: "10000000-0000-4000-8000-000000000001", founder_actor_id: "11000000-0000-4000-8000-000000000001" },
    { workspace_id: "10000000-0000-4000-8000-000000000002", founder_actor_id: "11000000-0000-4000-8000-000000000002" },
  ]]) {
    const provider = new PostgresFounderWorkspaceContextProvider({ async query() { return { rows }; } });
    await assert.rejects(provider.load(), /exactly one active Founder context/);
  }
});

test("fails closed for invalid bootstrap identifiers", async () => {
  const provider = new PostgresFounderWorkspaceContextProvider({
    async query() { return { rows: [{ workspace_id: "workspace", founder_actor_id: "actor" }] }; },
  });
  await assert.rejects(provider.load(), /invalid identifiers/);
});

test("fails closed when bootstrap has no active Founder actor", async () => {
  const provider = new PostgresFounderWorkspaceContextProvider({ async query() { return { rows: [] }; } });
  await assert.rejects(provider.load(), /exactly one active Founder context/);
});
