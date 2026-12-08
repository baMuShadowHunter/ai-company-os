import type { Pool, PoolClient } from "pg";
import type { TaskRepositoryPort } from "../../application/tasks/task-service.ts";
import {
  TaskConflictError,
  TaskPrincipalNotActiveMemberError,
  TaskProjectNotFoundError,
  TaskVersionConflictError,
  TaskReadinessApprovalPendingError,
} from "../../application/tasks/task-service.ts";
import type {
  AcceptanceCriterion,
  Task,
  TaskBlocker,
  TaskReview,
  TaskState,
  EvidenceReference,
} from "../../domain/task.ts";
import { transitionTask } from "../../domain/task.ts";
import { createTaskReadinessApprovalBinding, TaskReadinessApprovalSnapshotConflictError, type PlanTaskApprovalProvenance, type TaskReadinessApprovalBinding } from "../../domain/task-readiness-approval.ts";
import { withTenantTransaction } from "./tenant-transaction.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface TaskRow {
  id: string; organizationId: string; projectId: string; title: string; description: string;
  createdByPrincipalId: string; accountableOwnerPrincipalId: string | null;
  assigneePrincipalId: string | null; state: string; version: number; workCycle: number;
  activeExecutionRunId: string | null; blockers: TaskBlocker[]; evidence: EvidenceReference[];
  submittedByPrincipalId: string | null; review: TaskReview | null;
  failureReason: string | null; cancellationReason: string | null;
  scopeResourceType: string | null; scopeResourceId: string | null;
  createdAt: Date | string; updatedAt: Date | string; requiresCeoApproval?: boolean; readinessApproval?: { id: string; state: string; payloadHash: string } | null;
}
interface CriterionRow { id: string; description: string; taskId?: string; }
function timestamp(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("PostgreSQL returned an invalid task timestamp.");
  return date.toISOString();
}
function jsonArray<T>(value: unknown, field: string): T[] {
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { throw new Error(`PostgreSQL returned invalid task ${field} JSON.`); }
  }
  if (!Array.isArray(value)) throw new Error(`PostgreSQL returned invalid task ${field}.`);
  return value as T[];
}
function jsonObject<T>(value: unknown, field: string): T | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { throw new Error(`PostgreSQL returned invalid task ${field} JSON.`); }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`PostgreSQL returned invalid task ${field}.`);
  return value as T;
}
function toTask(row: TaskRow, acceptanceCriteria: readonly AcceptanceCriterion[], overrides?: { readonly requiresCeoApproval?: boolean; readonly readinessApprovalId?: string | null; readonly readinessApprovalState?: string | null; readonly readinessApprovalPayloadHash?: string | null }): Task {
  const states: readonly TaskState[] = ["draft","ready","assigned","in_progress","blocked","review","completed","failed","cancelled"];
  if (!states.includes(row.state as TaskState)) throw new Error("PostgreSQL returned an unknown task state.");
  const scope = row.scopeResourceType === null && row.scopeResourceId === null
    ? null
    : row.scopeResourceType && row.scopeResourceId
      ? { resourceType: row.scopeResourceType, resourceId: row.scopeResourceId }
      : (() => { throw new Error("PostgreSQL returned an incomplete task resource scope."); })();
  return {
    id: row.id, organizationId: row.organizationId, projectId: row.projectId,
    title: row.title, description: row.description, createdByPrincipalId: row.createdByPrincipalId,
    accountableOwnerPrincipalId: row.accountableOwnerPrincipalId,
    state: row.state as TaskState, version: Number(row.version), workCycle: Number(row.workCycle),
    scope, acceptanceCriteria, assigneePrincipalId: row.assigneePrincipalId,
    requiresCeoApproval: row.requiresCeoApproval ?? overrides?.requiresCeoApproval ?? false,
    readinessApprovalId: row.readinessApproval?.id ?? overrides?.readinessApprovalId ?? null,
    readinessApprovalState: row.readinessApproval?.state ?? overrides?.readinessApprovalState ?? null,
    readinessApprovalPayloadHash: row.readinessApproval?.payloadHash ?? overrides?.readinessApprovalPayloadHash ?? null,
    activeExecutionRunId: row.activeExecutionRunId,
    blockers: jsonArray<TaskBlocker>(row.blockers, "blockers"),
    evidence: jsonArray<EvidenceReference>(row.evidence, "evidence"),
    submittedByPrincipalId: row.submittedByPrincipalId,
    review: jsonObject<TaskReview>(row.review, "review"),
    failureReason: row.failureReason, cancellationReason: row.cancellationReason,
    createdAt: timestamp(row.createdAt), updatedAt: timestamp(row.updatedAt),
  };
}
const taskColumns = `
  id, organization_id AS "organizationId", project_id AS "projectId",
  title, description, created_by_principal_id AS "createdByPrincipalId",
  accountable_owner_principal_id AS "accountableOwnerPrincipalId",
  assignee_principal_id AS "assigneePrincipalId", state, version, work_cycle AS "workCycle",
  active_execution_run_id AS "activeExecutionRunId", blockers, evidence,
  submitted_by_principal_id AS "submittedByPrincipalId", review,
  failure_reason AS "failureReason", cancellation_reason AS "cancellationReason",
  scope_resource_type AS "scopeResourceType", scope_resource_id AS "scopeResourceId",
  created_at AS "createdAt", updated_at AS "updatedAt"`;

