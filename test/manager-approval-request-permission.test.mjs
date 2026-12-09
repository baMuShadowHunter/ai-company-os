import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const migration = await readFile(new URL("../db/legacy-migrations/20261205000400_manager_approval_request_permission.sql", import.meta.url), "utf8");
const proof = await readFile(new URL("../db/proof/approval/002-assertions.sql", import.meta.url), "utf8");
test("manager roles may request human approval but cannot decide or consume it", () => {
  assert.match(migration, /role_key IN \('department-manager', 'hr-talent-manager'\)/);
  assert.match(migration, /'approval.request'/);
  assert.doesNotMatch(migration, /'approval.decide'|'approval.revoke'|'approval.consume'|'approval.expire'/);
  assert.match(proof, /Manager roles must be able to submit actions for human review/);
  assert.match(proof, /Manager roles must not receive approval decision or broker permissions/);
});
