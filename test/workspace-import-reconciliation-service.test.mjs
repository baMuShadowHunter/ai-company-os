import test from "node:test";
import assert from "node:assert/strict";
import { WorkspaceImportReconciliationService, ImportReconciliationForbiddenError } from "../src/application/workspace-import-reconciliation-service.ts";
import { fingerprintSourceRecord } from "../src/domain/source-import-identity.ts";

const organizationId = "10000000-0000-4000-8000-000000000001";
const context = { principalId: "11000000-0000-4000-8000-000000000001", principalKind: "human", organizationId };
const input = { sourceWorkspaceId: "workspace-a", sourceRecordKind: "project", sourceRecordId: "local-project-1", idempotencyKey: "request-a", mappingContractVersion: "mapping-v1", sourcePayload: { name: "Company OS", status: "active" } };
function setup(allowed = true, matches = { existingByIdentity: null, existingByIdempotencyKey: null }) {
  const calls = [];
  const service = new WorkspaceImportReconciliationService({
    authorization: { async isAllowed(value) { calls.push({ type: "authorization", value }); return allowed; } },
    repository: { async findMatches(value) { calls.push({ type: "lookup", value }); return matches; } },
  });
  return { service, calls };
}
test("reconciliation computes the source fingerprint on the server and returns new for unseen records", async () => {
  const { service, calls } = setup();
  const result = await service.reconcile(context, input);
  assert.equal(result.sourceFingerprint, fingerprintSourceRecord("mapping-v1", input.sourcePayload));
  assert.deepEqual(result.decision, { kind: "new" });
  assert.equal(calls[0].value.permission, "approval.read");
  assert.equal(calls[1].value.organizationId, organizationId);
});
test("reconciliation returns the original durable outcome for an exact replay", async () => {
  const fingerprint = fingerprintSourceRecord("mapping-v1", input.sourcePayload);
  const existing = { ledgerId: "b1000000-0000-4000-8000-000000000001", identity: { organizationId, sourceWorkspaceId: input.sourceWorkspaceId, sourceRecordKind: "project", sourceRecordId: input.sourceRecordId }, sourceFingerprint: fingerprint, idempotencyKey: input.idempotencyKey, targetRecordId: "81000000-0000-4000-8000-000000000001", outcome: "created", committedAt: "2026-12-05T10:00:00.000Z" };
  const { service } = setup(true, { existingByIdentity: existing, existingByIdempotencyKey: existing });
  const result = await service.reconcile(context, input);
  assert.equal(result.decision.kind, "replay");
  if (result.decision.kind === "replay") assert.equal(result.decision.existing.targetRecordId, existing.targetRecordId);
});
test("reconciliation detects changed source content instead of treating it as a replay", async () => {
  const existing = { ledgerId: "b1000000-0000-4000-8000-000000000001", identity: { organizationId, sourceWorkspaceId: input.sourceWorkspaceId, sourceRecordKind: "project", sourceRecordId: input.sourceRecordId }, sourceFingerprint: "sha256:" + "a".repeat(64), idempotencyKey: "old-key", targetRecordId: "81000000-0000-4000-8000-000000000001", outcome: "created", committedAt: "2026-12-05T10:00:00.000Z" };
  const { service } = setup(true, { existingByIdentity: existing, existingByIdempotencyKey: null });
  const result = await service.reconcile(context, input);
  assert.equal(result.decision.kind, "conflict");
  if (result.decision.kind === "conflict") assert.equal(result.decision.code, "source_content_changed");
});
test("reconciliation requires approval.read before querying the ledger", async () => {
  const { service, calls } = setup(false);
  await assert.rejects(() => service.reconcile(context, input), ImportReconciliationForbiddenError);
  assert.equal(calls.length, 1);
});
