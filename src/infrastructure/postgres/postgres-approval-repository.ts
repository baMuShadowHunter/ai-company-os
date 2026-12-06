import type { Pool, PoolClient } from "pg";
import {
  createDraftApproval,
  transitionApproval,
  type ApprovalCommand,
  type ApprovalRequest,
  type ApprovalState,
  type ApprovalTransitionResult,
  type NewDraftApproval,
} from "../../domain/approval.ts";
import { canonicalizeSourcePayload } from "../../domain/source-import-identity.ts";
import type { ApprovalEventRecord, ApprovalInboxItem, ApprovalListOptions, ApprovalPayloadSnapshot, ApprovalTransitionInput, CreateApprovalRequestInput } from "../../application/approvals/approval-service.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";
import { TASK_READINESS_APPROVAL_ACTION, TaskReadinessApprovalAlreadyRequestedError } from "../../domain/task-readiness-approval.ts";
import { TaskReadinessApprovalConflictError } from "./task-repository.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ApprovalEventRow { readonly id: string; readonly approvalRequestId: string; readonly fromState: string; readonly toState: string; readonly actorPrincipalId: string | null; readonly actorKind: string; readonly previousVersion: number; readonly newVersion: number; readonly reason: string; readonly eventPayload: unknown; readonly occurredAt: Date | string; }
interface ApprovalSnapshotRow { readonly action_type: string; readonly target_resource_type: string; readonly target_resource_id: string; readonly payload_hash: string; readonly preview_hash: string | null; readonly payload_snapshot: string; }
export interface ApprovalRow {
  readonly id: string; readonly organizationId: string; readonly requesterPrincipalId: string;
  readonly state: string; readonly version: number; readonly actionType: string | null;
  readonly targetResourceType: string | null; readonly targetResourceId: string | null;
  readonly payloadHash: string | null; readonly policyVersion: string | null; readonly expiresAt: Date | string | null;
  readonly decisionOutcome: string | null; readonly decidedByPrincipalId: string | null;
  readonly decidedAt: Date | string | null; readonly decisionReason: string | null;
  readonly decisionFindings: unknown; readonly revokedByPrincipalId: string | null;
  readonly revocationReason: string | null; readonly expiredAt: Date | string | null;
  readonly consumedByPrincipalId: string | null; readonly consumedAt: Date | string | null;
  readonly createdAt: Date | string; readonly updatedAt: Date | string;
}
function timestamp(value: Date | string, label: string): string {
  const parsed = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(parsed.getTime())) throw new Error(`PostgreSQL returned an invalid approval ${label} timestamp.`);
  return parsed.toISOString();
}
function nullableTimestamp(value: Date | string | null, label: string): string | null {
  return value === null ? null : timestamp(value, label);
}
function validState(value: string): value is ApprovalState {
  return ["draft","requested","approved","rejected","changes_requested","expired","revoked","consumed"].includes(value);
}
export function toApproval(row: ApprovalRow): ApprovalRequest {
  if (!validState(row.state)) throw new Error("PostgreSQL returned an unknown approval state.");
  const target = row.actionType === null ? null : {
    resourceType: row.targetResourceType ?? "",
    resourceId: row.targetResourceId ?? "",
  };
  let decision: ApprovalRequest["decision"] = null;
  if (row.decisionOutcome !== null) {
    if (row.decisionOutcome !== "approved" && row.decisionOutcome !== "rejected" && row.decisionOutcome !== "changes_requested") {
      throw new Error("PostgreSQL returned an unknown approval decision.");
    }
    if (!row.decidedByPrincipalId || !row.decidedAt || !Array.isArray(row.decisionFindings) ||
        row.decisionFindings.some((finding) => typeof finding !== "string")) {
      throw new Error("PostgreSQL returned incomplete approval decision evidence.");
    }
    decision = {
      outcome: row.decisionOutcome,
      decidedByPrincipalId: row.decidedByPrincipalId,
      decidedAt: timestamp(row.decidedAt, "decision"),
      payloadHash: row.payloadHash ?? "",
      reason: row.decisionReason,
      findings: row.decisionFindings as string[],
    };
  }
  return {
    id: row.id, organizationId: row.organizationId, requesterPrincipalId: row.requesterPrincipalId,
    state: row.state, version: row.version, actionType: row.actionType, target,
    payloadHash: row.payloadHash, policyVersion: row.policyVersion,
    expiresAt: nullableTimestamp(row.expiresAt, "expiry"), decision,
    revokedByPrincipalId: row.revokedByPrincipalId, revocationReason: row.revocationReason,
    expiredAt: nullableTimestamp(row.expiredAt, "expiry event"),
    consumedByPrincipalId: row.consumedByPrincipalId, consumedAt: nullableTimestamp(row.consumedAt, "consumption"),
    createdAt: timestamp(row.createdAt, "creation"), updatedAt: timestamp(row.updatedAt, "update"),
  };
}
export const APPROVAL_RETURNING_COLUMNS = `id, organization_id AS "organizationId", requester_principal_id AS "requesterPrincipalId",
 state, version, action_type AS "actionType", target_resource_type AS "targetResourceType",
 target_resource_id AS "targetResourceId", payload_hash AS "payloadHash", policy_version AS "policyVersion",
 expires_at AS "expiresAt", decision_outcome AS "decisionOutcome", decided_by_principal_id AS "decidedByPrincipalId",
 decided_at AS "decidedAt", decision_reason AS "decisionReason", decision_findings AS "decisionFindings",
 revoked_by_principal_id AS "revokedByPrincipalId", revocation_reason AS "revocationReason",
 expired_at AS "expiredAt", consumed_by_principal_id AS "consumedByPrincipalId",
 consumed_at AS "consumedAt", created_at AS "createdAt", updated_at AS "updatedAt"`;
