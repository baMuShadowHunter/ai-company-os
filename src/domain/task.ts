export type TaskState =
  | "draft"
  | "ready"
  | "assigned"
  | "in_progress"
  | "blocked"
  | "review"
  | "completed"
  | "failed"
  | "cancelled";

export interface ResourceScope {
  readonly resourceType: string;
  readonly resourceId: string;
}

export interface AcceptanceCriterion {
  readonly id: string;
  readonly description: string;
}

export interface TaskBlocker {
  readonly id: string;
  readonly reason: string;
}

export interface EvidenceReference {
  readonly criterionId: string;
  readonly artifactId: string;
}

export interface TaskReview {
  readonly outcome: "passed" | "changes_requested";
  readonly reviewerPrincipalId: string;
  readonly findings: readonly string[];
  readonly reviewedAt: string;
}

export interface Task {
  readonly id: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly title: string;
  readonly description: string;
  readonly createdByPrincipalId: string;
  readonly accountableOwnerPrincipalId: string | null;
  readonly state: TaskState;
  readonly version: number;
  readonly workCycle: number;
  readonly scope: ResourceScope | null;
  readonly acceptanceCriteria: readonly AcceptanceCriterion[];
  readonly assigneePrincipalId: string | null;
  /** Derived from immutable plan-task provenance; never supplied by a browser write. */
  readonly requiresCeoApproval?: boolean;
  readonly readinessApprovalId?: string | null;
  readonly readinessApprovalState?: string | null;
  readonly readinessApprovalPayloadHash?: string | null;
  readonly activeExecutionRunId: string | null;
  readonly blockers: readonly TaskBlocker[];
  readonly evidence: readonly EvidenceReference[];
  readonly submittedByPrincipalId: string | null;
  readonly review: TaskReview | null;
  readonly failureReason: string | null;
  readonly cancellationReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewDraftTask {
  readonly id: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly title: string;
  readonly description: string;
  readonly createdByPrincipalId: string;
  readonly accountableOwnerPrincipalId?: string | null;
  readonly scope?: ResourceScope | null;
  readonly acceptanceCriteria?: readonly AcceptanceCriterion[];
  readonly createdAt: string;
}

export interface TransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type TaskCommand =
  | {
      readonly type: "revise_draft";
      readonly title: string;
      readonly description: string;
      readonly accountableOwnerPrincipalId: string | null;
      readonly scope: ResourceScope | null;
      readonly acceptanceCriteria: readonly AcceptanceCriterion[];
    }
  | { readonly type: "mark_ready" }
  | { readonly type: "assign"; readonly assigneePrincipalId: string }
  | { readonly type: "start"; readonly executionRunId: string }
  | {
      readonly type: "block";
      readonly reason: string;
      readonly blockers: readonly TaskBlocker[];
    }
  | {
      readonly type: "resume";
      readonly resolvedBlockerIds: readonly string[];
    }
  | {
      readonly type: "submit_for_review";
      readonly evidence: readonly EvidenceReference[];
    }
  | {
      readonly type: "review";
      readonly outcome: "passed" | "changes_requested";
      readonly findings: readonly string[];
    }
  | { readonly type: "fail"; readonly reason: string }
  | { readonly type: "reopen"; readonly reason: string }
  | { readonly type: "cancel"; readonly reason: string };

export type TaskTransitionErrorCode =
  | "invalid_context"
  | "version_conflict"
  | "invalid_transition"
  | "missing_task_details"
  | "missing_accountable_owner"
  | "missing_scope"
  | "missing_acceptance_criteria"
  | "invalid_assignee"
  | "invalid_execution_run"
  | "invalid_blockers"
  | "unresolved_blockers"
  | "missing_evidence"
  | "incomplete_evidence"
  | "reviewer_not_independent"
  | "invalid_review_payload"
  | "missing_review_findings"
  | "missing_reason"
  | "failed_task_cancellation_undefined";

export interface TaskTransitionEvent {
  readonly type: "task.transitioned";
  readonly taskId: string;
  readonly organizationId: string;
  readonly from: TaskState;
  readonly to: TaskState;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly workCycle: number;
  readonly reason: string;
}

export type TaskTransitionResult =
  | {
      readonly ok: true;
      readonly task: Task;
      readonly event: TaskTransitionEvent;
    }
  | {
      readonly ok: false;
      readonly code: TaskTransitionErrorCode;
      readonly message: string;
    };

export function createDraftTask(input: NewDraftTask): Task {
  if (!input || typeof input !== "object") {
    throw new TypeError("A draft task input object is required.");
  }
  if (
    !nonBlank(input.id) ||
    !nonBlank(input.organizationId) ||
    !nonBlank(input.projectId) ||
    !nonBlank(input.createdByPrincipalId) ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Task ID, organization, project, creator and valid creation timestamp are required.");
  }
  return {
    id: input.id,
    organizationId: input.organizationId,
    projectId: input.projectId,
    title: input.title,
    description: input.description,
    createdByPrincipalId: input.createdByPrincipalId,
    accountableOwnerPrincipalId: input.accountableOwnerPrincipalId ?? null,
    state: "draft",
    version: 0,
    workCycle: 1,
    scope: input.scope ? { ...input.scope } : null,
    acceptanceCriteria: input.acceptanceCriteria ? [...input.acceptanceCriteria] : [],
    assigneePrincipalId: null,
    requiresCeoApproval: false,
    readinessApprovalId: null,
    readinessApprovalState: null,
    readinessApprovalPayloadHash: null,
    activeExecutionRunId: null,
    blockers: [],
    evidence: [],
    submittedByPrincipalId: null,
    review: null,
    failureReason: null,
    cancellationReason: null,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

function failure(
  code: TaskTransitionErrorCode,
  message: string,
): TaskTransitionResult {
  return { ok: false, code, message };
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function isAcceptanceCriterion(value: unknown): value is AcceptanceCriterion {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AcceptanceCriterion>;
  return nonBlank(candidate.id) && nonBlank(candidate.description);
}

function isTaskBlocker(value: unknown): value is TaskBlocker {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<TaskBlocker>;
  return nonBlank(candidate.id) && nonBlank(candidate.reason);
}

function validEvidence(
  evidence: unknown,
  criteria: readonly AcceptanceCriterion[],
): TaskTransitionErrorCode | null {
  if (!Array.isArray(evidence) || evidence.length === 0) return "missing_evidence";

  const criterionIds = new Set(criteria.map((criterion) => criterion.id));
  const covered = new Set<string>();
  const artifactPairs = new Set<string>();

  for (const candidate of evidence) {
    if (!candidate || typeof candidate !== "object") return "incomplete_evidence";
    const item = candidate as Partial<EvidenceReference>;
    if (
      !nonBlank(item.criterionId) ||
      !nonBlank(item.artifactId) ||
      !criterionIds.has(item.criterionId)
    ) {
      return "incomplete_evidence";
    }

    const pair = `${item.criterionId}\u0000${item.artifactId}`;
    if (artifactPairs.has(pair)) return "incomplete_evidence";
    artifactPairs.add(pair);
    covered.add(item.criterionId);
  }

  return criteria.every((criterion) => covered.has(criterion.id))
    ? null
    : "incomplete_evidence";
}

function invalidTransition(task: Task, command: TaskCommand): TaskTransitionResult {
  return failure(
    "invalid_transition",
    `Command ${command.type} is not valid while task is ${task.state}.`,
  );
}

/**
 * Applies a deterministic business-state transition.
 *
 * This function does not authenticate actors, authorize actions, verify external
 * dependencies, inspect artifacts, persist state, or publish events. Those are
 * application/infrastructure responsibilities and must be completed before
 * calling this function. In particular, evidence references must be verified
 * by the evidence service and reviewer eligibility by the authorization service.
 */
export function transitionTask(
  task: Task,
  command: TaskCommand,
  context: TransitionContext,
): TaskTransitionResult {
  if (!task || typeof task !== "object") {
    return failure("invalid_context", "A valid task aggregate is required.");
  }
  if (!command || typeof command !== "object" || !nonBlank((command as { type?: unknown }).type)) {
    return failure("invalid_transition", "A recognized task command is required.");
  }
  if (!context || typeof context !== "object") {
    return failure("invalid_context", "A verified transition context is required.");
  }
  if (
    !nonBlank(context.actorPrincipalId) ||
    !Number.isInteger(context.expectedVersion) ||
    context.expectedVersion < 0 ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_context", "Actor, expected version and valid timestamp are required.");
  }

  if (context.expectedVersion !== task.version) {
    return failure(
      "version_conflict",
      `Expected version ${context.expectedVersion}; current version is ${task.version}.`,
    );
  }

  let patch: Partial<Task> = {};
  let reason: string = command.type;

  switch (command.type) {
    case "revise_draft": {
      if (task.state !== "draft") return invalidTransition(task, command);
      if (
        !Array.isArray(command.acceptanceCriteria) ||
        command.acceptanceCriteria.some((criterion) => !isAcceptanceCriterion(criterion))
      ) {
        return failure("missing_acceptance_criteria", "Draft acceptance criteria must be a valid array.");
      }
      patch = {
        title: command.title,
        description: command.description,
        accountableOwnerPrincipalId: command.accountableOwnerPrincipalId,
        scope: command.scope ? { ...command.scope } : null,
        acceptanceCriteria: [...command.acceptanceCriteria],
      };
      reason = "Draft details revised.";
      break;
    }

    case "mark_ready": {
      if (task.state !== "draft") return invalidTransition(task, command);
      if (!nonBlank(task.title) || !nonBlank(task.description)) {
        return failure("missing_task_details", "A task title and description are required before scheduling.");
      }
      if (
        !task.accountableOwnerPrincipalId ||
        !nonBlank(task.accountableOwnerPrincipalId)
      ) {
        return failure("missing_accountable_owner", "An accountable owner is required before scheduling.");
      }
      if (!task.scope || !nonBlank(task.scope.resourceType) || !nonBlank(task.scope.resourceId)) {
        return failure("missing_scope", "A concrete resource scope is required before scheduling.");
      }
      if (
        !Array.isArray(task.acceptanceCriteria) ||
        task.acceptanceCriteria.length === 0 ||
        task.acceptanceCriteria.some((criterion) => !isAcceptanceCriterion(criterion)) ||
        new Set(task.acceptanceCriteria.map((criterion) => criterion.id)).size !==
          task.acceptanceCriteria.length
      ) {
        return failure(
          "missing_acceptance_criteria",
          "At least one uniquely identified acceptance criterion is required.",
        );
      }
      reason = "Acceptance criteria and task scope validated.";
      patch = { state: "ready" };
      break;
    }

    case "assign": {
      if (task.state !== "ready") return invalidTransition(task, command);
      if (!nonBlank(command.assigneePrincipalId)) {
        return failure("invalid_assignee", "A non-empty assignee principal ID is required.");
      }
      patch = { state: "assigned", assigneePrincipalId: command.assigneePrincipalId };
      reason = `Assigned to ${command.assigneePrincipalId}.`;
      break;
    }

    case "start": {
      if (task.state !== "assigned") return invalidTransition(task, command);
      if (!nonBlank(command.executionRunId)) {
        return failure("invalid_execution_run", "An admitted execution run ID is required.");
      }
      patch = { state: "in_progress", activeExecutionRunId: command.executionRunId };
      reason = `Execution run ${command.executionRunId} admitted.`;
      break;
    }

    case "block": {
      if (task.state !== "in_progress") return invalidTransition(task, command);
      if (
        !nonBlank(command.reason) ||
        !Array.isArray(command.blockers) ||
        command.blockers.length === 0 ||
        command.blockers.some((blocker) => !isTaskBlocker(blocker)) ||
        new Set(command.blockers.map((blocker) => blocker.id)).size !== command.blockers.length
      ) {
        return failure("invalid_blockers", "A blocking reason and unique, identified blockers are required.");
      }
      patch = { state: "blocked", blockers: [...command.blockers] };
      reason = command.reason;
      break;
    }

    case "resume": {
      if (task.state !== "blocked") return invalidTransition(task, command);
      if (!Array.isArray(command.resolvedBlockerIds)) {
        return failure("unresolved_blockers", "Resolved blocker IDs must be provided as an array.");
      }
      const currentIds = new Set(task.blockers.map((blocker) => blocker.id));
      const resolvedIds = new Set(command.resolvedBlockerIds);
      if (
        currentIds.size === 0 ||
        resolvedIds.size !== command.resolvedBlockerIds.length ||
        [...resolvedIds].some((id) => !currentIds.has(id)) ||
        [...currentIds].some((id) => !resolvedIds.has(id))
      ) {
        return failure(
          "unresolved_blockers",
          "Every current blocker must be independently verified as resolved before resuming.",
        );
      }
      patch = { state: "in_progress", blockers: [] };
      reason = "All declared blockers resolved and execution re-admitted.";
      break;
    }

    case "submit_for_review": {
      if (task.state !== "in_progress") return invalidTransition(task, command);
      if (!task.activeExecutionRunId) {
        return failure("invalid_execution_run", "An active execution run is required for review submission.");
      }
      const evidenceError = validEvidence(command.evidence, task.acceptanceCriteria);
      if (evidenceError) {
        return failure(
          evidenceError,
          "Evidence references must cover every acceptance criterion and contain no invalid or duplicate references.",
        );
      }
      patch = {
        state: "review",
        evidence: [...command.evidence],
        submittedByPrincipalId: context.actorPrincipalId,
        review: null,
      };
      reason = "Evidence bundle submitted for independent review.";
      break;
    }

    case "review": {
      if (task.state !== "review") return invalidTransition(task, command);
      if (command.outcome !== "passed" && command.outcome !== "changes_requested") {
        return failure("invalid_review_payload", "A supported review outcome is required.");
      }
      const reviewerPrincipalId = context.actorPrincipalId;
      if (task.submittedByPrincipalId && reviewerPrincipalId === task.submittedByPrincipalId) {
        return failure(
          "reviewer_not_independent",
          "The submitter cannot independently review their own submission.",
        );
      }
      if (!Array.isArray(command.findings)) {
        return failure("invalid_review_payload", "Review findings must be provided as an array.");
      }
      if (
        command.outcome === "changes_requested" &&
        (command.findings.length === 0 || command.findings.some((finding) => !nonBlank(finding)))
      ) {
        return failure("missing_review_findings", "Actionable findings are required when requesting changes.");
      }
      if (command.outcome === "passed" && task.blockers.length > 0) {
        return failure("unresolved_blockers", "A task with unresolved blockers cannot be completed.");
      }

      const review: TaskReview = {
        outcome: command.outcome,
        reviewerPrincipalId,
        findings: [...command.findings],
        reviewedAt: context.occurredAt,
      };

      patch =
        command.outcome === "passed"
          ? { state: "completed", review }
          : { state: "in_progress", review };
      reason =
        command.outcome === "passed"
          ? "Independent review passed."
          : "Changes requested by independent reviewer.";
      break;
    }

    case "fail": {
      if (task.state !== "in_progress") return invalidTransition(task, command);
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A failure reason is required.");
      }
      patch = { state: "failed", failureReason: command.reason };
      reason = command.reason;
      break;
    }

    case "reopen": {
      if (task.state !== "failed") return invalidTransition(task, command);
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A reason is required to reopen a failed task.");
      }
      patch = {
        state: "ready",
        workCycle: task.workCycle + 1,
        assigneePrincipalId: null,
        activeExecutionRunId: null,
        blockers: [],
        evidence: [],
        submittedByPrincipalId: null,
        review: null,
        failureReason: null,
        cancellationReason: null,
      };
      reason = `Reopened as work cycle ${task.workCycle + 1}: ${command.reason}`;
      break;
    }

    case "cancel": {
      if (task.state === "completed" || task.state === "cancelled") {
        return invalidTransition(task, command);
      }
      if (task.state === "failed") {
        return failure(
          "failed_task_cancellation_undefined",
          "Cancellation from Failed is intentionally unsupported until its lifecycle semantics are decided.",
        );
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A cancellation reason is required.");
      }
      patch = { state: "cancelled", cancellationReason: command.reason };
      reason = command.reason;
      break;
    }

    default:
      return failure("invalid_transition", "Unknown task command type.");
  }

  const nextTask: Task = {
    ...task,
    ...patch,
    version: task.version + 1,
    updatedAt: context.occurredAt,
  };

  const event: TaskTransitionEvent = {
    type: "task.transitioned",
    taskId: task.id,
    organizationId: task.organizationId,
    from: task.state,
    to: nextTask.state,
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: task.version,
    newVersion: nextTask.version,
    workCycle: nextTask.workCycle,
    reason,
  };

  return { ok: true, task: nextTask, event };
}