const taskSelectColumns = `${taskColumns}, COALESCE((SELECT l.requires_ceo_approval FROM public.company_work_plan_task_links l WHERE l.organization_id=tasks.organization_id AND l.task_id=tasks.id),false) AS "requiresCeoApproval", (SELECT jsonb_build_object('id',a.id,'state',CASE WHEN a.state='requested' AND a.expires_at<=now() THEN 'expired' ELSE a.state END,'payloadHash',a.payload_hash) FROM public.approval_requests a WHERE a.organization_id=tasks.organization_id AND a.action_type='task.ready' AND a.target_resource_type='task' AND a.target_resource_id=tasks.id::text ORDER BY a.created_at DESC,a.id DESC LIMIT 1) AS "readinessApproval"`;

export class TaskReadinessApprovalConflictError extends Error { constructor(message = "The task changed or no longer matches the exact CEO-approved readiness snapshot.") { super(message); this.name = "TaskReadinessApprovalConflictError"; } }

function uniqueViolation(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && error.code === "23505";
}

/** PostgreSQL task adapter. Pool must use the tenant runtime role. */
export class PostgresTaskRepository implements TaskRepositoryPort {
  private readonly pool: Pick<Pool, "connect">;

  constructor(pool: Pick<Pool, "connect">) {
    this.pool = pool;
  }

  async create(task: Task): Promise<Task> {
    try {
      return await withTenantTransaction(this.pool, task.organizationId, async (client: Pick<PoolClient, "query">) => {
        const project = await client.query(
          `SELECT 1 FROM public.projects
            WHERE organization_id = $1::uuid AND id = $2::uuid AND status = 'active'
            FOR SHARE`,
          [task.organizationId, task.projectId],
        );
        if (project.rowCount !== 1) throw new TaskProjectNotFoundError();

        const principals = [...new Set([
          task.createdByPrincipalId,
          ...(task.accountableOwnerPrincipalId ? [task.accountableOwnerPrincipalId] : []),
        ])];
        await this.assertActiveMemberships(client, task.organizationId, principals, "owner");

        const inserted = await client.query<TaskRow>(
          `INSERT INTO public.tasks (
             id, organization_id, project_id, title, description,
             created_by_principal_id, accountable_owner_principal_id, assignee_principal_id,
             state, version, work_cycle, active_execution_run_id, blockers, evidence,
             submitted_by_principal_id, review, failure_reason, cancellation_reason,
             scope_resource_type, scope_resource_id, created_at, updated_at
           ) VALUES (
             $1::uuid,$2::uuid,$3::uuid,$4,$5,$6::uuid,$7::uuid,$8::uuid,
             $9::public.task_state,$10,$11,$12::uuid,$13::jsonb,$14::jsonb,
             $15::uuid,$16::jsonb,$17,$18,$19,$20,$21::timestamptz,$22::timestamptz
           ) RETURNING ${taskColumns}`,
          [
            task.id, task.organizationId, task.projectId, task.title, task.description,
            task.createdByPrincipalId, task.accountableOwnerPrincipalId, task.assigneePrincipalId,
            task.state, task.version, task.workCycle, task.activeExecutionRunId,
            JSON.stringify(task.blockers), JSON.stringify(task.evidence), task.submittedByPrincipalId,
            task.review ? JSON.stringify(task.review) : null, task.failureReason, task.cancellationReason,
            task.scope?.resourceType ?? null, task.scope?.resourceId ?? null, task.createdAt, task.updatedAt,
          ],
        );
        const row = inserted.rows[0];
        if (!row) throw new Error("Task insert returned no row.");
        await this.replaceCriteria(client, task.organizationId, task.id, task.acceptanceCriteria);
        return toTask(row, task.acceptanceCriteria, { requiresCeoApproval: task.requiresCeoApproval ?? false, readinessApprovalId: task.readinessApprovalId, readinessApprovalState: task.readinessApprovalState, readinessApprovalPayloadHash: task.readinessApprovalPayloadHash });
      });
    } catch (error) {
      if (uniqueViolation(error)) throw new TaskConflictError();
      throw error;
    }
  }

