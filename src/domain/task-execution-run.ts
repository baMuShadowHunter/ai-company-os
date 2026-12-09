export type TaskExecutionRunState =
  | "created"
  | "queued"
  | "running"
  | "awaiting_review"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface ExecutionRunReview {
  readonly outcome: "passed" | "changes_requested";
  readonly reviewerPrincipalId: string;
  readonly evidenceIds: readonly string[];
  readonly findings: readonly string[];
  readonly reviewedAt: string;
}

export interface TaskExecutionRun {
  readonly id: string;
  readonly organizationId: string;
  readonly taskId: string;
  readonly state: TaskExecutionRunState;
  readonly version: number;
  readonly maxAttempts: number;
  readonly attemptsUsed: number;
  readonly attemptIds: readonly string[];
  readonly currentAttemptId: string | null;
  readonly currentGeneration: number;
  readonly currentWorkerPrincipalId: string | null;
  readonly submittedArtifactIds: readonly string[];
  readonly review: ExecutionRunReview | null;
  readonly failureReason: string | null;
  readonly cancellationReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewTaskExecutionRun {
  readonly id: string;
  readonly organizationId: string;
  readonly taskId: string;
  readonly maxAttempts: number;
  readonly createdAt: string;
}

export interface TaskExecutionRunTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type TaskExecutionRunCommand =
  | { readonly type: "queue" }
  | {
      readonly type: "claim_attempt";
      readonly attemptId: string;
      readonly generation: number;
      readonly workerPrincipalId: string;
    }
  | {
      readonly type: "submit";
      readonly attemptId: string;
      readonly generation: number;
      readonly artifactIds: readonly string[];
    }
  | {
      readonly type: "review";
      readonly attemptId: string;
      readonly generation: number;
      readonly outcome: "passed" | "changes_requested";
      readonly evidenceIds: readonly string[];
      readonly findings: readonly string[];
    }
  | {
      readonly type: "fail";
      readonly attemptId: string;
      readonly generation: number;
      readonly reason: string;
      readonly retryable: boolean;
    }
  | {
      readonly type: "cancel";
      readonly reason: string;
      readonly fencedAttemptId: string | null;
      readonly fencedGeneration: number | null;
    };

export type TaskExecutionRunErrorCode =
  | "invalid_context"
  | "invalid_transition"
  | "version_conflict"
  | "invalid_run"
  | "invalid_attempt"
  | "attempt_budget_exhausted"
  | "invalid_generation"
  | "attempt_mismatch"
  | "worker_mismatch"
  | "missing_artifacts"
  | "invalid_artifacts"
  | "invalid_review"
  | "reviewer_not_independent"
  | "missing_review_findings"
  | "missing_review_evidence"
  | "missing_reason"
  | "active_attempt_not_fenced";

export interface TaskExecutionRunTransitionEvent {
  readonly type: "task_execution_run.transitioned";
  readonly taskExecutionRunId: string;
  readonly organizationId: string;
  readonly taskId: string;
  readonly from: TaskExecutionRunState;
  readonly to: TaskExecutionRunState;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly currentGeneration: number;
  readonly reason: string;
}

export type TaskExecutionRunTransitionResult =
  | {
      readonly ok: true;
      readonly run: TaskExecutionRun;
      readonly event: TaskExecutionRunTransitionEvent;
    }
  | {
      readonly ok: false;
      readonly code: TaskExecutionRunErrorCode;
      readonly message: string;
    };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function failure(
  code: TaskExecutionRunErrorCode,
  message: string,
): TaskExecutionRunTransitionResult {
  return { ok: false, code, message };
}

function invalidTransition(
  run: TaskExecutionRun,
  command: TaskExecutionRunCommand,
): TaskExecutionRunTransitionResult {
  return failure(
    "invalid_transition",
    `Command ${command.type} is not valid while execution run is ${run.state}.`,
  );
}

function uniqueNonBlankStrings(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => nonBlank(item)) &&
    new Set(value).size === value.length
  );
}

function validOptionalStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => nonBlank(item)) &&
    new Set(value).size === value.length
  );
}

