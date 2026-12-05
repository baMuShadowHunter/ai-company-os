import type { Pool, PoolClient } from "pg";
import { validateSourceRecordIdentity, type ExistingImportRecord, type SourceRecordIdentity } from "../../domain/source-import-identity.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
interface LedgerRow {
  readonly id: string; readonly organizationId: string; readonly sourceWorkspaceId: string;
  readonly sourceRecordKind: string; readonly sourceRecordId: string; readonly idempotencyKey: string;
  readonly sourceFingerprint: string; readonly outcome: string;
  readonly targetProjectId: string | null; readonly targetTaskId: string | null;
  readonly committedAt: Date | string;
}
export interface ImportLedgerMatches {
  readonly existingByIdentity: ExistingImportRecord | null;
  readonly existingByIdempotencyKey: ExistingImportRecord | null;
}
function toExisting(row: LedgerRow): ExistingImportRecord {
  if (row.sourceRecordKind !== "project" && row.sourceRecordKind !== "task") throw new Error("Import ledger returned an unknown source record kind.");
  if (row.outcome !== "created" && row.outcome !== "reused" && row.outcome !== "skipped") throw new Error("Import ledger returned an unknown outcome.");
  const targetRecordId = row.sourceRecordKind === "project" ? row.targetProjectId : row.targetTaskId;
  const oppositeTargetId = row.sourceRecordKind === "project" ? row.targetTaskId : row.targetProjectId;
  if (oppositeTargetId !== null || ((row.outcome === "skipped") !== (targetRecordId === null))) {
    throw new Error("Import ledger returned inconsistent source, outcome and target identity.");
  }
  const committedAt = row.committedAt instanceof Date ? row.committedAt : new Date(row.committedAt);
  if (!Number.isFinite(committedAt.getTime())) throw new Error("Import ledger returned an invalid committed timestamp.");
  return {
    ledgerId: row.id,
    identity: { organizationId: row.organizationId, sourceWorkspaceId: row.sourceWorkspaceId, sourceRecordKind: row.sourceRecordKind, sourceRecordId: row.sourceRecordId },
    sourceFingerprint: row.sourceFingerprint,
    idempotencyKey: row.idempotencyKey,
    targetRecordId,
    outcome: row.outcome,
    committedAt: committedAt.toISOString(),
  };
}
/**
 * Read-only ledger reconciliation. It is safe after an unknown COMMIT response:
 * callers decide replay/conflict with decideImportReplay and never blindly replay a create.
 */
export class PostgresWorkspaceImportLedgerRepository {
  private readonly pool: Pick<Pool, "connect">;
  constructor(pool: Pick<Pool, "connect">) { this.pool = pool; }

  async findMatches(input: {
    readonly organizationId: string;
    readonly identity: SourceRecordIdentity;
    readonly idempotencyKey: string;
  }): Promise<ImportLedgerMatches> {
    const identity = validateSourceRecordIdentity(input.identity);
    if (!UUID.test(input.organizationId) || identity.organizationId !== input.organizationId.toLowerCase()) {
      throw new TypeError("Import ledger lookup must use the authenticated source organization.");
    }
    if (typeof input.idempotencyKey !== "string" || !input.idempotencyKey.trim() ||
        input.idempotencyKey !== input.idempotencyKey.trim() || input.idempotencyKey.length > 200) {
      throw new TypeError("A bounded, trimmed organization idempotency key is required.");
    }
    return withTenantTransaction(this.pool, input.organizationId, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<LedgerRow>(
        `SELECT id, organization_id AS "organizationId", source_workspace_id AS "sourceWorkspaceId",
          source_record_kind AS "sourceRecordKind", source_record_id AS "sourceRecordId",
          idempotency_key AS "idempotencyKey", source_fingerprint AS "sourceFingerprint",
          outcome, target_project_id AS "targetProjectId", target_task_id AS "targetTaskId",
          committed_at AS "committedAt"
         FROM public.workspace_import_ledger
         WHERE organization_id=$1::uuid
           AND ((source_workspace_id=$2 AND source_record_kind=$3 AND source_record_id=$4)
             OR idempotency_key=$5)`,
        [input.organizationId, identity.sourceWorkspaceId, identity.sourceRecordKind, identity.sourceRecordId, input.idempotencyKey],
      );
      let existingByIdentity: ExistingImportRecord | null = null;
      let existingByIdempotencyKey: ExistingImportRecord | null = null;
      for (const row of result.rows) {
        const existing = toExisting(row);
        if (existing.identity.sourceWorkspaceId === identity.sourceWorkspaceId &&
            existing.identity.sourceRecordKind === identity.sourceRecordKind &&
            existing.identity.sourceRecordId === identity.sourceRecordId) {
          if (existingByIdentity) throw new Error("Import ledger violated its unique source identity constraint.");
          existingByIdentity = existing;
        }
        if (existing.idempotencyKey === input.idempotencyKey) {
          if (existingByIdempotencyKey) throw new Error("Import ledger violated its unique idempotency key constraint.");
          existingByIdempotencyKey = existing;
        }
      }
      return { existingByIdentity, existingByIdempotencyKey };
    }, { isolationLevel: "repeatable read", readOnly: true });
  }
}