  /**
   * Re-reads and locks the task inside the approval-request transaction.
   * Task edits and readiness requests share the same task-scoped advisory lock,
   * so the persisted approval snapshot can never be stale at creation time.
   */
  async validateReadinessRequestInTransaction(
    client: Pick<PoolClient, "query">,
    input: { readonly organizationId: string; readonly taskId: string; readonly requesterPrincipalId: string; readonly payloadHash: string; readonly payloadSnapshot: string },
  ): Promise<void> {
    const membership = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized",
      [input.organizationId, [input.requesterPrincipalId]],
    );
    if (membership.rows[0]?.authorized !== true) {
      throw new TaskReadinessApprovalSnapshotConflictError("The task's accountable owner is no longer an active organization member.");
    }

    const selected = await client.query<TaskRow>(
      `SELECT ${taskSelectColumns} FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,
      [input.organizationId, input.taskId],
    );
    const row = selected.rows[0];
    if (!row) throw new TaskReadinessApprovalSnapshotConflictError("The task no longer exists in this organization.");

    const criteria = await client.query<CriterionRow>(
      `SELECT criterion_id AS id,description FROM public.task_acceptance_criteria
       WHERE organization_id=$1::uuid AND task_id=$2::uuid ORDER BY position ASC FOR SHARE`,
      [input.organizationId, input.taskId],
    );
    const task = toTask(row, criteria.rows);
    if (task.state !== "draft" || task.requiresCeoApproval !== true) {
      throw new TaskReadinessApprovalSnapshotConflictError("Only the current Draft task requiring CEO approval can be submitted for readiness review.");
    }
    if (task.accountableOwnerPrincipalId !== input.requesterPrincipalId) {
      throw new TaskReadinessApprovalSnapshotConflictError("The requester is no longer the task's accountable owner.");
    }
    if (["rejected", "changes_requested"].includes(task.readinessApprovalState ?? "") &&
        task.readinessApprovalPayloadHash === input.payloadHash) {
      throw new TaskReadinessApprovalSnapshotConflictError("Revise the task contract using the CEO's findings before requesting approval again.");
    }
    if (task.readinessApprovalState === "approved") {
      throw new TaskReadinessApprovalSnapshotConflictError("The task already has an approved readiness decision; refresh its current state before submitting another request.");
    }

    const provenanceResult = await client.query<PlanTaskApprovalProvenance>(
      `SELECT l.plan_id AS "planId",l.work_item_id AS "workItemId",l.source_plan_version AS "sourcePlanVersion",
        l.department_id AS "departmentId",l.accountable_manager_profile_id AS "accountableManagerProfileId",m.title AS "accountableManagerTitle",sp.title AS "suggestedSpecialistTitle",l.required_capability AS "requiredCapability",l.deliverable,
        l.evidence_requirement AS "evidenceRequirement",l.risk_level AS "riskLevel",
        l.requires_ceo_approval AS "requiresCeoApproval",l.suggested_specialist_profile_id AS "suggestedSpecialistProfileId"
       FROM public.company_work_plan_task_links l
       JOIN public.company_work_plans p ON p.organization_id=l.organization_id AND p.id=l.plan_id
       JOIN public.workforce_profiles m ON m.organization_id=l.organization_id AND m.id=l.accountable_manager_profile_id
       JOIN public.workforce_profiles sp ON sp.organization_id=l.organization_id AND sp.id=l.suggested_specialist_profile_id
       WHERE l.organization_id=$1::uuid AND l.task_id=$2::uuid
         AND l.requires_ceo_approval=true AND p.state='approved'
       FOR SHARE OF p,m,sp`,
      [input.organizationId, input.taskId],
    );
    const provenance = provenanceResult.rows[0];
    if (!provenance) {
      throw new TaskReadinessApprovalSnapshotConflictError("The approved plan provenance no longer authorizes a CEO readiness request.");
    }

    let binding: TaskReadinessApprovalBinding;
    try {
      binding = createTaskReadinessApprovalBinding(task, provenance);
    } catch (error) {
      throw new TaskReadinessApprovalSnapshotConflictError(error instanceof Error ? error.message : undefined);
    }
    if (binding.payloadHash !== input.payloadHash || binding.payloadSnapshot !== input.payloadSnapshot) {
      throw new TaskReadinessApprovalSnapshotConflictError("The task or approved-plan provenance changed before the readiness request could be persisted. Refresh the task and request approval again.");
    }
  }

  async applyApprovedReadinessInTransaction(
    client: Pick<PoolClient, "query">,
    input: { readonly organizationId: string; readonly taskId: string; readonly actorPrincipalId: string; readonly expectedTaskVersion: number; readonly payloadHash: string; readonly payloadSnapshot: string; readonly occurredAt: string },
  ): Promise<{ readonly taskId: string; readonly planId: string; readonly workItemId: string; readonly previousVersion: number; readonly newVersion: number }> {
    // Read the accountable owner without locking the task, then lock that
    // principal's active tenant membership before taking the task row lock.
    // Task edits use the same membership-before-task order; reversing it here
    // can deadlock an edit that already holds the owner membership row.
    const identity = await client.query<{ accountableOwnerPrincipalId: string | null }>(
      `SELECT accountable_owner_principal_id AS "accountableOwnerPrincipalId"
       FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid`,
      [input.organizationId, input.taskId],
    );
    const ownerPrincipalId = identity.rows[0]?.accountableOwnerPrincipalId;
    if (!ownerPrincipalId) throw new TaskReadinessApprovalConflictError("The task no longer has an accountable owner.");

    const membership = await client.query<{ authorized: boolean }>(
      "SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized",
      [input.organizationId, [ownerPrincipalId]],
    );
    if (membership.rows[0]?.authorized !== true) throw new TaskReadinessApprovalConflictError("The accountable owner is no longer an active organization member.");

    const selected = await client.query<TaskRow>(
      `SELECT ${taskSelectColumns} FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,
      [input.organizationId, input.taskId],
    );
    const row = selected.rows[0];
    if (!row) throw new TaskReadinessApprovalConflictError("The task no longer exists in this organization.");
    const criteria = await client.query<CriterionRow>(
      `SELECT criterion_id AS id,description FROM public.task_acceptance_criteria
       WHERE organization_id=$1::uuid AND task_id=$2::uuid ORDER BY position ASC FOR SHARE`,
      [input.organizationId, input.taskId],
    );
    const task = toTask(row, criteria.rows);
    if (task.accountableOwnerPrincipalId !== ownerPrincipalId) {
      throw new TaskReadinessApprovalConflictError("The task's accountable owner changed while the readiness decision was being applied. Refresh and review the task again.");
    }
    if (task.version !== input.expectedTaskVersion) throw new TaskReadinessApprovalConflictError("The task version changed after the CEO reviewed it.");
    if (task.state !== "draft" || task.requiresCeoApproval !== true) throw new TaskReadinessApprovalConflictError("The task is no longer a Draft task requiring CEO approval.");

