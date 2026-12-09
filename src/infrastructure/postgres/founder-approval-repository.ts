import { createHash } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { canonicalizeSourcePayload } from "../../domain/source-import-identity.ts";
import {
  transitionFounderApproval,
  type FounderApprovalCommand,
  type FounderApprovalEventRecord,
  type FounderApprovalInboxItem,
  type FounderApprovalPayloadSnapshot,
  type FounderApprovalRequest,
  type FounderApprovalState,
  type FounderApprovalTransitionResult,
} from "../../domain/founder-approval.ts";
import type { FounderWorkspaceContext } from "../../domain/founder-workspace.ts";
import type { FounderApprovalRepositoryPort } from "../../application/approvals/founder-approval-service.ts";
import { withFounderWorkspaceTransaction } from "./founder-workspace-transaction.ts";

interface ApprovalRow {
  readonly id: string; readonly workspaceId: string; readonly requesterActorId: string;
  readonly state: string; readonly version: number | string;
  readonly actionType: string | null; readonly targetResourceType: string | null; readonly targetResourceId: string | null;
  readonly payloadHash: string | null; readonly policyVersion: string | null; readonly expiresAt: Date | string | null;
  readonly decisionOutcome: string | null; readonly decidedByActorId: string | null; readonly decidedAt: Date | string | null;
  readonly decisionReason: string | null; readonly decisionFindings: unknown;
  readonly revokedByActorId: string | null; readonly revocationReason: string | null;
  readonly expiredAt: Date | string | null; readonly consumedByActorId: string | null; readonly consumedAt: Date | string | null;
  readonly createdAt: Date | string; readonly updatedAt: Date | string;
}
interface ApprovalSnapshotRow {
  readonly action_type: string; readonly target_resource_type: string; readonly target_resource_id: string;
  readonly payload_hash: string; readonly preview_hash: string | null; readonly payload_snapshot: string;
}
interface ApprovalEventRow {
  readonly id: string; readonly approvalRequestId: string; readonly fromState: string; readonly toState: string;
  readonly actorId: string; readonly actorKind: string; readonly previousVersion: number; readonly newVersion: number;
  readonly reason: string; readonly eventPayload: unknown; readonly occurredAt: Date | string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA256 = /^sha256:[a-f0-9]{64}$/;
const STATES = new Set<FounderApprovalState>(["draft", "requested", "approved", "rejected", "changes_requested", "expired", "revoked", "consumed"]);

const RETURNING = [
  "id", 'workspace_id AS "workspaceId"', 'requester_actor_id AS "requesterActorId"', "state", "version",
  'action_type AS "actionType"', 'target_resource_type AS "targetResourceType"',
  'target_resource_id AS "targetResourceId"', 'payload_hash AS "payloadHash"',
  'policy_version AS "policyVersion"', 'expires_at AS "expiresAt"',
  'decision_outcome AS "decisionOutcome"', 'decided_by_actor_id AS "decidedByActorId"',
  'decided_at AS "decidedAt"', 'decision_reason AS "decisionReason"',
  'decision_findings AS "decisionFindings"', 'revoked_by_actor_id AS "revokedByActorId"',
  'revocation_reason AS "revocationReason"', 'expired_at AS "expiredAt"',
  'consumed_by_actor_id AS "consumedByActorId"', 'consumed_at AS "consumedAt"',
  'created_at AS "createdAt"', 'updated_at AS "updatedAt"',
].join(", ");

const QUALIFIED_RETURNING = [
  "approval.id", 'approval.workspace_id AS "workspaceId"', 'approval.requester_actor_id AS "requesterActorId"',
  "approval.state", "approval.version", 'approval.action_type AS "actionType"',
  'approval.target_resource_type AS "targetResourceType"', 'approval.target_resource_id AS "targetResourceId"',
  'approval.payload_hash AS "payloadHash"', 'approval.policy_version AS "policyVersion"',
  'approval.expires_at AS "expiresAt"', 'approval.decision_outcome AS "decisionOutcome"',
  'approval.decided_by_actor_id AS "decidedByActorId"', 'approval.decided_at AS "decidedAt"',
  'approval.decision_reason AS "decisionReason"', 'approval.decision_findings AS "decisionFindings"',
  'approval.revoked_by_actor_id AS "revokedByActorId"', 'approval.revocation_reason AS "revocationReason"',
  'approval.expired_at AS "expiredAt"', 'approval.consumed_by_actor_id AS "consumedByActorId"',
  'approval.consumed_at AS "consumedAt"', 'approval.created_at AS "createdAt"', 'approval.updated_at AS "updatedAt"',
].join(", ");

function timestamp(value: Date | string, label: string): string {
  const parsed = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new Error("PostgreSQL returned an invalid Founder approval " + label + " timestamp.");
  return parsed.toISOString();
}
function nullableTimestamp(value: Date | string | null, label: string): string | null {
  return value === null ? null : timestamp(value, label);
}
function parseJsonObject(value: unknown, label: string): Record<string, unknown> {
  let parsed = value;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed); } catch { throw new Error("PostgreSQL returned invalid Founder approval " + label + " JSON."); }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("PostgreSQL returned invalid Founder approval " + label + ".");
  return parsed as Record<string, unknown>;
}
function toApproval(row: ApprovalRow): FounderApprovalRequest {
  if (!STATES.has(row.state as FounderApprovalState)) throw new Error("PostgreSQL returned an unknown Founder approval state.");
  let target: FounderApprovalRequest["target"] = null;
  if (row.actionType !== null) {
    if (!row.targetResourceType || !row.targetResourceId) throw new Error("PostgreSQL returned an incomplete Founder approval target.");
    target = { resourceType: row.targetResourceType, resourceId: row.targetResourceId };
  }
  let decision: FounderApprovalRequest["decision"] = null;
  if (row.decisionOutcome !== null) {
    if (!["approved", "rejected", "changes_requested"].includes(row.decisionOutcome) ||
        !row.decidedByActorId || !row.decidedAt || !Array.isArray(row.decisionFindings) ||
        row.decisionFindings.some(finding => typeof finding !== "string")) {
      throw new Error("PostgreSQL returned incomplete Founder approval decision evidence.");
    }
    decision = {
      outcome: row.decisionOutcome as "approved" | "rejected" | "changes_requested",
      decidedByActorId: row.decidedByActorId,
      decidedAt: timestamp(row.decidedAt, "decision"),
      payloadHash: row.payloadHash ?? "",
      reason: row.decisionReason,
      findings: row.decisionFindings as string[],
    };
  }
  return {
    id: row.id, workspaceId: row.workspaceId, requesterActorId: row.requesterActorId,
    state: row.state as FounderApprovalState, version: Number(row.version),
    actionType: row.actionType, target, payloadHash: row.payloadHash, policyVersion: row.policyVersion,
    expiresAt: nullableTimestamp(row.expiresAt, "expiry"), decision,
    revokedByActorId: row.revokedByActorId, revocationReason: row.revocationReason,
    expiredAt: nullableTimestamp(row.expiredAt, "expiry event"),
    consumedByActorId: row.consumedByActorId, consumedAt: nullableTimestamp(row.consumedAt, "consumption"),
    createdAt: timestamp(row.createdAt, "creation"), updatedAt: timestamp(row.updatedAt, "update"),
  };
}
function toSnapshot(row: ApprovalSnapshotRow | null): FounderApprovalPayloadSnapshot | null {
  return row ? {
    actionType: row.action_type,
    target: { resourceType: row.target_resource_type, resourceId: row.target_resource_id },
    payloadHash: row.payload_hash, previewHash: row.preview_hash, payloadSnapshot: row.payload_snapshot,
  } : null;
}
function validateSnapshot(
  command: Extract<FounderApprovalCommand, { type: "request" }>,
  snapshot: FounderApprovalPayloadSnapshot | undefined,
): FounderApprovalPayloadSnapshot {
  if (!snapshot) throw new TypeError("A canonical immutable Founder approval payload snapshot is required.");
  if (
    snapshot.actionType !== command.actionType ||
    snapshot.target?.resourceType !== command.target.resourceType ||
    snapshot.target?.resourceId !== command.target.resourceId ||
    snapshot.payloadHash !== command.payloadHash ||
    !SHA256.test(snapshot.payloadHash)
  ) throw new TypeError("Founder approval snapshot must exactly match the requested action, target and SHA-256 digest.");
  if (snapshot.previewHash !== null && !SHA256.test(snapshot.previewHash)) throw new TypeError("Founder approval preview hash must be a SHA-256 digest or null.");
  if (typeof snapshot.payloadSnapshot !== "string" || snapshot.payloadSnapshot.length < 2 || snapshot.payloadSnapshot.length > 2_000_000) {
    throw new TypeError("Founder approval snapshot must contain bounded canonical JSON text.");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(snapshot.payloadSnapshot); } catch { throw new TypeError("Founder approval snapshot must contain valid JSON."); }
  if (canonicalizeSourcePayload(parsed) !== snapshot.payloadSnapshot) throw new TypeError("Founder approval snapshot JSON must use canonical serialization.");
  const computedHash = "sha256:" + createHash("sha256").update(snapshot.payloadSnapshot, "utf8").digest("hex");
  if (computedHash !== snapshot.payloadHash) throw new TypeError("Founder approval payload hash must be computed server-side from the canonical immutable snapshot.");
  return snapshot;
}
function toEvent(row: ApprovalEventRow): FounderApprovalEventRecord {
  if (!STATES.has(row.fromState as FounderApprovalState) || !STATES.has(row.toState as FounderApprovalState) ||
      !["founder", "ai_employee", "system"].includes(row.actorKind)) {
    throw new Error("PostgreSQL returned an invalid Founder approval event state or actor kind.");
  }
  return {
    id: row.id, approvalRequestId: row.approvalRequestId,
    fromState: row.fromState as FounderApprovalState, toState: row.toState as FounderApprovalState,
    actorId: row.actorId, actorKind: row.actorKind as "founder" | "ai_employee" | "system",
    previousVersion: Number(row.previousVersion), newVersion: Number(row.newVersion),
    reason: row.reason, eventPayload: parseJsonObject(row.eventPayload, "event payload"),
    occurredAt: timestamp(row.occurredAt, "event"),
  };
}