const RETURNING = APPROVAL_RETURNING_COLUMNS;
function validateSnapshot(command: Extract<ApprovalCommand, { type: "request" }>, snapshot: ApprovalPayloadSnapshot | undefined): ApprovalPayloadSnapshot {
  if (!snapshot) throw new TypeError("A canonical immutable payload snapshot is required when requesting approval.");
  if (!snapshot || !snapshot.target || typeof snapshot.target.resourceType !== "string" || typeof snapshot.target.resourceId !== "string" ||
      snapshot.actionType !== command.actionType || snapshot.target.resourceType !== command.target.resourceType ||
      snapshot.target.resourceId !== command.target.resourceId || snapshot.payloadHash !== command.payloadHash ||
      !/^sha256:[a-f0-9]{64}$/.test(snapshot.payloadHash)) {
    throw new TypeError("Approval payload snapshot must exactly match the requested action, target and digest.");
  }
  if (snapshot.previewHash !== null && !/^sha256:[a-f0-9]{64}$/.test(snapshot.previewHash)) {
    throw new TypeError("Approval preview hash must be a SHA-256 digest or null.");
  }
  if (typeof snapshot.payloadSnapshot !== "string" || snapshot.payloadSnapshot.length < 2 || snapshot.payloadSnapshot.length > 2000000) {
    throw new TypeError("Approval snapshot must contain bounded canonical JSON text.");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(snapshot.payloadSnapshot); } catch { throw new TypeError("Approval snapshot must contain valid JSON."); }
  if (canonicalizeSourcePayload(parsed) !== snapshot.payloadSnapshot) {
    throw new TypeError("Approval snapshot JSON must use the canonical serialization format.");
  }
  return snapshot;
}
export class ApprovalVersionConflictError extends Error {
  constructor() { super("Approval version changed before the transition could be committed."); this.name = "ApprovalVersionConflictError"; }
}
const QUALIFIED_RETURNING = `r.id, r.organization_id AS "organizationId", r.requester_principal_id AS "requesterPrincipalId",
 r.state, r.version, r.action_type AS "actionType", r.target_resource_type AS "targetResourceType",
 r.target_resource_id AS "targetResourceId", r.payload_hash AS "payloadHash", r.policy_version AS "policyVersion",
 r.expires_at AS "expiresAt", r.decision_outcome AS "decisionOutcome", r.decided_by_principal_id AS "decidedByPrincipalId",
 r.decided_at AS "decidedAt", r.decision_reason AS "decisionReason", r.decision_findings AS "decisionFindings",
 r.revoked_by_principal_id AS "revokedByPrincipalId", r.revocation_reason AS "revocationReason",
 r.expired_at AS "expiredAt", r.consumed_by_principal_id AS "consumedByPrincipalId",
 r.consumed_at AS "consumedAt", r.created_at AS "createdAt", r.updated_at AS "updatedAt"`;

