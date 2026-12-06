import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { ApprovalPayloadSnapshot } from "../../application/approvals/approval-service.ts";
import {
  transitionApproval,
  type ApprovalRequest,
} from "../../domain/approval.ts";
import {
  verifyApprovedWorkspaceImport,
  type ApprovedWorkspaceImportSnapshot,
} from "../../domain/approved-workspace-import.ts";
import {
  buildWorkspaceImportExecutionPlan,
  type ProjectImportPlan,
  type TaskImportPlan,
  type WorkspaceImportExecutionPlan,
} from "../../domain/workspace-import-execution-plan.ts";
import { canonicalizeSourcePayload } from "../../domain/source-import-identity.ts";
import {
  APPROVAL_RETURNING_COLUMNS,
  toApproval,
  type ApprovalRow,
} from "./postgres-approval-repository.ts";
import {
  CommitOutcomeUnknownError,
  withTenantTransaction,
  type TenantQueryClient,
} from "./tenant-transaction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WorkspaceImportExecutionInput {
  readonly organizationId: string;
  readonly approvalRequestId: string;
  readonly expectedApprovalVersion: number;
  /** Resolved from trusted server configuration; never accept this from HTTP input. */
  readonly executorPrincipalId: string;
}
export interface WorkspaceImportExecutionRecord {
  readonly kind: "project" | "task";
  readonly sourceRecordId: string;
  readonly outcome: "created" | "reused" | "skipped";
  readonly targetId: string | null;
}
export interface WorkspaceImportExecutionResult {
  readonly status: "executed" | "replayed" | "reconciled";
  readonly organizationId: string;
  readonly approvalRequestId: string;
  readonly approvalVersion: number;
  readonly records: readonly WorkspaceImportExecutionRecord[];
}
interface SnapshotRow {
  readonly actionType: string;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly payloadHash: string;
  readonly previewHash: string | null;
  readonly payloadSnapshot: string;
}
interface LedgerRow {
  readonly sourceWorkspaceId: string;
  readonly sourceRecordKind: "project" | "task";
  readonly sourceRecordId: string;
  readonly idempotencyKey: string;
  readonly sourceFingerprint: string;
  readonly mappingContractVersion: string;
  readonly previewHash: string;
  readonly approvalPayloadHash: string;
  readonly outcome: "created" | "reused" | "skipped";
  readonly targetProjectId: string | null;
  readonly targetTaskId: string | null;
  readonly expectedTargetVersion: number | string | null;
  readonly committedTargetVersion: number | string | null;
  readonly committedByPrincipalId: string;
  readonly mappingDecision: unknown;
  readonly committedAt: Date | string;
}
interface ProjectTargetRow {
  readonly id: string;
  readonly version: number | string;
  readonly status: "active" | "archived";
}
interface TaskTargetRow {
  readonly id: string;
  readonly version: number | string;
  readonly projectId: string;
  readonly state: string;
}
export class WorkspaceImportExecutionError extends Error {
  constructor(message: string, name = "WorkspaceImportExecutionError") { super(message); this.name = name; }
}
export class WorkspaceImportExecutionNotFoundError extends WorkspaceImportExecutionError {
  constructor() { super("The approved workspace import request was not found in this organization.", "WorkspaceImportExecutionNotFoundError"); }
}
export class WorkspaceImportExecutionVersionConflictError extends WorkspaceImportExecutionError {
  constructor() { super("The workspace import approval version changed; refresh the CEO review before executing.", "WorkspaceImportExecutionVersionConflictError"); }
}
export class WorkspaceImportExecutionNotAuthorizedError extends WorkspaceImportExecutionError {
  constructor() { super("The configured workspace import executor or its exact approval.consume grant is not active for this approval.", "WorkspaceImportExecutionNotAuthorizedError"); }
}
export class WorkspaceImportExecutionIntegrityError extends WorkspaceImportExecutionError {
  constructor(message: string) { super(message, "WorkspaceImportExecutionIntegrityError"); }
}
export class WorkspaceImportExecutionConflictError extends WorkspaceImportExecutionError {
  constructor() { super("A source record or idempotency key already exists with a conflicting import outcome.", "WorkspaceImportExecutionConflictError"); }
}
export class WorkspaceImportExecutionOutcomeUnknownError extends WorkspaceImportExecutionError {
  readonly originalError: unknown;
  constructor(originalError: unknown) {
    super("PostgreSQL did not confirm COMMIT and a fresh read could not prove whether the import committed. Do not retry blindly; reconcile the approval and ledger first.", "WorkspaceImportExecutionOutcomeUnknownError");
    this.originalError = originalError;
  }
}
function numberValue(value: number | string | null, label: string): number | null {
  if (value === null) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) throw new WorkspaceImportExecutionIntegrityError(`PostgreSQL returned an invalid ${label}.`);
  return parsed;
}
function isUniqueViolation(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && error.code === "23505";
}
function snapshotFromRow(row: SnapshotRow | undefined): ApprovalPayloadSnapshot {
  if (!row) throw new WorkspaceImportExecutionIntegrityError("The approved import is missing its immutable payload snapshot.");
  return {
    actionType: row.actionType,
    target: { resourceType: row.targetResourceType, resourceId: row.targetResourceId },
    payloadHash: row.payloadHash,
    previewHash: row.previewHash,
    payloadSnapshot: row.payloadSnapshot,
  };
}
function sourceWorkspaceId(approval: ApprovalRequest, organizationId: string): string {
  const target = approval.target?.resourceId;
  const prefix = `${organizationId}:`;
  if (!target?.startsWith(prefix)) throw new WorkspaceImportExecutionIntegrityError("The approved import target is not bound to this organization.");
  const value = target.slice(prefix.length);
  if (!value || value.length > 200) throw new WorkspaceImportExecutionIntegrityError("The approved source workspace identity is invalid.");
  return value;
}
function recordsFromPlan(plan: WorkspaceImportExecutionPlan): readonly WorkspaceImportExecutionRecord[] {
  return [
    ...plan.projects.map((item) => ({ kind: "project" as const, sourceRecordId: item.sourceRecordId,
      outcome: item.action === "create" ? "created" as const : item.action === "reuse" ? "reused" as const : "skipped" as const,
      targetId: item.targetProjectId })),
    ...plan.tasks.map((item) => ({ kind: "task" as const, sourceRecordId: item.sourceRecordId,
      outcome: item.action === "create" ? "created" as const : item.action === "reuse" ? "reused" as const : "skipped" as const,
      targetId: item.targetTaskId })),
  ];
}
function rowKey(kind: "project" | "task", id: string): string { return `${kind}:${id}`; }
function parseMappingDecision(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { throw new WorkspaceImportExecutionIntegrityError("The import ledger contains invalid mapping decision JSON."); }
}
function generatedIdsForReplay(verified: ReturnType<typeof verifyApprovedWorkspaceImport>, rows: readonly LedgerRow[]): string[] {
  const bySource = new Map(rows.map((row) => [rowKey(row.sourceRecordKind, row.sourceRecordId), row]));
  const decisions = new Map(verified.snapshot.decisions.map((decision) => [rowKey(decision.sourceRecordKind, decision.sourceRecordId), decision]));
  const ids: string[] = [];
  for (const source of verified.snapshot.sourceRecords.projects) {
    const decision = decisions.get(rowKey("project", String(source.id)));
    if (decision?.action === "create") {
      const row = bySource.get(rowKey("project", String(source.id)));
      if (!row?.targetProjectId) throw new WorkspaceImportExecutionIntegrityError("A created project ledger row is missing its target ID.");
      ids.push(row.targetProjectId);
    }
  }
  for (const source of verified.snapshot.sourceRecords.tasks) {
    const decision = decisions.get(rowKey("task", String(source.id)));
    if (decision?.action === "create") {
      const row = bySource.get(rowKey("task", String(source.id)));
      if (!row?.targetTaskId) throw new WorkspaceImportExecutionIntegrityError("A created task ledger row is missing its target ID.");
      ids.push(row.targetTaskId);
    }
  }
  return ids;
}
function assertLedgerMatchesPlan(
  rows: readonly LedgerRow[],
  plan: WorkspaceImportExecutionPlan,
  previewHash: string,
  committedAt: string,
  expectedCount: number,
  expiresAt: string,
): void {
  const expected = recordsFromPlan(plan);
  if (rows.length !== expectedCount || expected.length !== expectedCount) {
    throw new WorkspaceImportExecutionIntegrityError("The import ledger is incomplete for this approval; automatic replay is unsafe.");
  }
  const bySource = new Map<string, LedgerRow>();
  for (const row of rows) {
    const key = rowKey(row.sourceRecordKind, row.sourceRecordId);
    if (bySource.has(key)) throw new WorkspaceImportExecutionIntegrityError("The import ledger contains duplicate source identities.");
    bySource.set(key, row);
  }
  const compare = (item: ProjectImportPlan | TaskImportPlan, kind: "project" | "task"): void => {
    const row = bySource.get(rowKey(kind, item.sourceRecordId));
    if (!row) throw new WorkspaceImportExecutionIntegrityError(`The import ledger is missing ${kind} ${item.sourceRecordId}.`);
    const outcome = item.action === "create" ? "created" : item.action === "reuse" ? "reused" : "skipped";
    const targetId = kind === "project" ? (item as ProjectImportPlan).targetProjectId : (item as TaskImportPlan).targetTaskId;
    const ledgerTarget = kind === "project" ? row.targetProjectId : row.targetTaskId;
    const expectedVersion = numberValue(item.expectedTargetVersion, "planned target version");
    const committedVersion = numberValue(row.committedTargetVersion, "ledger committed target version");
    const ledgerExpectedVersion = numberValue(row.expectedTargetVersion, "ledger expected target version");
    const expectedCommittedVersion = outcome === "created" ? 0 : outcome === "reused" ? expectedVersion : null;
    if (row.sourceWorkspaceId !== plan.sourceWorkspaceId ||
        row.idempotencyKey !== item.idempotencyKey ||
        row.sourceFingerprint !== item.sourceFingerprint ||
        row.mappingContractVersion !== plan.mappingContractVersion ||
        row.previewHash !== previewHash ||
        row.approvalPayloadHash !== plan.approvalPayloadHash ||
        row.committedByPrincipalId !== plan.executingPrincipalId ||
        row.outcome !== outcome || ledgerTarget !== targetId ||
        (kind === "project" ? row.targetTaskId !== null : row.targetProjectId !== null) ||
        ledgerExpectedVersion !== expectedVersion ||
        committedVersion !== expectedCommittedVersion ||
        canonicalizeSourcePayload(parseMappingDecision(row.mappingDecision)) !== canonicalizeSourcePayload(item.ledgerEvidence)) {
      throw new WorkspaceImportExecutionIntegrityError(`The import ledger evidence for ${kind} ${item.sourceRecordId} does not match the immutable approved snapshot.`);
    }
    const ledgerCommittedAt = new Date(row.committedAt).getTime();
    const expectedCommittedAt = Date.parse(committedAt);
    if (!Number.isFinite(ledgerCommittedAt) || !Number.isFinite(expectedCommittedAt) ||
        Math.abs(ledgerCommittedAt - expectedCommittedAt) > 1000 || ledgerCommittedAt >= Date.parse(expiresAt)) {
      throw new WorkspaceImportExecutionIntegrityError("The import ledger commit timestamp is inconsistent with approval consumption.");
    }
  };
  for (const item of plan.projects) compare(item, "project");
  for (const item of plan.tasks) compare(item, "task");
}
export class PostgresWorkspaceImportExecutionRepository {
  private readonly pool: Pick<Pool, "connect">;
  private readonly clock: () => string;
  constructor(pool: Pick<Pool, "connect">, clock: () => string = () => new Date().toISOString()) {
    this.pool = pool;
    this.clock = clock;
  }

