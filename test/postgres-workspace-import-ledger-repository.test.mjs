import test from "node:test";
import assert from "node:assert/strict";
import { PostgresWorkspaceImportLedgerRepository } from "../src/infrastructure/postgres/postgres-workspace-import-ledger-repository.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const identity = { organizationId, sourceWorkspaceId: "workspace-a", sourceRecordKind: "project", sourceRecordId: "local-project-1" };
function ledgerRow(overrides = {}) {
  return {
    id: "b1000000-0000-4000-8000-000000000001", organizationId, sourceWorkspaceId: "workspace-a",
    sourceRecordKind: "project", sourceRecordId: "local-project-1", idempotencyKey: "request-a",
    sourceFingerprint: "sha256:" + "a".repeat(64), outcome: "created",
    targetProjectId: "81000000-0000-4000-8000-000000000001", targetTaskId: null,
    committedAt: "2026-12-05T10:00:00.000Z", ...overrides,
  };
}
function fakePool(rows) {
  const calls = [];
  const client = { async query(sql, values = []) { calls.push({ sql: String(sql).replace(/\s+/g, " ").trim(), values }); return { rows: String(sql).includes("workspace_import_ledger") ? rows : [] }; }, release() {} };
  return { pool: { async connect() { return client; } }, calls };
}
test("ledger reconciliation loads source and idempotency matches in one tenant repeatable-read transaction", async () => {
  const byIdentity = ledgerRow();
  const byKey = ledgerRow({ id: "b2000000-0000-4000-8000-000000000002", sourceRecordId: "another-record", idempotencyKey: "request-retry" });
  const fake = fakePool([byIdentity, byKey]);
  const repository = new PostgresWorkspaceImportLedgerRepository(fake.pool);
  const matches = await repository.findMatches({ organizationId, identity, idempotencyKey: "request-retry" });
  assert.equal(matches.existingByIdentity.ledgerId, byIdentity.id);
  assert.equal(matches.existingByIdempotencyKey.ledgerId, byKey.id);
  const query = fake.calls.find(call => call.sql.includes("workspace_import_ledger"));
  assert.deepEqual(query.values, [organizationId, "workspace-a", "project", "local-project-1", "request-retry"]);
  assert.ok(fake.calls.find(call => call.sql.includes("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")));
});
test("ledger reconciliation maps skipped outcomes without inventing a target ID", async () => {
  const fake = fakePool([ledgerRow({ outcome: "skipped", targetProjectId: null })]);
  const repository = new PostgresWorkspaceImportLedgerRepository(fake.pool);
  const matches = await repository.findMatches({ organizationId, identity, idempotencyKey: "request-a" });
  assert.equal(matches.existingByIdentity.outcome, "skipped");
  assert.equal(matches.existingByIdentity.targetRecordId, null);
});
test("ledger reconciliation rejects cross-tenant and malformed lookup input before connecting", async () => {
  let connects = 0;
  const repository = new PostgresWorkspaceImportLedgerRepository({ async connect() { connects += 1; throw new Error("must not connect"); } });
  await assert.rejects(() => repository.findMatches({ organizationId: "20000000-0000-4000-8000-000000000002", identity, idempotencyKey: "request-a" }), /authenticated source organization/);
  await assert.rejects(() => repository.findMatches({ organizationId, identity, idempotencyKey: " bad-key" }), /idempotency key/);
  assert.equal(connects, 0);
});
test("ledger reconciliation fails closed when a row has inconsistent target-kind evidence", async () => {
  const fake = fakePool([ledgerRow({ targetTaskId: "91000000-0000-4000-8000-000000000001" })]);
  const repository = new PostgresWorkspaceImportLedgerRepository(fake.pool);
  await assert.rejects(() => repository.findMatches({ organizationId, identity, idempotencyKey: "request-a" }), /inconsistent source, outcome and target/);
});