export interface TaskReadinessApprovalApplier {
  applyApprovedReadinessInTransaction(
    client: Pick<PoolClient, "query">,
    input: { readonly organizationId: string; readonly taskId: string; readonly actorPrincipalId: string; readonly expectedTaskVersion: number; readonly payloadHash: string; readonly payloadSnapshot: string; readonly occurredAt: string },
  ): Promise<{ readonly taskId: string; readonly planId: string; readonly workItemId: string; readonly previousVersion: number; readonly newVersion: number }>;
}
export class ApprovalTaskReadinessForbiddenError extends Error {
  constructor() { super("Only an active human executive with approval.decide permission can apply a high-risk task readiness decision."); this.name = "ApprovalTaskReadinessForbiddenError"; }
}
export class ApprovalTaskReadinessUnavailableError extends Error {
  constructor() { super("Task readiness approval cannot be applied because its atomic task transition handler is unavailable."); this.name = "ApprovalTaskReadinessUnavailableError"; }
}
export class PostgresApprovalRepository {
  private readonly pool: Pick<Pool, "connect">;
  private readonly taskReadinessApplier: TaskReadinessApprovalApplier | null;
  constructor(pool: Pick<Pool, "connect">, taskReadinessApplier?: TaskReadinessApprovalApplier | null) { this.pool = pool; this.taskReadinessApplier = taskReadinessApplier ?? null; }

  async createDraft(input: NewDraftApproval): Promise<ApprovalRequest> {
    if (!UUID.test(input.organizationId) || !UUID.test(input.requesterPrincipalId) || !UUID.test(input.id)) {
      throw new TypeError("Approval, organization and requester IDs must be UUIDs.");
    }
    return withTenantTransaction(this.pool, input.organizationId, async (client: Pick<PoolClient, "query">) => {
      const result = await client.query<ApprovalRow>(
        `INSERT INTO public.approval_requests (id, organization_id, requester_principal_id, created_at, updated_at)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$4::timestamptz) RETURNING ${RETURNING}`,
        [input.id,input.organizationId,input.requesterPrincipalId,input.createdAt],
      );
      const row = result.rows[0];
      if (!row) throw new Error("Approval draft insert returned no row.");
      return toApproval(row);
    });
  }