  async execute(input: WorkspaceImportExecutionInput): Promise<WorkspaceImportExecutionResult> {
    if (!UUID.test(input.organizationId) || !UUID.test(input.approvalRequestId) || !UUID.test(input.executorPrincipalId) ||
        !Number.isSafeInteger(input.expectedApprovalVersion) || input.expectedApprovalVersion < 0) {
      throw new TypeError("Workspace import execution requires verified UUIDs and a non-negative approval version.");
    }
    try {
      return await withTenantTransaction(this.pool, input.organizationId, (client) =>
        this.executeInTransaction(client, input),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new WorkspaceImportExecutionConflictError();
      if (!(error instanceof CommitOutcomeUnknownError)) throw error;
      try {
        const reconciled = await withTenantTransaction(
          this.pool,
          input.organizationId,
          (client) => this.reconcileInTransaction(client, input),
          { readOnly: true },
        );
        if (reconciled) return { ...reconciled, status: "reconciled" };
      } catch (reconcileError) {
        if (reconcileError instanceof WorkspaceImportExecutionIntegrityError) throw reconcileError;
      }
      throw new WorkspaceImportExecutionOutcomeUnknownError(error);
    }
  }

  private async loadState(client: TenantQueryClient, input: WorkspaceImportExecutionInput, lockApproval: boolean): Promise<{
    approval: ApprovalRequest;
    snapshot: ApprovalPayloadSnapshot;
    ledgerRows: LedgerRow[];
  }> {
    const selected = await client.query<ApprovalRow>(
      `SELECT ${APPROVAL_RETURNING_COLUMNS} FROM public.approval_requests
        WHERE organization_id=$1::uuid AND id=$2::uuid ${lockApproval ? "FOR UPDATE" : ""}`,
      [input.organizationId, input.approvalRequestId],
    );
    const row = selected.rows[0];
    if (!row) throw new WorkspaceImportExecutionNotFoundError();
    const approval = toApproval(row);
    const snapshotResult = await client.query<SnapshotRow>(
      `SELECT action_type AS "actionType", target_resource_type AS "targetResourceType",
         target_resource_id AS "targetResourceId", payload_hash AS "payloadHash",
         preview_hash AS "previewHash", payload_snapshot AS "payloadSnapshot"
       FROM public.approval_payload_snapshots
       WHERE organization_id=$1::uuid AND approval_request_id=$2::uuid`,
      [input.organizationId, input.approvalRequestId],
    );
    const snapshot = snapshotFromRow(snapshotResult.rows[0]);
    const ledgerResult = await client.query<LedgerRow>(
      `SELECT source_workspace_id AS "sourceWorkspaceId", source_record_kind AS "sourceRecordKind",
         source_record_id AS "sourceRecordId", idempotency_key AS "idempotencyKey",
         source_fingerprint AS "sourceFingerprint", mapping_contract_version AS "mappingContractVersion",
         preview_hash AS "previewHash", approval_payload_hash AS "approvalPayloadHash",
         outcome, target_project_id AS "targetProjectId", target_task_id AS "targetTaskId",
         expected_target_version AS "expectedTargetVersion", committed_target_version AS "committedTargetVersion",
         committed_by_principal_id AS "committedByPrincipalId", mapping_decision AS "mappingDecision",
         committed_at AS "committedAt"
       FROM public.workspace_import_ledger
       WHERE organization_id=$1::uuid AND approval_request_id=$2::uuid
       ORDER BY source_record_kind ASC, source_record_id ASC`,
      [input.organizationId, input.approvalRequestId],
    );
    return { approval, snapshot, ledgerRows: ledgerResult.rows };
  }

  private verifyAndBuildPlan(
    approval: ApprovalRequest,
    snapshot: ApprovalPayloadSnapshot,
    organizationId: string,
    executorPrincipalId: string,
    now: string,
    ledgerRows?: readonly LedgerRow[],
  ): { plan: WorkspaceImportExecutionPlan; verified: ReturnType<typeof verifyApprovedWorkspaceImport> } {
    const workspaceId = sourceWorkspaceId(approval, organizationId);
    const verificationApproval: ApprovalRequest = approval.state === "consumed"
      ? { ...approval, state: "approved", version: approval.version - 1, consumedByPrincipalId: null, consumedAt: null }
      : approval;
    const verificationTime = approval.state === "consumed"
      ? approval.decision?.decidedAt ?? now
      : now;
    if (approval.state === "consumed" && (!approval.consumedAt || !approval.expiresAt || !approval.decision ||
        Date.parse(approval.consumedAt) < Date.parse(approval.decision.decidedAt) ||
        Date.parse(approval.consumedAt) >= Date.parse(approval.expiresAt))) {
      throw new WorkspaceImportExecutionIntegrityError("The consumed approval was recorded at or after its expiry.");
    }
    const verified = verifyApprovedWorkspaceImport({
      organizationId, sourceWorkspaceId: workspaceId, approval: verificationApproval,
      snapshot: snapshot as ApprovedWorkspaceImportSnapshot, now: verificationTime,
    });
    let newId: () => string = randomUUID;
    if (verified.snapshot.sourceRecords.projects.length + verified.snapshot.sourceRecords.tasks.length === 0) {
      throw new WorkspaceImportExecutionIntegrityError("An empty workspace import cannot consume an approval.");
    }
    if (ledgerRows) {
      const ids = generatedIdsForReplay(verified, ledgerRows);
      let index = 0;
      newId = () => {
        const id = ids[index++];
        if (!id) throw new WorkspaceImportExecutionIntegrityError("Replay ledger is missing a generated target ID.");
        return id;
      };
      const planActor = ledgerRows[0]?.committedByPrincipalId;
      if (!planActor || ledgerRows.some((row) => row.committedByPrincipalId !== planActor)) {
        throw new WorkspaceImportExecutionIntegrityError("Replay ledger rows do not share one execution principal.");
      }
      executorPrincipalId = planActor;
      const plan = buildWorkspaceImportExecutionPlan({ verified, actorPrincipalId: executorPrincipalId, newId });
      if (index !== ids.length) throw new WorkspaceImportExecutionIntegrityError("Replay ledger contains unexpected generated target IDs.");
      assertLedgerMatchesPlan(ledgerRows, plan, verified.binding.previewHash, approval.consumedAt ?? now,
        verified.snapshot.sourceRecords.projects.length + verified.snapshot.sourceRecords.tasks.length, approval.expiresAt ?? "");
      return { plan, verified };
    }
    const plan = buildWorkspaceImportExecutionPlan({ verified, actorPrincipalId: executorPrincipalId, newId });
    return { plan, verified };
  }

  private async executeInTransaction(
    client: TenantQueryClient,
    input: WorkspaceImportExecutionInput,
  ): Promise<WorkspaceImportExecutionResult> {
    const state = await this.loadState(client, input, true);
    const occurredAt = this.clock();
    if (!Number.isFinite(Date.parse(occurredAt))) throw new TypeError("Workspace import execution requires a valid server timestamp.");
    const approval = state.approval;
    if (approval.state === "consumed") {
      if (input.expectedApprovalVersion !== approval.version - 1) throw new WorkspaceImportExecutionVersionConflictError();
      const { plan } = this.verifyAndBuildPlan(approval, state.snapshot, input.organizationId, input.executorPrincipalId, occurredAt, state.ledgerRows);
      return { status: "replayed", organizationId: input.organizationId, approvalRequestId: approval.id,
        approvalVersion: approval.version, records: recordsFromPlan(plan) };
    }
    if (approval.state !== "approved") throw new WorkspaceImportExecutionIntegrityError("Only an approved workspace import can be executed.");
    if (approval.version !== input.expectedApprovalVersion) throw new WorkspaceImportExecutionVersionConflictError();
    if (state.ledgerRows.length !== 0) throw new WorkspaceImportExecutionIntegrityError("Ledger rows exist while the approval is still approved; automatic execution is unsafe.");
    const { plan, verified } = this.verifyAndBuildPlan(approval, state.snapshot, input.organizationId, input.executorPrincipalId, occurredAt);

    const executor = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_workspace_import_executor($1::uuid,$2::uuid) AS authorized",
      [input.organizationId, input.executorPrincipalId],
    );
    if (executor.rows[0]?.authorized !== true) throw new WorkspaceImportExecutionNotAuthorizedError();
    const grant = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_workspace_import_approval_grant($1::uuid,$2::uuid,$3::uuid) AS authorized",
      [input.organizationId, input.executorPrincipalId, input.approvalRequestId],
    );
    if (grant.rows[0]?.authorized !== true) throw new WorkspaceImportExecutionNotAuthorizedError();