export function createTaskExecutionRun(input: NewTaskExecutionRun): TaskExecutionRun {
  if (
    !input ||
    typeof input !== "object" ||
    !nonBlank(input.id) ||
    !nonBlank(input.organizationId) ||
    !nonBlank(input.taskId) ||
    !Number.isInteger(input.maxAttempts) ||
    input.maxAttempts < 1 ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Execution run identity, positive retry budget and valid timestamp are required.");
  }

  return {
    id: input.id,
    organizationId: input.organizationId,
    taskId: input.taskId,
    state: "created",
    version: 0,
    maxAttempts: input.maxAttempts,
    attemptsUsed: 0,
    attemptIds: [],
    currentAttemptId: null,
    currentGeneration: 0,
    currentWorkerPrincipalId: null,
    submittedArtifactIds: [],
    review: null,
    failureReason: null,
    cancellationReason: null,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

/**
 * Applies a deterministic TaskExecutionRun lifecycle transition.
 *
 * This module does not atomically create/fence ExecutionAttempt aggregates,
 * allocate globally monotonic generations, prove an attempt is fenced, verify
 * evidence, or authorize retry policy. The application must coordinate the run
 * and attempt records in one database transaction and supply verified policy
 * facts. In particular, retryable is a policy result, not a worker assertion.
 */
export function transitionTaskExecutionRun(
  run: TaskExecutionRun,
  command: TaskExecutionRunCommand,
  context: TaskExecutionRunTransitionContext,
): TaskExecutionRunTransitionResult {
  if (!run || typeof run !== "object") {
    return failure("invalid_context", "A valid task execution run aggregate is required.");
  }
  if (!command || typeof command !== "object" || !nonBlank((command as { type?: unknown }).type)) {
    return failure("invalid_transition", "A recognized task execution run command is required.");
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

  if (context.expectedVersion !== run.version) {
    return failure(
      "version_conflict",
      `Expected version ${context.expectedVersion}; current version is ${run.version}.`,
    );
  }

  let patch: Partial<TaskExecutionRun> = {};
  let reason: string = command.type;

  switch (command.type) {
    case "queue": {
      if (run.state !== "created") return invalidTransition(run, command);
      patch = { state: "queued" };
      reason = "Execution run admitted to the queue.";
      break;
    }

    case "claim_attempt": {
      if (run.state !== "queued") return invalidTransition(run, command);
      if (!nonBlank(command.attemptId) || !nonBlank(command.workerPrincipalId)) {
        return failure("invalid_attempt", "Attempt and worker identities are required.");
      }
      if (run.attemptIds.includes(command.attemptId)) {
        return failure("invalid_attempt", "An attempt ID cannot be reused within one execution run.");
      }
      if (run.attemptsUsed >= run.maxAttempts) {
        return failure("attempt_budget_exhausted", "The execution run has exhausted its attempt budget.");
      }
      if (!Number.isInteger(command.generation) || command.generation <= run.currentGeneration) {
        return failure("invalid_generation", "New attempt generation must be strictly increasing.");
      }
      patch = {
        state: "running",
        attemptsUsed: run.attemptsUsed + 1,
        attemptIds: [...run.attemptIds, command.attemptId],
        currentAttemptId: command.attemptId,
        currentGeneration: command.generation,
        currentWorkerPrincipalId: command.workerPrincipalId,
        submittedArtifactIds: [],
        review: null,
        failureReason: null,
      };
      reason = `Attempt ${command.attemptId} claimed at generation ${command.generation}.`;
      break;
    }

    case "submit": {
      if (run.state !== "running") return invalidTransition(run, command);
      if (
        command.attemptId !== run.currentAttemptId ||
        command.generation !== run.currentGeneration
      ) {
        return failure("attempt_mismatch", "Submission must match the current attempt and generation.");
      }
      if (context.actorPrincipalId !== run.currentWorkerPrincipalId) {
        return failure("worker_mismatch", "Only the current worker may submit this execution run.");
      }
      if (!Array.isArray(command.artifactIds) || command.artifactIds.length === 0) {
        return failure("missing_artifacts", "At least one submitted artifact is required.");
      }
      if (!uniqueNonBlankStrings(command.artifactIds)) {
        return failure("invalid_artifacts", "Submitted artifact IDs must be unique non-empty strings.");
      }
      patch = {
        state: "awaiting_review",
        submittedArtifactIds: [...command.artifactIds],
      };
      reason = "Current attempt submitted output for independent review.";
      break;
    }

    case "review": {
      if (run.state !== "awaiting_review") return invalidTransition(run, command);
      if (
        command.attemptId !== run.currentAttemptId ||
        command.generation !== run.currentGeneration
      ) {
        return failure("attempt_mismatch", "Review must target the current submitted attempt and generation.");
      }
      if (context.actorPrincipalId === run.currentWorkerPrincipalId) {
        return failure("reviewer_not_independent", "The worker cannot independently review its own execution.");
      }
      if (
        command.outcome !== "passed" &&
        command.outcome !== "changes_requested"
      ) {
        return failure("invalid_review", "A supported review outcome is required.");
      }
      if (!Array.isArray(command.findings) || command.findings.some((finding) => !nonBlank(finding))) {
        return failure("invalid_review", "Review findings must be an array of non-empty text values.");
      }
      if (
        command.outcome === "changes_requested" &&
        command.findings.length === 0
      ) {
        return failure("missing_review_findings", "Actionable findings are required when requesting changes.");
      }
      if (
        command.outcome === "passed" &&
        !uniqueNonBlankStrings(command.evidenceIds)
      ) {
        return failure("missing_review_evidence", "Passing review requires unique verification evidence references.");
      }
      if (command.outcome === "changes_requested" && !validOptionalStringArray(command.evidenceIds)) {
        return failure("invalid_review", "Review evidence references must be unique non-empty strings when supplied.");
      }

      const review: ExecutionRunReview = {
        outcome: command.outcome,
        reviewerPrincipalId: context.actorPrincipalId,
        evidenceIds: [...command.evidenceIds],
        findings: [...command.findings],
        reviewedAt: context.occurredAt,
      };
      patch =
        command.outcome === "passed"
          ? {
              state: "succeeded",
              review,
              currentAttemptId: null,
              currentWorkerPrincipalId: null,
            }
          : {
              state: "queued",
              review,
              currentAttemptId: null,
              currentWorkerPrincipalId: null,
            };
      reason =
        command.outcome === "passed"
          ? "Independent review accepted the execution run."
          : "Independent review requested rework and returned the run to the queue.";
      break;
    }

    case "fail": {
      if (run.state !== "running") return invalidTransition(run, command);
      if (
        command.attemptId !== run.currentAttemptId ||
        command.generation !== run.currentGeneration
      ) {
        return failure("attempt_mismatch", "Failure must target the current attempt and generation.");
      }
      if (!nonBlank(command.reason) || typeof command.retryable !== "boolean") {
        return failure("missing_reason", "A failure reason and verified retry disposition are required.");
      }
      const canRetry = command.retryable && run.attemptsUsed < run.maxAttempts;
      patch = {
        state: canRetry ? "queued" : "failed",
        currentAttemptId: null,
        currentWorkerPrincipalId: null,
        failureReason: command.reason,
      };
      reason = canRetry
        ? `Retryable failure; ${run.maxAttempts - run.attemptsUsed} attempt(s) remain.`
        : command.reason;
      break;
    }

    case "cancel": {
      if (
        run.state === "succeeded" ||
        run.state === "failed" ||
        run.state === "cancelled"
      ) {
        return invalidTransition(run, command);
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A cancellation reason is required.");
      }
      if (run.currentAttemptId) {
        if (
          command.fencedAttemptId !== run.currentAttemptId ||
          command.fencedGeneration !== run.currentGeneration
        ) {
          return failure(
            "active_attempt_not_fenced",
            "The active attempt must be fenced in the same transaction before the run is cancelled.",
          );
        }
      } else if (command.fencedAttemptId !== null || command.fencedGeneration !== null) {
        return failure("active_attempt_not_fenced", "No active attempt exists to fence.");
      }
      patch = {
        state: "cancelled",
        currentAttemptId: null,
        currentWorkerPrincipalId: null,
        cancellationReason: command.reason,
      };
      reason = command.reason;
      break;
    }

    default:
      return failure("invalid_transition", "Unknown task execution run command type.");
  }

  const nextRun: TaskExecutionRun = {
    ...run,
    ...patch,
    version: run.version + 1,
    updatedAt: context.occurredAt,
  };

  const event: TaskExecutionRunTransitionEvent = {
    type: "task_execution_run.transitioned",
    taskExecutionRunId: run.id,
    organizationId: run.organizationId,
    taskId: run.taskId,
    from: run.state,
    to: nextRun.state,
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: run.version,
    newVersion: nextRun.version,
    currentGeneration: nextRun.currentGeneration,
    reason,
  };

  return { ok: true, run: nextRun, event };
}
