import test from "node:test";
import assert from "node:assert/strict";
import { canonicalizeSourcePayload, decideImportReplay, fingerprintSourceRecord, validateSourceRecordIdentity } from "../src/domain/source-import-identity.ts";
const identity = { organizationId: "10000000-0000-4000-8000-000000000001", sourceWorkspaceId: "workspace-a", sourceRecordKind: "project", sourceRecordId: "local-project-1" };
const payload = { name: "AI Company OS", status: "active", labels: ["product", "internal"] };
const fingerprint = fingerprintSourceRecord("mapping-v1", payload);
const existing = { ledgerId: "ledger-1", identity, sourceFingerprint: fingerprint, idempotencyKey: "request-1", targetRecordId: "cloud-project-1", outcome: "created", committedAt: "2026-12-05T10:00:00.000Z" };

test("source identity validates and normalizes organization UUID casing", () => {
  assert.equal(validateSourceRecordIdentity({ ...identity, organizationId: identity.organizationId.toUpperCase() }).organizationId, identity.organizationId);
});
test("source identity rejects invalid tenant, kind and ambiguous identifiers", () => {
  assert.throws(() => validateSourceRecordIdentity({ ...identity, organizationId: "org-a" }), /organization UUID/);
  assert.throws(() => validateSourceRecordIdentity({ ...identity, sourceRecordKind: "person" }), /project or task/);
  assert.throws(() => validateSourceRecordIdentity({ ...identity, sourceWorkspaceId: " workspace-a" }), /trimmed text/);
  assert.throws(() => validateSourceRecordIdentity({ ...identity, sourceRecordId: "x".repeat(201) }), /200 characters/);
});
test("canonical JSON ignores object key order but preserves array order", () => {
  assert.equal(canonicalizeSourcePayload({ a: 1, b: { c: true } }), canonicalizeSourcePayload({ b: { c: true }, a: 1 }));
  assert.notEqual(canonicalizeSourcePayload(["first", "second"]), canonicalizeSourcePayload(["second", "first"]));
});
test("canonical JSON rejects undefined, non-finite numbers, cycles and non-plain objects", () => {
  assert.throws(() => canonicalizeSourcePayload({ value: undefined }), /JSON-compatible/);
  assert.throws(() => canonicalizeSourcePayload(Number.NaN), /finite/);
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => canonicalizeSourcePayload(cyclic), /cycles/);
  assert.throws(() => canonicalizeSourcePayload(new Date()), /plain JSON objects/);
});
test("canonical JSON rejects sparse arrays and accessor properties", () => {
  const sparse = []; sparse[1] = "value";
  assert.throws(() => canonicalizeSourcePayload(sparse), /dense|holes/);
  const accessor = {};
  Object.defineProperty(accessor, "value", { enumerable: true, get: () => "unstable" });
  assert.throws(() => canonicalizeSourcePayload(accessor), /data values/);
});
test("fingerprint is deterministic across object insertion order", () => {
  assert.equal(fingerprint, fingerprintSourceRecord("mapping-v1", { labels: ["product", "internal"], status: "active", name: "AI Company OS" }));
});
test("mapping contract version participates in the fingerprint", () => {
  assert.notEqual(fingerprint, fingerprintSourceRecord("mapping-v2", payload));
});
test("same source identity and fingerprint returns the committed outcome", () => {
  const result = decideImportReplay({ identity, sourceFingerprint: fingerprint, idempotencyKey: "retry-with-new-key", existingByIdentity: existing });
  assert.equal(result.kind, "replay");
  if (result.kind === "replay") { assert.equal(result.matchedBy, "source_identity"); assert.equal(result.existing.targetRecordId, "cloud-project-1"); }
});
test("same idempotency key and exact payload returns the original outcome", () => {
  const result = decideImportReplay({ identity, sourceFingerprint: fingerprint, idempotencyKey: "request-1", existingByIdempotencyKey: existing });
  assert.equal(result.kind, "replay");
  if (result.kind === "replay") assert.equal(result.matchedBy, "idempotency_key");
});
test("changed source content under an existing identity requires conflict review", () => {
  const changed = fingerprintSourceRecord("mapping-v1", { ...payload, name: "Changed" });
  const result = decideImportReplay({ identity, sourceFingerprint: changed, idempotencyKey: "request-2", existingByIdentity: existing });
  assert.equal(result.kind, "conflict");
  if (result.kind === "conflict") assert.equal(result.code, "source_content_changed");
});
test("reusing an idempotency key for another source identity is rejected", () => {
  const result = decideImportReplay({ identity: { ...identity, sourceRecordId: "another-record" }, sourceFingerprint: fingerprint, idempotencyKey: "request-1", existingByIdempotencyKey: existing });
  assert.equal(result.kind, "conflict");
  if (result.kind === "conflict") assert.equal(result.code, "idempotency_key_reused");
});
test("reusing an idempotency key with changed content is rejected", () => {
  const changed = fingerprintSourceRecord("mapping-v1", { ...payload, status: "paused" });
  const result = decideImportReplay({ identity, sourceFingerprint: changed, idempotencyKey: "request-1", existingByIdempotencyKey: existing });
  assert.equal(result.kind, "conflict");
  if (result.kind === "conflict") assert.equal(result.code, "idempotency_key_reused");
});
test("inconsistent identity and request-key lookups fail closed", () => {
  const other = { ...existing, ledgerId: "ledger-2", sourceRecordId: "different-record", idempotencyKey: "request-2" };
  const result = decideImportReplay({ identity, sourceFingerprint: fingerprint, idempotencyKey: "request-1", existingByIdentity: existing, existingByIdempotencyKey: other });
  assert.equal(result.kind, "conflict");
  if (result.kind === "conflict") assert.equal(result.code, "ledger_identity_mismatch");
});
test("missing or malformed server fingerprint fails closed", () => {
  assert.throws(() => decideImportReplay({ identity, sourceFingerprint: "client-hash", idempotencyKey: "request-3" }), /server-computed/);
});
test("a previously unseen source identity and request key is eligible for insertion", () => {
  assert.deepEqual(decideImportReplay({ identity, sourceFingerprint: fingerprint, idempotencyKey: "request-new" }), { kind: "new" });
});