    await this.lockMappedOwnerMemberships(client, input.organizationId, plan, input.executorPrincipalId);
    const executor = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_workspace_import_executor($1::uuid,$2::uuid) AS authorized",
      [input.organizationId, input.executorPrincipalId],
    );
    if (executor.rows[0]?.authorized !== true) throw new WorkspaceImportExecutionNotAuthorizedError();
    const grant = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_workspace_import_approval_grant($1::uuid,$2::uuid,$3::uuid) AS authorized",
      [input.organizationId, input.executorPrincipalId, input.approvalRequestId],
    );
    if (grant.rows[0]?.authorized !== true) throw new WorkspaceImportExecutionNotAuthorizedError();
    const reusedProjects = await this.lockReusedProjects(client, input.organizationId, plan.projects);
    const reusedTasks = await this.lockReusedTasks(client, input.organizationId, plan.tasks);
    const resolvedProjects = await this.persistProjects(client, input.organizationId, plan, reusedProjects, occurredAt);
    const taskTargets = await this.persistTasks(client, input.organizationId, plan, resolvedProjects, reusedTasks, occurredAt);
    const consumedAt = this.clock();
    if (!Number.isFinite(Date.parse(consumedAt)) || !approval.expiresAt || Date.parse(consumedAt) >= Date.parse(approval.expiresAt)) {
      throw new WorkspaceImportExecutionIntegrityError("The approval expired before the import transaction could consume it.");
    }
    await this.appendLedger(client, plan, verified.binding.previewHash, taskTargets, consumedAt);

    const consumed = transitionApproval(approval, {
      type: "consume",
      actionType: approval.actionType ?? "",
      target: approval.target ?? { resourceType: "", resourceId: "" },
      payloadHash: approval.payloadHash ?? "",
    }, {
      actorPrincipalId: input.executorPrincipalId,
      expectedVersion: approval.version,
      occurredAt: consumedAt,
    });
    if (!consumed.ok) throw new WorkspaceImportExecutionIntegrityError(consumed.message);
    const next = consumed.approval;
    const updated = await client.query<ApprovalRow>(
      `UPDATE public.approval_requests SET state=$3,version=$4,consumed_by_principal_id=$5::uuid,
         consumed_at=$6::timestamptz,updated_at=$6::timestamptz
       WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$7
       RETURNING ${APPROVAL_RETURNING_COLUMNS}`,
      [input.organizationId, input.approvalRequestId, next.state, next.version,
        input.executorPrincipalId, consumedAt, approval.version],
    );
    if (!updated.rows[0]) throw new WorkspaceImportExecutionVersionConflictError();
    await client.query(
      `INSERT INTO public.approval_events
        (organization_id,approval_request_id,from_state,to_state,actor_principal_id,actor_kind,
         previous_version,new_version,reason,event_payload,occurred_at)
       VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,'service',$6,$7,$8,$9::jsonb,$10::timestamptz)`,
      [input.organizationId,input.approvalRequestId,consumed.event.from,consumed.event.to,
        input.executorPrincipalId,consumed.event.previousVersion,consumed.event.newVersion,
        consumed.event.reason,JSON.stringify({ commandType: "consume", executionType: "workspace_import",
          ledgerRecordCount: plan.projects.length + plan.tasks.length }),consumedAt],
    );
    return { status: "executed", organizationId: input.organizationId, approvalRequestId: approval.id,
      approvalVersion: next.version, records: recordsFromPlan(plan) };
  }

  private async lockMappedOwnerMemberships(client: TenantQueryClient, organizationId: string, plan: WorkspaceImportExecutionPlan, executorPrincipalId: string): Promise<void> {
    const ids = [...new Set([
      executorPrincipalId,
      ...plan.projects.filter((item) => item.action === "create" && item.ownerPrincipalId).map((item) => item.ownerPrincipalId!),
      ...plan.tasks.filter((item) => item.action === "create" && item.accountableOwnerPrincipalId).map((item) => item.accountableOwnerPrincipalId!),
    ])].sort();
    if (ids.length === 0) return;
    const result = await client.query<{ principalId: string }>(
      `SELECT principal_id AS "principalId" FROM public.principal_memberships
        WHERE organization_id=$1::uuid AND principal_id=ANY($2::uuid[])
          AND status='active' AND valid_from<=CURRENT_TIMESTAMP
          AND (valid_until IS NULL OR valid_until>CURRENT_TIMESTAMP)
        ORDER BY principal_id FOR SHARE`,
      [organizationId, ids],
    );
    const active = new Set(result.rows.map((row) => row.principalId));
    if (ids.some((id) => !active.has(id))) throw new WorkspaceImportExecutionNotAuthorizedError();
  }

  private async lockReusedProjects(client: TenantQueryClient, organizationId: string, projects: readonly ProjectImportPlan[]): Promise<Map<string, ProjectTargetRow>> {
    const rawIds = projects.filter((item) => item.action === "reuse" && item.targetProjectId).map((item) => item.targetProjectId!);
    if (new Set(rawIds).size !== rawIds.length) throw new WorkspaceImportExecutionIntegrityError("Multiple source projects cannot reuse the same cloud target.");
    const ids = rawIds.sort();
    if (ids.length === 0) return new Map();
    const result = await client.query<ProjectTargetRow>(
      `SELECT id,version,status FROM public.projects
        WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])
        ORDER BY id FOR UPDATE`,
      [organizationId, ids],
    );
    if (result.rows.length !== ids.length) throw new WorkspaceImportExecutionIntegrityError("A reviewed project reuse target is missing from this tenant.");
    const byId = new Map(result.rows.map((row) => [row.id, row]));
    for (const item of projects.filter((value) => value.action === "reuse")) {
      const row = byId.get(item.targetProjectId ?? "");
      if (!row || numberValue(row.version, "project version") !== numberValue(item.expectedTargetVersion, "expected project version")) {
        throw new WorkspaceImportExecutionVersionConflictError();
      }
    }
    return byId;
  }

  private async lockReusedTasks(client: TenantQueryClient, organizationId: string, tasks: readonly TaskImportPlan[]): Promise<Map<string, TaskTargetRow>> {
    const rawIds = tasks.filter((item) => item.action === "reuse" && item.targetTaskId).map((item) => item.targetTaskId!);
    if (new Set(rawIds).size !== rawIds.length) throw new WorkspaceImportExecutionIntegrityError("Multiple source tasks cannot reuse the same cloud target.");
    const ids = rawIds.sort();
    if (ids.length === 0) return new Map();
    const result = await client.query<TaskTargetRow>(
      `SELECT id,version,project_id AS "projectId",state FROM public.tasks
        WHERE organization_id=$1::uuid AND id=ANY($2::uuid[])
        ORDER BY id FOR UPDATE`,
      [organizationId, ids],
    );
    if (result.rows.length !== ids.length) throw new WorkspaceImportExecutionIntegrityError("A reviewed task reuse target is missing from this tenant.");
    const byId = new Map(result.rows.map((row) => [row.id, row]));
    for (const item of tasks.filter((value) => value.action === "reuse")) {
      const row = byId.get(item.targetTaskId ?? "");
      if (!row || numberValue(row.version, "task version") !== numberValue(item.expectedTargetVersion, "expected task version")) {
        throw new WorkspaceImportExecutionVersionConflictError();
      }
    }
    return byId;
  }

  private async persistProjects(
    client: TenantQueryClient,
    organizationId: string,
    plan: WorkspaceImportExecutionPlan,
    reused: Map<string, ProjectTargetRow>,
    occurredAt: string,
  ): Promise<Map<string, { id: string; status: "active" | "archived"; version: number }>> {
    const resolved = new Map<string, { id: string; status: "active" | "archived"; version: number }>();
    for (const item of plan.projects) {
      if (item.action === "skip") continue;
      if (item.action === "reuse") {
        const row = reused.get(item.targetProjectId ?? "");
        if (!row) throw new WorkspaceImportExecutionIntegrityError("A reused project target was not locked.");
        resolved.set(item.sourceRecordId, { id: row.id, status: row.status, version: numberValue(row.version, "project version")! });
        continue;
      }
      if (!item.targetProjectId || !item.key || !item.name || !item.ownerPrincipalId || !item.createdByPrincipalId || !item.status) {
        throw new WorkspaceImportExecutionIntegrityError("A create project plan is missing required mapped fields.");
      }
      const inserted = await client.query<ProjectTargetRow>(
        `INSERT INTO public.projects
          (id,organization_id,key,name,owner_principal_id,created_by_principal_id,status,version,created_at,updated_at)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,$6::uuid,$7::public.project_status,0,$8::timestamptz,$8::timestamptz)
         RETURNING id,version,status`,
        [item.targetProjectId,organizationId,item.key,item.name,item.ownerPrincipalId,item.createdByPrincipalId,item.status,occurredAt],
      );
      const row = inserted.rows[0];
      if (!row) throw new WorkspaceImportExecutionIntegrityError("Project insert returned no row.");
      resolved.set(item.sourceRecordId, { id: row.id, status: row.status, version: numberValue(row.version, "created project version")! });
    }
    return resolved;
  }

  private async persistTasks(
    client: TenantQueryClient,
    organizationId: string,
    plan: WorkspaceImportExecutionPlan,
    projects: Map<string, { id: string; status: "active" | "archived"; version: number }>,
    reused: Map<string, TaskTargetRow>,
    occurredAt: string,
  ): Promise<Map<string, { id: string; version: number }>> {
    const targets = new Map<string, { id: string; version: number }>();
    for (const item of plan.tasks) {
      if (item.action === "skip") continue;
      const projectId = item.projectReference?.kind === "existing"
        ? item.projectReference.id
        : item.projectReference?.kind === "created"
          ? projects.get(item.projectReference.sourceProjectId)?.id ?? null
          : null;
      if (!projectId) throw new WorkspaceImportExecutionIntegrityError("A task has no resolved approved parent project.");
      const parent = item.projectReference?.kind === "created"
        ? projects.get(item.projectReference.sourceProjectId)
        : [...projects.values()].find((value) => value.id === projectId);
      if (item.action === "create" && parent?.status !== "active") {
        throw new WorkspaceImportExecutionIntegrityError("A new task cannot be imported into an archived project.");
      }
      if (item.action === "reuse") {
        const row = reused.get(item.targetTaskId ?? "");
        if (!row || row.projectId !== projectId) throw new WorkspaceImportExecutionIntegrityError("A reused task target does not belong to the approved parent project.");
        targets.set(item.sourceRecordId, { id: row.id, version: numberValue(row.version, "task version")! });
        continue;
      }
      if (!item.targetTaskId || !item.title || item.description === null || !item.createdByPrincipalId || item.state !== "draft") {
        throw new WorkspaceImportExecutionIntegrityError("A create task plan is missing required mapped fields.");
      }
      const inserted = await client.query<{ id: string; version: number | string }>(
        `INSERT INTO public.tasks
          (id,organization_id,project_id,title,description,created_by_principal_id,
           accountable_owner_principal_id,state,version,work_cycle,created_at,updated_at)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::uuid,$7::uuid,'draft'::public.task_state,0,1,$8::timestamptz,$8::timestamptz)
         RETURNING id,version`,
        [item.targetTaskId,organizationId,projectId,item.title,item.description,item.createdByPrincipalId,
          item.accountableOwnerPrincipalId,occurredAt],
      );
      const row = inserted.rows[0];
      if (!row) throw new WorkspaceImportExecutionIntegrityError("Task insert returned no row.");
      for (let position = 0; position < item.acceptanceCriteria.length; position += 1) {
        const criterion = item.acceptanceCriteria[position];
        if (!criterion) continue;
        await client.query(
          `INSERT INTO public.task_acceptance_criteria
            (organization_id,task_id,criterion_id,position,description)
           VALUES ($1::uuid,$2::uuid,$3,$4,$5)`,
          [organizationId,row.id,criterion.id,position,criterion.description],
        );
      }
      targets.set(item.sourceRecordId, { id: row.id, version: numberValue(row.version, "created task version")! });
    }
    return targets;
  }

  private async appendLedger(
    client: TenantQueryClient,
    plan: WorkspaceImportExecutionPlan,
    previewHash: string,
    taskTargets: Map<string, { id: string; version: number }>,
    occurredAt: string,
  ): Promise<void> {
    for (const item of plan.projects) {
      const outcome = item.action === "create" ? "created" : item.action === "reuse" ? "reused" : "skipped";
      const committedVersion = item.action === "skip" ? null : item.action === "create" ? 0 : item.expectedTargetVersion;
      await this.insertLedger(client, plan, "project", item.sourceRecordId, item.idempotencyKey, item.sourceFingerprint,
        outcome, item.targetProjectId, null, item.expectedTargetVersion, committedVersion, item.ledgerEvidence, previewHash, occurredAt);
    }
    for (const item of plan.tasks) {
      const outcome = item.action === "create" ? "created" : item.action === "reuse" ? "reused" : "skipped";
      const target = taskTargets.get(item.sourceRecordId);
      const targetId = item.action === "skip" ? null : item.action === "create" ? item.targetTaskId : target?.id ?? item.targetTaskId;
      const committedVersion = item.action === "skip" ? null : target?.version ?? item.expectedTargetVersion;
      await this.insertLedger(client, plan, "task", item.sourceRecordId, item.idempotencyKey, item.sourceFingerprint,
        outcome, null, targetId, item.expectedTargetVersion, committedVersion, item.ledgerEvidence, previewHash, occurredAt);
    }
  }

  private async insertLedger(
    client: TenantQueryClient, plan: WorkspaceImportExecutionPlan, kind: "project" | "task", sourceId: string,
    idempotencyKey: string, sourceFingerprint: string, outcome: "created" | "reused" | "skipped",
    targetProjectId: string | null, targetTaskId: string | null, expectedVersion: number | null,
    committedVersion: number | null, evidence: Readonly<Record<string, unknown>>, previewHash: string, occurredAt: string,
  ): Promise<void> {
    await client.query(
      `INSERT INTO public.workspace_import_ledger
        (organization_id,source_workspace_id,source_record_kind,source_record_id,idempotency_key,
         source_fingerprint,mapping_contract_version,preview_hash,approval_request_id,approval_payload_hash,
         outcome,target_project_id,target_task_id,expected_target_version,committed_target_version,
         committed_by_principal_id,mapping_decision,committed_at)
       VALUES ($1::uuid,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10,$11,$12::uuid,$13::uuid,$14,$15,$16::uuid,$17::jsonb,$18::timestamptz)`,
      [plan.organizationId,plan.sourceWorkspaceId,kind,sourceId,idempotencyKey,sourceFingerprint,
        plan.mappingContractVersion,previewHash,plan.approvalRequestId,plan.approvalPayloadHash,
        outcome,targetProjectId,targetTaskId,expectedVersion,committedVersion,
        plan.executingPrincipalId,JSON.stringify(evidence),occurredAt],
    );
  }

  private async reconcileInTransaction(client: TenantQueryClient, input: WorkspaceImportExecutionInput): Promise<WorkspaceImportExecutionResult | null> {
    const state = await this.loadState(client, input, false);
    if (state.approval.state === "approved" && state.ledgerRows.length === 0) return null;
    if (state.approval.state !== "consumed") {
      throw new WorkspaceImportExecutionIntegrityError("The approval and ledger show an inconsistent partial import after an unknown COMMIT outcome.");
    }
    if (input.expectedApprovalVersion !== state.approval.version - 1) throw new WorkspaceImportExecutionVersionConflictError();
    const { plan } = this.verifyAndBuildPlan(state.approval, state.snapshot, input.organizationId,
      input.executorPrincipalId, state.approval.consumedAt ?? this.clock(), state.ledgerRows);
    return { status: "reconciled", organizationId: input.organizationId, approvalRequestId: state.approval.id,
      approvalVersion: state.approval.version, records: recordsFromPlan(plan) };
  }
}
