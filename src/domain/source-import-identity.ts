import { createHash } from "node:crypto";

export type SourceRecordKind = "project" | "task";
export interface SourceRecordIdentity {
  readonly organizationId: string;
  readonly sourceWorkspaceId: string;
  readonly sourceRecordKind: SourceRecordKind;
  readonly sourceRecordId: string;
}
export interface ExistingImportRecord {
  readonly ledgerId: string;
  readonly identity: SourceRecordIdentity;
  readonly sourceFingerprint: string;
  readonly idempotencyKey: string;
  readonly targetRecordId: string | null;
  readonly outcome: "created" | "reused" | "skipped";
  readonly committedAt: string;
}
export type ImportReplayDecision =
  | { readonly kind: "new" }
  | { readonly kind: "replay"; readonly matchedBy: "source_identity" | "idempotency_key"; readonly existing: ExistingImportRecord }
  | { readonly kind: "conflict"; readonly code: "idempotency_key_reused" | "source_content_changed" | "ledger_identity_mismatch"; readonly message: string };

const ORGANIZATION_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FINGERPRINT = /^sha256:[a-f0-9]{64}$/;
function nonBlank(value: unknown): value is string { return typeof value === "string" && value.trim().length > 0; }
function boundedIdentifier(value: unknown, label: string): asserts value is string {
  if (!nonBlank(value) || value.length > 200 || value !== value.trim()) throw new TypeError(`${label} must be non-empty, trimmed text of at most 200 characters.`);
}
export function validateSourceRecordIdentity(identity: SourceRecordIdentity): SourceRecordIdentity {
  if (!identity || typeof identity !== "object") throw new TypeError("A source-record identity is required.");
  if (!nonBlank(identity.organizationId) || !ORGANIZATION_UUID.test(identity.organizationId)) throw new TypeError("A valid organization UUID is required.");
  boundedIdentifier(identity.sourceWorkspaceId, "Source workspace ID");
  boundedIdentifier(identity.sourceRecordId, "Source record ID");
  if (identity.sourceRecordKind !== "project" && identity.sourceRecordKind !== "task") throw new TypeError("Source record kind must be project or task.");
  return Object.freeze({ organizationId: identity.organizationId.toLowerCase(), sourceWorkspaceId: identity.sourceWorkspaceId, sourceRecordKind: identity.sourceRecordKind, sourceRecordId: identity.sourceRecordId });
}
function canonicalJson(value: unknown, ancestors: WeakSet<object>): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Source payload numbers must be finite.");
    return JSON.stringify(value);
  }
  if (typeof value !== "object") throw new TypeError("Source payload must contain only JSON-compatible values.");
  if (ancestors.has(value)) throw new TypeError("Source payload must not contain cycles.");
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const ownKeys = Reflect.ownKeys(value);
      if (ownKeys.some((key) => typeof key === "symbol")) throw new TypeError("Source payload arrays must not contain symbol properties.");
      if (ownKeys.length !== value.length + 1) throw new TypeError("Source payload arrays must be dense and contain no extra properties.");
      const items: string[] = [];
      for (let index = 0; index < value.length; index += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, index)) throw new TypeError("Source payload arrays must not contain holes.");
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError("Source payload arrays must contain enumerable data values only.");
        items.push(canonicalJson(descriptor.value, ancestors));
      }
      return `[${items.join(",")}]`;
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Source payload objects must be plain JSON objects.");
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key === "symbol")) throw new TypeError("Source payload objects must not contain symbol properties.");
    const entries = (ownKeys as string[]).sort().map((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) throw new TypeError("Source payload objects must contain enumerable data values only.");
      return `${JSON.stringify(key)}:${canonicalJson(descriptor.value, ancestors)}`;
    });
    return `{${entries.join(",")}}`;
  } finally { ancestors.delete(value); }
}
export function canonicalizeSourcePayload(payload: unknown): string { return canonicalJson(payload, new WeakSet<object>()); }
/** Compute on the server from loaded source data; never accept a browser fingerprint as evidence. */
export function fingerprintSourceRecord(mappingContractVersion: string, payload: unknown): string {
  boundedIdentifier(mappingContractVersion, "Mapping contract version");
  const canonical = canonicalizeSourcePayload({ mappingContractVersion, payload });
  return `sha256:${createHash("sha256").update(canonical, "utf8").digest("hex")}`;
}
function sameIdentity(left: SourceRecordIdentity, right: SourceRecordIdentity): boolean {
  return left.organizationId.toLowerCase() === right.organizationId.toLowerCase() &&
    left.sourceWorkspaceId === right.sourceWorkspaceId && left.sourceRecordKind === right.sourceRecordKind &&
    left.sourceRecordId === right.sourceRecordId;
}
function validFingerprint(value: unknown): value is string { return typeof value === "string" && FINGERPRINT.test(value); }
/** Pre-insert decision only. PostgreSQL unique constraints must arbitrate concurrent requests. */
export function decideImportReplay(input: {
  readonly identity: SourceRecordIdentity;
  readonly sourceFingerprint: string;
  readonly idempotencyKey: string;
  readonly existingByIdentity?: ExistingImportRecord | null;
  readonly existingByIdempotencyKey?: ExistingImportRecord | null;
}): ImportReplayDecision {
  const identity = validateSourceRecordIdentity(input.identity);
  if (!validFingerprint(input.sourceFingerprint)) throw new TypeError("A server-computed SHA-256 source fingerprint is required.");
  boundedIdentifier(input.idempotencyKey, "Idempotency key");
  const byKey = input.existingByIdempotencyKey ?? null;
  const byIdentity = input.existingByIdentity ?? null;
  if (byKey && byIdentity && byKey.ledgerId !== byIdentity.ledgerId) {
    return { kind: "conflict", code: "ledger_identity_mismatch", message: "The source-identity and idempotency-key lookups resolve to different ledger records; stop and reconcile ledger integrity before proceeding." };
  }
  if (byKey) {
    if (!sameIdentity(identity, byKey.identity) || input.sourceFingerprint !== byKey.sourceFingerprint) {
      return { kind: "conflict", code: "idempotency_key_reused", message: "This organization-scoped idempotency key is already bound to a different source payload." };
    }
    return { kind: "replay", matchedBy: "idempotency_key", existing: byKey };
  }
  if (byIdentity) {
    if (input.sourceFingerprint !== byIdentity.sourceFingerprint) {
      return { kind: "conflict", code: "source_content_changed", message: "This source identity was already imported with different content; create a new preview and require human conflict review." };
    }
    return { kind: "replay", matchedBy: "source_identity", existing: byIdentity };
  }
  return { kind: "new" };
}