    const provenanceResult = await client.query<PlanTaskApprovalProvenance>(
      `SELECT l.plan_id AS "planId",l.work_item_id AS "workItemId",l.source_plan_version AS "sourcePlanVersion",
        l.department_id AS "departmentId",l.accountable_manager_profile_id AS "accountableManagerProfileId",m.title AS "accountableManagerTitle",sp.title AS "suggestedSpecialistTitle",l.required_capability AS "requiredCapability",l.deliverable,
        l.evidence_requirement AS "evidenceRequirement",l.risk_level AS "riskLevel",
        l.requires_ceo_approval AS "requiresCeoApproval",l.suggested_specialist_profile_id AS "suggestedSpecialistProfileId"
       FROM public.company_work_plan_task_links l
       JOIN public.company_work_plans p ON p.organization_id=l.organization_id AND p.id=l.plan_id
       JOIN public.workforce_profiles m ON m.organization_id=l.organization_id AND m.id=l.accountable_manager_profile_id
       JOIN public.workforce_profiles sp ON sp.organization_id=l.organization_id AND sp.id=l.suggested_specialist_profile_id
       WHERE l.organization_id=$1::uuid AND l.task_id=$2::uuid
         AND l.requires_ceo_approval=true AND p.state='approved'
       FOR SHARE OF p,m,sp`,
      [input.organizationId, input.taskId],
    );
    const provenance = provenanceResult.rows[0];
    if (!provenance) throw new TaskReadinessApprovalConflictError("The approved plan provenance no longer authorizes a CEO readiness decision.");
    let binding: TaskReadinessApprovalBinding;
    try { binding = createTaskReadinessApprovalBinding(task, provenance); }
    catch (error) { throw new TaskReadinessApprovalConflictError(error instanceof Error ? error.message : undefined); }
    if (binding.payloadHash !== input.payloadHash || binding.payloadSnapshot !== input.payloadSnapshot) {
      throw new TaskReadinessApprovalConflictError("The current task contract or plan provenance does not match the immutable CEO-reviewed snapshot.");
    }
    const transition = transitionTask(task, { type: "mark_ready" }, {
      actorPrincipalId: input.actorPrincipalId,
      expectedVersion: input.expectedTaskVersion,
      occurredAt: input.occurredAt,
    });
    if (!transition.ok) throw new TaskReadinessApprovalConflictError(transition.message);
    const updated = await client.query<TaskRow>(
      `UPDATE public.tasks SET state='ready'::public.task_state,version=$4,updated_at=$5::timestamptz
       WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$3
       RETURNING ${taskColumns}`,
      [input.organizationId, input.taskId, input.expectedTaskVersion, transition.task.version, transition.task.updatedAt],
    );
    if (!updated.rows[0]) throw new TaskReadinessApprovalConflictError("The task version changed while the approved readiness transition was being committed.");
    return {
      taskId: input.taskId,
      planId: provenance.planId,
      workItemId: provenance.workItemId,
      previousVersion: input.expectedTaskVersion,
      newVersion: transition.task.version,
    };
  }

  async findPlanTaskApprovalContext(organizationId: string, taskId: string): Promise<import("../../domain/task-readiness-approval.ts").PlanTaskApprovalProvenance | null> {
    if (!UUID.test(organizationId) || !UUID.test(taskId)) return null;
    return withTenantTransaction(this.pool, organizationId, async client => {
      const result = await client.query<import("../../domain/task-readiness-approval.ts").PlanTaskApprovalProvenance>(
        `SELECT l.plan_id AS "planId",l.work_item_id AS "workItemId",l.source_plan_version AS "sourcePlanVersion",
          l.department_id AS "departmentId",l.accountable_manager_profile_id AS "accountableManagerProfileId",m.title AS "accountableManagerTitle",sp.title AS "suggestedSpecialistTitle",l.required_capability AS "requiredCapability",l.deliverable,
          l.evidence_requirement AS "evidenceRequirement",l.risk_level AS "riskLevel",
          l.requires_ceo_approval AS "requiresCeoApproval",l.suggested_specialist_profile_id AS "suggestedSpecialistProfileId"
         FROM public.company_work_plan_task_links l
         JOIN public.company_work_plans p ON p.organization_id=l.organization_id AND p.id=l.plan_id
       JOIN public.workforce_profiles m ON m.organization_id=l.organization_id AND m.id=l.accountable_manager_profile_id
       JOIN public.workforce_profiles sp ON sp.organization_id=l.organization_id AND sp.id=l.suggested_specialist_profile_id
         WHERE l.organization_id=$1::uuid AND l.task_id=$2::uuid
           AND l.requires_ceo_approval=true AND p.state='approved'`,
        [organizationId, taskId],
      );
      return result.rows[0] ?? null;
    });
  }

  async requiresPlanTaskApproval(organizationId: string, taskId: string): Promise<boolean> {
    if (!UUID.test(organizationId) || !UUID.test(taskId)) return false;
    return withTenantTransaction(this.pool, organizationId, async client => {
      const result = await client.query<{ requiresCeoApproval: boolean }>(
        `SELECT requires_ceo_approval AS "requiresCeoApproval"
         FROM public.company_work_plan_task_links
         WHERE organization_id=$1::uuid AND task_id=$2::uuid`,
        [organizationId, taskId],
      );
      return result.rows[0]?.requiresCeoApproval === true;
    });
  }

  async list(organizationId: string, page: { readonly limit: number; readonly offset: number; readonly projectId?: string }): Promise<{ readonly items: readonly Task[]; readonly total: number; readonly limit: number; readonly offset: number }> {
    if (!UUID.test(organizationId) || (page.projectId !== undefined && !UUID.test(page.projectId))) return { items: [], total: 0, limit: page.limit, offset: page.offset };
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const filter = page.projectId ? " AND project_id = $2::uuid" : "";
      const countParams = page.projectId ? [organizationId, page.projectId] : [organizationId];
      const count = await client.query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM public.tasks WHERE organization_id = $1::uuid${filter}`, countParams);
      const rows = await client.query<TaskRow>(`SELECT ${taskSelectColumns} FROM public.tasks WHERE organization_id = $1::uuid${filter}
        ORDER BY created_at DESC, id DESC LIMIT $${countParams.length + 1} OFFSET $${countParams.length + 2}`,
        [...countParams, page.limit, page.offset]);
      const ids = rows.rows.map((row) => row.id);
      const criteria = ids.length ? await client.query<CriterionRow & { taskId: string }>(`SELECT task_id AS "taskId", criterion_id AS id, description
        FROM public.task_acceptance_criteria WHERE organization_id = $1::uuid AND task_id = ANY($2::uuid[]) ORDER BY task_id, position ASC`, [organizationId, ids]) : { rows: [] as (CriterionRow & { taskId: string })[] };
      const byTask = new Map<string, AcceptanceCriterion[]>();
      for (const criterion of criteria.rows) { const values = byTask.get(criterion.taskId) ?? []; values.push({ id: criterion.id, description: criterion.description }); byTask.set(criterion.taskId, values); }
      return { items: rows.rows.map((row) => toTask(row, byTask.get(row.id) ?? [])), total: Number(count.rows[0]?.total ?? 0), limit: page.limit, offset: page.offset };
    });
  }

  async findById(organizationId: string, taskId: string): Promise<Task | null> {
    if (!UUID.test(organizationId) || !UUID.test(taskId)) return null;
    return withTenantTransaction(this.pool, organizationId, async (client: Pick<PoolClient, "query">) => {
      const found = await client.query<TaskRow>(
        `SELECT ${taskSelectColumns} FROM public.tasks
          WHERE organization_id = $1::uuid AND id = $2::uuid`,
        [organizationId, taskId],
      );
      const row = found.rows[0];
      if (!row) return null;
      const criteria = await client.query<CriterionRow>(
        `SELECT criterion_id AS id, description
           FROM public.task_acceptance_criteria
          WHERE organization_id = $1::uuid AND task_id = $2::uuid
          ORDER BY position ASC`,
        [organizationId, taskId],
      );
      return toTask(row, criteria.rows);
    });
  }

  async update(task: Task, expectedVersion: number): Promise<Task | null> {
    try {
      return await withTenantTransaction(this.pool, task.organizationId, async (client: Pick<PoolClient, "query">) => {
        const readinessLockKey = task.organizationId + ":task.ready:" + task.id;
        await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [readinessLockKey]);
        if (task.accountableOwnerPrincipalId) {
          await this.assertActiveMemberships(client, task.organizationId, [task.accountableOwnerPrincipalId], "owner");
        }
        if (task.assigneePrincipalId) {
          await this.assertActiveMemberships(client, task.organizationId, [task.assigneePrincipalId], "assignee");
        }

        const locked = await client.query<TaskRow>(
          `SELECT ${taskSelectColumns} FROM public.tasks WHERE organization_id=$1::uuid AND id=$2::uuid FOR UPDATE`,
          [task.organizationId, task.id],
        );
        const current = locked.rows[0];
        if (!current || Number(current.version) !== expectedVersion) return null;
        if (current.readinessApproval?.state === "requested") throw new TaskReadinessApprovalPendingError();

        const updated = await client.query<TaskRow>(
          `UPDATE public.tasks SET
             title=$4, description=$5, accountable_owner_principal_id=$6::uuid,
             assignee_principal_id=$7::uuid, state=$8::public.task_state,
             version=$9, work_cycle=$10, active_execution_run_id=$11::uuid,
             blockers=$12::jsonb, evidence=$13::jsonb,
             submitted_by_principal_id=$14::uuid, review=$15::jsonb,
             failure_reason=$16, cancellation_reason=$17,
             scope_resource_type=$18, scope_resource_id=$19, updated_at=$20::timestamptz
           WHERE organization_id=$1::uuid AND id=$2::uuid AND version=$3
           RETURNING ${taskColumns}`,
          [
            task.organizationId, task.id, expectedVersion, task.title, task.description,
            task.accountableOwnerPrincipalId, task.assigneePrincipalId, task.state,
            task.version, task.workCycle, task.activeExecutionRunId, JSON.stringify(task.blockers),
            JSON.stringify(task.evidence), task.submittedByPrincipalId,
            task.review ? JSON.stringify(task.review) : null, task.failureReason,
            task.cancellationReason, task.scope?.resourceType ?? null,
            task.scope?.resourceId ?? null, task.updatedAt,
          ],
        );
        const row = updated.rows[0];
        if (!row) return null;
        await this.replaceCriteria(client, task.organizationId, task.id, task.acceptanceCriteria);
        return toTask(row, task.acceptanceCriteria, { requiresCeoApproval: task.requiresCeoApproval ?? false, readinessApprovalId: task.readinessApprovalId, readinessApprovalState: task.readinessApprovalState, readinessApprovalPayloadHash: task.readinessApprovalPayloadHash });
      });
    } catch (error) {
      if (error instanceof TaskPrincipalNotActiveMemberError || error instanceof TaskVersionConflictError || error instanceof TaskReadinessApprovalPendingError) throw error;
      throw error;
    }
  }

  private async assertActiveMemberships(
    client: Pick<PoolClient, "query">,
    organizationId: string,
    principalIds: readonly string[],
    role: "owner" | "assignee",
  ): Promise<void> {
    if (principalIds.length === 0) return;
    const required=[...new Set(principalIds)].sort();
    const result=await client.query<{authorized:boolean}>(
      "SELECT public.company_os_lock_active_tenant_principals($1::uuid,$2::uuid[]) AS authorized",
      [organizationId,required],
    );
    if(result.rows[0]?.authorized!==true)throw new TaskPrincipalNotActiveMemberError(role);
  }

  private async replaceCriteria(
    client: Pick<PoolClient, "query">,
    organizationId: string,
    taskId: string,
    criteria: readonly AcceptanceCriterion[],
  ): Promise<void> {
    await client.query(
      `DELETE FROM public.task_acceptance_criteria
        WHERE organization_id=$1::uuid AND task_id=$2::uuid`,
      [organizationId, taskId],
    );
    for (let position = 0; position < criteria.length; position += 1) {
      const criterion = criteria[position];
      if (!criterion) continue;
      await client.query(
        `INSERT INTO public.task_acceptance_criteria
          (organization_id, task_id, criterion_id, position, description)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5)`,
        [organizationId, taskId, criterion.id, position, criterion.description],
      );
    }
  }
}