  async createRequested(input: CreateApprovalRequestInput): Promise<ApprovalTransitionResult> {
    if (!UUID.test(input.draft.organizationId) || !UUID.test(input.draft.requesterPrincipalId) ||
        !UUID.test(input.draft.id) || !UUID.test(input.context.actorPrincipalId) ||
        input.draft.requesterPrincipalId !== input.context.actorPrincipalId || input.context.expectedVersion !== 0) {
      throw new TypeError("Atomic approval request requires matching organization actor, valid IDs and initial version zero.");
    }
    const draft = createDraftApproval(input.draft);
    const result = transitionApproval(draft, input.command, input.context);
    if (!result.ok) return result;
    const snapshot = validateSnapshot(input.command, input.snapshot);
    return withTenantTransaction(this.pool, input.draft.organizationId, async (client: Pick<PoolClient, "query">) => {
      if (snapshot.actionType === TASK_READINESS_APPROVAL_ACTION) {
        const lockKey = input.draft.organizationId + ":task.ready:" + snapshot.target.resourceId;
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [lockKey]);
        const existing = await client.query<{ id: string; payloadHash: string }>(
          `SELECT id,payload_hash AS "payloadHash" FROM public.approval_requests
           WHERE organization_id=$1::uuid AND action_type=$2 AND target_resource_type='task'
             AND target_resource_id=$3 AND state='requested' AND expires_at>now()
           ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE`,
          [input.draft.organizationId,TASK_READINESS_APPROVAL_ACTION,snapshot.target.resourceId],
        );
        if (existing.rows[0]) {
          if (existing.rows[0].payloadHash === snapshot.payloadHash) throw new TaskReadinessApprovalAlreadyRequestedError(existing.rows[0].id);
          throw new TaskReadinessApprovalConflictError("A different task readiness snapshot is already awaiting a CEO decision.");
        }
      }
      await client.query(
        `INSERT INTO public.approval_requests (id, organization_id, requester_principal_id, created_at, updated_at)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::timestamptz,$4::timestamptz)`,
        [input.draft.id, input.draft.organizationId, input.draft.requesterPrincipalId, input.draft.createdAt],
      );
      await client.query(
        `INSERT INTO public.approval_payload_snapshots
          (organization_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)`,
        [input.draft.organizationId,input.draft.id,snapshot.actionType,snapshot.target.resourceType,
          snapshot.target.resourceId,snapshot.payloadHash,snapshot.previewHash,snapshot.payloadSnapshot],
      );
      const next = result.approval;
      const updated = await client.query<ApprovalRow>(
        `UPDATE public.approval_requests SET
           state=$3,version=$4,action_type=$5,target_resource_type=$6,target_resource_id=$7,
           payload_hash=$8,policy_version=$9,expires_at=$10,decision_outcome=$11,
           decided_by_principal_id=$12,decided_at=$13,decision_reason=$14,decision_findings=$15::jsonb,
           revoked_by_principal_id=$16,revocation_reason=$17,expired_at=$18,
           consumed_by_principal_id=$19,consumed_at=$20,updated_at=$21
         WHERE organization_id=$1::uuid AND id=$2::uuid AND version=0
         RETURNING ${RETURNING}`,
        [input.draft.organizationId,input.draft.id,next.state,next.version,next.actionType,
          next.target?.resourceType ?? null,next.target?.resourceId ?? null,next.payloadHash,next.policyVersion,
          next.expiresAt,next.decision?.outcome ?? null,next.decision?.decidedByPrincipalId ?? null,
          next.decision?.decidedAt ?? null,next.decision?.reason ?? null,
          next.decision ? JSON.stringify(next.decision.findings) : null,next.revokedByPrincipalId,
          next.revocationReason,next.expiredAt,next.consumedByPrincipalId,next.consumedAt,next.updatedAt],
      );
      if (!updated.rows[0]) throw new ApprovalVersionConflictError();
      await client.query(
        `INSERT INTO public.approval_events
          (organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,
           previous_version,new_version,reason,event_payload,occurred_at)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,$6,$7,$8,$9,$10::jsonb,$11::timestamptz)`,
        [input.draft.organizationId,input.draft.id,result.event.from,result.event.to,
          input.context.actorPrincipalId,input.actorKind,result.event.previousVersion,result.event.newVersion,
          result.event.reason,JSON.stringify({ commandType: "request" }),result.event.occurredAt],
      );
      return { ok: true, approval: toApproval(updated.rows[0]), event: result.event };
    });
  }

  async events(organizationId: string, approvalRequestId: string): Promise<readonly ApprovalEventRecord[] | null> {
    if (!UUID.test(organizationId) || !UUID.test(approvalRequestId)) {
      throw new TypeError("Approval event history requires valid organization and request UUIDs.");
    }
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const exists = await client.query(
        "SELECT 1 FROM public.approval_requests WHERE organization_id=$1::uuid AND id=$2::uuid",
        [organizationId, approvalRequestId],
      );
      if (!exists.rows[0]) return null;
      const result = await client.query<ApprovalEventRow>(
        `SELECT id, approval_request_id AS "approvalRequestId", from_state AS "fromState",
          to_state AS "toState", actor_principal_id AS "actorPrincipalId", actor_kind AS "actorKind",
          previous_version AS "previousVersion", new_version AS "newVersion", reason,
          event_payload AS "eventPayload", occurred_at AS "occurredAt"
         FROM public.approval_events
         WHERE organization_id=$1::uuid AND approval_request_id=$2::uuid
         ORDER BY new_version ASC`,
        [organizationId, approvalRequestId],
      );
      return result.rows.map((row): ApprovalEventRecord => {
        if (!row.eventPayload || typeof row.eventPayload !== "object" || Array.isArray(row.eventPayload)) {
          throw new Error("PostgreSQL returned an invalid approval event payload.");
        }
        return {
          id: row.id, approvalRequestId: row.approvalRequestId, fromState: row.fromState, toState: row.toState,
          actorPrincipalId: row.actorPrincipalId, actorKind: row.actorKind,
          previousVersion: row.previousVersion, newVersion: row.newVersion, reason: row.reason,
          eventPayload: row.eventPayload as Record<string, unknown>, occurredAt: timestamp(row.occurredAt, "event"),
        };
      });
    });
  }

  async list(
    organizationId: string,
    options: ApprovalListOptions,
  ): Promise<{ readonly items: readonly ApprovalInboxItem[]; readonly total: number; readonly limit: number; readonly offset: number }> {
    if (!UUID.test(organizationId) || !Number.isSafeInteger(options.limit) || options.limit < 1 || options.limit > 100 ||
        !Number.isSafeInteger(options.offset) || options.offset < 0) {
      throw new TypeError("Approval inbox requires a valid organization and bounded pagination.");
    }
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const countState = options.state ? " AND state=$2" : "";
      const countParams = options.state ? [organizationId, options.state] : [organizationId];
      const count = await client.query<{ total: string | number }>(
        "SELECT count(*)::bigint AS total FROM public.approval_requests WHERE organization_id=$1::uuid" + countState,
        countParams,
      );
      const stateClause = options.state ? " AND r.state=$2" : "";
      const limitIndex = options.state ? 3 : 2;
      const offsetIndex = options.state ? 4 : 3;
      const values: unknown[] = options.state
        ? [organizationId, options.state, options.limit, options.offset]
        : [organizationId, options.limit, options.offset];
      const rows = await client.query<ApprovalRow & { snapshotRow: ApprovalSnapshotRow | null }>(
        `SELECT ${QUALIFIED_RETURNING},
          (SELECT to_jsonb(s) FROM public.approval_payload_snapshots s
           WHERE s.organization_id=r.organization_id AND s.approval_request_id=r.id) AS "snapshotRow"
         FROM public.approval_requests r
         WHERE r.organization_id=$1::uuid${stateClause}
         ORDER BY r.created_at DESC, r.id LIMIT ${limitIndex} OFFSET ${offsetIndex}`,
        values,
      );
      const items = rows.rows.map((row) => {
        const snapshotRow = row.snapshotRow;
        const snapshot: ApprovalPayloadSnapshot | null = snapshotRow ? {
          actionType: snapshotRow.action_type,
          target: { resourceType: snapshotRow.target_resource_type, resourceId: snapshotRow.target_resource_id },
          payloadHash: snapshotRow.payload_hash, previewHash: snapshotRow.preview_hash,
          payloadSnapshot: snapshotRow.payload_snapshot,
        } : null;
        return { approval: toApproval(row), snapshot };
      });
      return { items, total: Number(count.rows[0]?.total ?? 0), limit: options.limit, offset: options.offset };
    }, { isolationLevel: "repeatable read", readOnly: true });
  }

  async transition(input: ApprovalTransitionInput): Promise<ApprovalTransitionResult | null> {
    if (!UUID.test(input.organizationId) || !UUID.test(input.approvalRequestId) || !UUID.test(input.context.actorPrincipalId)) {
      throw new TypeError("Approval transition requires valid organization, request and actor UUIDs.");
    }
    return withTenantTransaction(this.pool, input.organizationId, async (client: Pick<PoolClient, "query">) => {
      const selected = await client.query<ApprovalRow>(
        `SELECT ${RETURNING} FROM public.approval_requests
          WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,
        [input.organizationId,input.approvalRequestId],
      );
      const currentRow = selected.rows[0];
      if (!currentRow) return null;
      const current = toApproval(currentRow);
      const result = transitionApproval(current,input.command,input.context);
      if (!result.ok) return result;

      let appliedTaskReadiness: { readonly taskId: string; readonly planId: string; readonly workItemId: string; readonly previousVersion: number; readonly newVersion: number } | null = null;
      if (input.command.type === "decide" && input.command.outcome === "approved" && current.actionType === TASK_READINESS_APPROVAL_ACTION) {
        if (input.actorKind !== "human" || !current.target || current.target.resourceType !== "task" || !current.payloadHash) {
          throw new ApprovalTaskReadinessForbiddenError();
        }
        const active = await client.query<{ authorized: boolean }>(
          "SELECT public.company_os_lock_active_tenant_principals($1::uuid,ARRAY[$2::uuid]) AS authorized",
          [input.organizationId,input.context.actorPrincipalId],
        );
        const executive = await client.query<{ id: string }>(
          `SELECT a.id
           FROM public.principal_role_assignments a
           JOIN public.principals p ON p.id=a.principal_id AND p.principal_kind='human'
           JOIN public.organization_roles r ON r.organization_id=a.organization_id AND r.id=a.role_id
           JOIN public.organization_role_permissions rp ON rp.organization_id=r.organization_id AND rp.role_id=r.id
           WHERE a.organization_id=$1::uuid AND a.principal_id=$2::uuid
             AND a.status='active' AND a.valid_from<=now() AND (a.valid_until IS NULL OR a.valid_until>now())
             AND r.status='active' AND r.role_level='executive' AND rp.permission_key='approval.decide'
           FOR SHARE OF a,r,rp`,
          [input.organizationId,input.context.actorPrincipalId],
        );
        if (active.rows[0]?.authorized !== true || !executive.rows[0]) throw new ApprovalTaskReadinessForbiddenError();
        if (!this.taskReadinessApplier) throw new ApprovalTaskReadinessUnavailableError();
        const snapshotResult = await client.query<ApprovalSnapshotRow>(
          `SELECT action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot
           FROM public.approval_payload_snapshots
           WHERE organization_id=$1::uuid AND approval_request_id=$2::uuid FOR SHARE`,
          [input.organizationId,input.approvalRequestId],
        );
        const snapshotRow = snapshotResult.rows[0];
        if (!snapshotRow || snapshotRow.action_type !== current.actionType ||
            snapshotRow.target_resource_type !== current.target.resourceType ||
            snapshotRow.target_resource_id !== current.target.resourceId ||
            snapshotRow.payload_hash !== current.payloadHash) {
          throw new TaskReadinessApprovalConflictError("The immutable approval snapshot no longer matches the request.");
        }
        let payload: unknown;
        try { payload = JSON.parse(snapshotRow.payload_snapshot); } catch { throw new TaskReadinessApprovalConflictError("The immutable task approval snapshot is not valid JSON."); }
        const payloadRecord = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : null;
        const taskSnapshot = payloadRecord?.task && typeof payloadRecord.task === "object" && !Array.isArray(payloadRecord.task)
          ? payloadRecord.task as Record<string, unknown> : null;
        if (!taskSnapshot || !Number.isSafeInteger(taskSnapshot.version)) {
          throw new TaskReadinessApprovalConflictError("The immutable task approval snapshot is missing its expected task version.");
        }
        appliedTaskReadiness = await this.taskReadinessApplier.applyApprovedReadinessInTransaction(client,{
          organizationId:input.organizationId,taskId:current.target.resourceId,actorPrincipalId:input.context.actorPrincipalId,
          expectedTaskVersion:taskSnapshot.version as number,payloadHash:current.payloadHash,
          payloadSnapshot:snapshotRow.payload_snapshot,occurredAt:result.event.occurredAt,
        });
      }

      let snapshot: ApprovalPayloadSnapshot | undefined;
      if (input.command.type === "request") {
        snapshot = validateSnapshot(input.command,input.snapshot);
        await client.query(
          `INSERT INTO public.approval_payload_snapshots
            (organization_id,approval_request_id,action_type,target_resource_type,target_resource_id,payload_hash,preview_hash,payload_snapshot)
           VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8)`,
          [input.organizationId,input.approvalRequestId,snapshot.actionType,snapshot.target.resourceType,
            snapshot.target.resourceId,snapshot.payloadHash,snapshot.previewHash,snapshot.payloadSnapshot],
        );
      } else if (input.snapshot !== undefined) {
        throw new TypeError("Payload snapshots may only be supplied when submitting an approval request.");
      }

      const next = result.approval;
      const updated = await client.query<ApprovalRow>(
        `UPDATE public.approval_requests SET
           state=$3,version=$4,action_type=$5,target_resource_type=$6,target_resource_id=$7,
           payload_hash=$8,policy_version=$9,expires_at=$10,decision_outcome=$11,
           decided_by_principal_id=$12,decided_at=$13,decision_reason=$14,decision_findings=$15::jsonb,
           revoked_by_principal_id=$16,revocation_reason=$17,expired_at=$18,
           consumed_by_principal_id=$19,consumed_at=$20,updated_at=$21
         WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$22
         RETURNING ${RETURNING}`,
        [input.organizationId,input.approvalRequestId,next.state,next.version,next.actionType,
          next.target?.resourceType ?? null,next.target?.resourceId ?? null,next.payloadHash,next.policyVersion,
          next.expiresAt,next.decision?.outcome ?? null,next.decision?.decidedByPrincipalId ?? null,
          next.decision?.decidedAt ?? null,next.decision?.reason ?? null,
          next.decision ? JSON.stringify(next.decision.findings) : null,next.revokedByPrincipalId,
          next.revocationReason,next.expiredAt,next.consumedByPrincipalId,next.consumedAt,next.updatedAt,current.version],
      );
      if (!updated.rows[0]) throw new ApprovalVersionConflictError();
      await client.query(
        `INSERT INTO public.approval_events
          (organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,
           previous_version,new_version,reason,event_payload,occurred_at)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,$6,$7,$8,$9,$10::jsonb,$11::timestamptz)`,
        [input.organizationId,input.approvalRequestId,result.event.from,result.event.to,
          input.context.actorPrincipalId,input.actorKind,
          result.event.previousVersion,result.event.newVersion,result.event.reason,
          JSON.stringify({ commandType: input.command.type, ...(appliedTaskReadiness ? { appliedTaskReadiness } : {}) }),result.event.occurredAt],
      );
      return result;
    });
  }
}