export class PostgresFounderApprovalRepository implements FounderApprovalRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;
  constructor(pool: Pick<Pool, "connect">) { this.pool = pool; }

  async createDraft(input: { readonly id: string; readonly context: FounderWorkspaceContext; readonly createdAt: string }): Promise<FounderApprovalRequest> {
    this.assertContext(input.context);
    if (!UUID.test(input.id) || !Number.isFinite(Date.parse(input.createdAt))) throw new TypeError("Founder approval ID and valid creation timestamp are required.");
    return withFounderWorkspaceTransaction(this.pool, input.context, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<ApprovalRow>(
        "INSERT INTO company_os.approval_requests (workspace_id, id, requester_actor_id, created_at, updated_at) " +
        "VALUES ($1::uuid, $2::uuid, $3::uuid, $4::timestamptz, $4::timestamptz) RETURNING " + RETURNING,
        [input.context.workspaceId, input.id, input.context.actorId, input.createdAt],
      );
      if (!result.rows[0]) throw new Error("Founder approval draft insert returned no row.");
      return toApproval(result.rows[0]);
    });
  }

  async get(context: FounderWorkspaceContext, approvalId: string): Promise<FounderApprovalInboxItem | null> {
    this.assertContext(context);
    if (!UUID.test(approvalId)) throw new TypeError("Founder approval ID must be a UUID.");
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<ApprovalRow & { snapshotRow: ApprovalSnapshotRow | null }>(
        "SELECT " + QUALIFIED_RETURNING + ", " +
        "(SELECT to_jsonb(snapshot) FROM company_os.approval_payload_snapshots AS snapshot " +
        "WHERE snapshot.workspace_id = approval.workspace_id AND snapshot.approval_request_id = approval.id) AS \"snapshotRow\" " +
        "FROM company_os.approval_requests AS approval WHERE approval.workspace_id = $1::uuid AND approval.id = $2::uuid",
        [context.workspaceId, approvalId],
      );
      const row = result.rows[0];
      return row ? { approval: toApproval(row), snapshot: toSnapshot(row.snapshotRow) } : null;
    }, { readOnly: true });
  }

  async list(context: FounderWorkspaceContext, options: { readonly limit: number; readonly offset: number; readonly state?: FounderApprovalState }) {
    this.assertFounder(context);
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const countClause = options.state ? " AND state = $2" : "";
      const countParams = options.state ? [context.workspaceId, options.state] : [context.workspaceId];
      const count = await client.query<{ total: string | number }>(
        "SELECT count(*)::bigint AS total FROM company_os.approval_requests WHERE workspace_id = $1::uuid" + countClause,
        countParams,
      );
      const filter = options.state ? " AND approval.state = $2" : "";
      const limitIndex = options.state ? 3 : 2;
      const offsetIndex = options.state ? 4 : 3;
      const params: unknown[] = options.state
        ? [context.workspaceId, options.state, options.limit, options.offset]
        : [context.workspaceId, options.limit, options.offset];
      const rows = await client.query<ApprovalRow & { snapshotRow: ApprovalSnapshotRow | null }>(
        "SELECT " + QUALIFIED_RETURNING + ", " +
        "(SELECT to_jsonb(snapshot) FROM company_os.approval_payload_snapshots AS snapshot " +
        "WHERE snapshot.workspace_id = approval.workspace_id AND snapshot.approval_request_id = approval.id) AS \"snapshotRow\" " +
        "FROM company_os.approval_requests AS approval WHERE approval.workspace_id = $1::uuid" + filter +
        " ORDER BY approval.created_at DESC, approval.id LIMIT " + limitIndex + " OFFSET " + offsetIndex,
        params,
      );
      return {
        items: rows.rows.map(row => ({ approval: toApproval(row), snapshot: toSnapshot(row.snapshotRow) })),
        total: Number(count.rows[0]?.total ?? 0), limit: options.limit, offset: options.offset,
      };
    }, { isolationLevel: "repeatable read", readOnly: true });
  }

  async events(context: FounderWorkspaceContext, approvalId: string): Promise<readonly FounderApprovalEventRecord[] | null> {
    this.assertFounder(context);
    if (!UUID.test(approvalId)) throw new TypeError("Founder approval ID must be a UUID.");
    return withFounderWorkspaceTransaction(this.pool, context, async (client: Pick<PoolClient, "query">) => {
      const exists = await client.query(
        "SELECT 1 FROM company_os.approval_requests WHERE workspace_id = $1::uuid AND id = $2::uuid",
        [context.workspaceId, approvalId],
      );
      if (!exists.rows[0]) return null;
      const result = await client.query<ApprovalEventRow>(
        "SELECT id, approval_request_id AS \"approvalRequestId\", from_state AS \"fromState\", " +
        "to_state AS \"toState\", actor_id AS \"actorId\", actor_kind AS \"actorKind\", " +
        "previous_version AS \"previousVersion\", new_version AS \"newVersion\", reason, " +
        "event_payload AS \"eventPayload\", occurred_at AS \"occurredAt\" " +
        "FROM company_os.approval_events WHERE workspace_id = $1::uuid AND approval_request_id = $2::uuid ORDER BY new_version ASC",
        [context.workspaceId, approvalId],
      );
      return result.rows.map(toEvent);
    }, { readOnly: true });
  }

  async transition(input: {
    readonly context: FounderWorkspaceContext;
    readonly approvalId: string;
    readonly command: FounderApprovalCommand;
    readonly expectedVersion: number;
    readonly occurredAt: string;
    readonly snapshot?: FounderApprovalPayloadSnapshot;
  }): Promise<FounderApprovalTransitionResult | null> {
    this.assertContext(input.context);
    if (!UUID.test(input.approvalId)) throw new TypeError("Founder approval ID must be a UUID.");
    return withFounderWorkspaceTransaction(this.pool, input.context, async (client: Pick<PoolClient, "query">) => {
      const selected = await client.query<ApprovalRow>(
        "SELECT " + RETURNING + " FROM company_os.approval_requests " +
        "WHERE workspace_id = $1::uuid AND id = $2::uuid FOR UPDATE",
        [input.context.workspaceId, input.approvalId],
      );
      const row = selected.rows[0];
      if (!row) return null;
      const current = toApproval(row);
      const result = transitionFounderApproval(current, input.command, {
        workspaceId: input.context.workspaceId, actorId: input.context.actorId,
        actorKind: input.context.actorKind, expectedVersion: input.expectedVersion, occurredAt: input.occurredAt,
      });
      if (!result.ok) return result;

      if (input.command.type === "request") {
        const snapshot = validateSnapshot(input.command, input.snapshot);
        await client.query(
          "INSERT INTO company_os.approval_payload_snapshots " +
          "(workspace_id, approval_request_id, action_type, target_resource_type, target_resource_id, payload_hash, preview_hash, payload_snapshot) " +
          "VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)",
          [input.context.workspaceId,input.approvalId,snapshot.actionType,snapshot.target.resourceType,snapshot.target.resourceId,snapshot.payloadHash,snapshot.previewHash,snapshot.payloadSnapshot],
        );
      } else if (input.snapshot !== undefined) {
        throw new TypeError("Approval payload snapshots may only be supplied when submitting a request.");
      }

      const next = result.approval;
      const updated = await client.query<ApprovalRow>(
        "UPDATE company_os.approval_requests SET " +
        "state=$3, version=$4, action_type=$5, target_resource_type=$6, target_resource_id=$7, " +
        "payload_hash=$8, policy_version=$9, expires_at=$10, decision_outcome=$11, " +
        "decided_by_actor_id=$12::uuid, decided_at=$13, decision_reason=$14, decision_findings=$15::jsonb, " +
        "revoked_by_actor_id=$16::uuid, revocation_reason=$17, expired_at=$18, " +
        "consumed_by_actor_id=$19::uuid, consumed_at=$20, updated_at=$21 " +
        "WHERE workspace_id=$1::uuid AND id=$2::uuid AND version=$22 RETURNING " + RETURNING,
        [
          input.context.workspaceId,input.approvalId,next.state,next.version,next.actionType,
          next.target?.resourceType ?? null,next.target?.resourceId ?? null,next.payloadHash,next.policyVersion,
          next.expiresAt,next.decision?.outcome ?? null,next.decision?.decidedByActorId ?? null,
          next.decision?.decidedAt ?? null,next.decision?.reason ?? null,
          next.decision ? JSON.stringify(next.decision.findings) : null,next.revokedByActorId,next.revocationReason,
          next.expiredAt,next.consumedByActorId,next.consumedAt,next.updatedAt,current.version,
        ],
      );
      if (!updated.rows[0]) throw new Error("Founder approval version changed while the row was locked.");

      await client.query(
        "INSERT INTO company_os.approval_events " +
        "(workspace_id, approval_request_id, from_state, to_state, actor_id, actor_kind, previous_version, new_version, reason, event_payload, occurred_at) " +
        "VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,$6,$7,$8,$9,$10::jsonb,$11::timestamptz)",
        [
          input.context.workspaceId,input.approvalId,result.event.from,result.event.to,input.context.actorId,
          input.context.actorKind,result.event.previousVersion,result.event.newVersion,result.event.reason,
          JSON.stringify(input.command.type === "consume"
            ? {
                commandType: input.command.type,
                actionType: input.command.actionType,
                target: input.command.target,
                payloadHash: input.command.payloadHash,
              }
            : { commandType: input.command.type }),result.event.occurredAt,
        ],
      );
      return result;
    });
  }

  private assertContext(context: FounderWorkspaceContext): void {
    if (!context || !UUID.test(context.workspaceId) || !UUID.test(context.actorId) ||
        !["founder", "ai_employee", "system"].includes(context.actorKind)) {
      throw new TypeError("A valid server-derived Founder workspace actor context is required.");
    }
  }

  private assertFounder(context: FounderWorkspaceContext): void {
    this.assertContext(context);
    if (context.actorKind !== "founder") throw new Error("Only the Founder actor may read the approval inbox.");
  }
}
