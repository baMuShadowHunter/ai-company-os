export type ExecutionAttemptState =
  | "created"
  | "claimed"
  | "running"
  | "submitted"
  | "succeeded"
  | "failed"
  | "expired"
  | "fenced"
  | "cancelled";

export interface ClaimTokenDigest {
  readonly algorithm: string;
  readonly digest: string;
}

export interface ExecutionAttempt {
  readonly id: string;
  readonly organizationId: string;
  readonly taskId: string;
  readonly taskExecutionRunId: string;
  readonly attemptNumber: number;
  readonly state: ExecutionAttemptState;
  readonly version: number;
  readonly generation: number;
  readonly workerPrincipalId: string | null;
  readonly runtimeInstanceId: string | null;
  readonly claimTokenDigest: ClaimTokenDigest | null;
  readonly leaseExpiresAt: string | null;
  readonly workspaceId: string | null;
  readonly submittedArtifactIds: readonly string[];
  readonly verificationEvidenceIds: readonly string[];
  readonly fencedByGeneration: number | null;
  readonly failureReason: string | null;
  readonly cancellationReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly startedAt: string | null;
  readonly submittedAt: string | null;
  readonly endedAt: string | null;
}

export interface NewExecutionAttempt {
  readonly id: string;
  readonly organizationId: string;
  readonly taskId: string;
  readonly taskExecutionRunId: string;
  readonly attemptNumber: number;
  readonly createdAt: string;
}

export interface ExecutionAttemptTransitionContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type ExecutionAttemptCommand =
  | {
      readonly type: "claim";
      readonly workerPrincipalId: string;
      readonly runtimeInstanceId: string;
      readonly generation: number;
      readonly claimTokenDigest: ClaimTokenDigest;
      readonly leaseExpiresAt: string;
      readonly workspaceId: string;
    }
  | { readonly type: "start"; readonly generation: number }
  | { readonly type: "renew"; readonly generation: number; readonly leaseExpiresAt: string }
  | {
      readonly type: "submit";
      readonly generation: number;
      readonly artifactIds: readonly string[];
    }
  | {
      readonly type: "verify";
      readonly generation: number;
      readonly evidenceIds: readonly string[];
    }
  | { readonly type: "fail"; readonly reason: string }
  | { readonly type: "expire" }
  | { readonly type: "fence"; readonly newGeneration: number }
  | { readonly type: "cancel"; readonly reason: string };

export type ExecutionAttemptErrorCode =
  | "invalid_context"
  | "invalid_transition"
  | "version_conflict"
  | "invalid_attempt"
  | "invalid_claim"
  | "invalid_generation"
  | "worker_mismatch"
  | "lease_expired"
  | "invalid_lease"
  | "missing_artifacts"
  | "invalid_artifacts"
  | "reviewer_not_independent"
  | "missing_verification_evidence"
  | "missing_reason"
  | "not_expired"
  | "invalid_fence_generation";

export interface ExecutionAttemptTransitionEvent {
  readonly type: "execution_attempt.transitioned";
  readonly attemptId: string;
  readonly organizationId: string;
  readonly taskExecutionRunId: string;
  readonly from: ExecutionAttemptState;
  readonly to: ExecutionAttemptState;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number;
  readonly newVersion: number;
  readonly generation: number;
  readonly reason: string;
}

export type ExecutionAttemptTransitionResult =
  | {
      readonly ok: true;
      readonly attempt: ExecutionAttempt;
      readonly event: ExecutionAttemptTransitionEvent;
    }
  | {
      readonly ok: false;
      readonly code: ExecutionAttemptErrorCode;
      readonly message: string;
    };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function failure(
  code: ExecutionAttemptErrorCode,
  message: string,
): ExecutionAttemptTransitionResult {
  return { ok: false, code, message };
}

function invalidTransition(
  attempt: ExecutionAttempt,
  command: ExecutionAttemptCommand,
): ExecutionAttemptTransitionResult {
  return failure(
    "invalid_transition",
    `Command ${command.type} is not valid while attempt is ${attempt.state}.`,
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

function validClaimTokenDigest(value: unknown): value is ClaimTokenDigest {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ClaimTokenDigest>;
  return nonBlank(candidate.algorithm) && nonBlank(candidate.digest);
}

function workerMatches(
  attempt: ExecutionAttempt,
  commandGeneration: number,
  actorPrincipalId: string,
): boolean {
  return (
    Number.isInteger(commandGeneration) &&
    commandGeneration === attempt.generation &&
    attempt.workerPrincipalId === actorPrincipalId
  );
}

export function createExecutionAttempt(input: NewExecutionAttempt): ExecutionAttempt {
  if (
    !input ||
    typeof input !== "object" ||
    !nonBlank(input.id) ||
    !nonBlank(input.organizationId) ||
    !nonBlank(input.taskId) ||
    !nonBlank(input.taskExecutionRunId) ||
    !Number.isInteger(input.attemptNumber) ||
    input.attemptNumber < 1 ||
    !validTimestamp(input.createdAt)
  ) {
    throw new TypeError("Attempt identity, positive attempt number and valid creation timestamp are required.");
  }

  return {
    id: input.id,
    organizationId: input.organizationId,
    taskId: input.taskId,
    taskExecutionRunId: input.taskExecutionRunId,
    attemptNumber: input.attemptNumber,
    state: "created",
    version: 0,
    generation: 0,
    workerPrincipalId: null,
    runtimeInstanceId: null,
    claimTokenDigest: null,
    leaseExpiresAt: null,
    workspaceId: null,
    submittedArtifactIds: [],
    verificationEvidenceIds: [],
    fencedByGeneration: null,
    failureReason: null,
    cancellationReason: null,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
    startedAt: null,
    submittedAt: null,
    endedAt: null,
  };
}

/**
 * Applies a deterministic execution-attempt lifecycle transition.
 *
 * This module does not claim work transactionally, verify claim-token digests,
 * prove worker identity, allocate globally monotonic generations, stop a stale
 * process, isolate filesystems, or persist state. The application/scheduler and
 * broker must verify those facts before invoking these transitions. A database
 * transaction must enforce one current generation across all attempts in a run.
 */
export function transitionExecutionAttempt(
  attempt: ExecutionAttempt,
  command: ExecutionAttemptCommand,
  context: ExecutionAttemptTransitionContext,
): ExecutionAttemptTransitionResult {
  if (!attempt || typeof attempt !== "object") {
    return failure("invalid_context", "A valid execution attempt aggregate is required.");
  }
  if (!command || typeof command !== "object" || !nonBlank((command as { type?: unknown }).type)) {
    return failure("invalid_transition", "A recognized execution-attempt command is required.");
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

  if (context.expectedVersion !== attempt.version) {
    return failure(
      "version_conflict",
      `Expected version ${context.expectedVersion}; current version is ${attempt.version}.`,
    );
  }

  let patch: Partial<ExecutionAttempt> = {};
  let reason: string = command.type;

  switch (command.type) {
    case "claim": {
      if (attempt.state !== "created") return invalidTransition(attempt, command);
      if (
        !nonBlank(command.workerPrincipalId) ||
        !nonBlank(command.runtimeInstanceId) ||
        !nonBlank(command.workspaceId) ||
        !validClaimTokenDigest(command.claimTokenDigest)
      ) {
        return failure("invalid_claim", "Worker, runtime, workspace and token digest are required.");
      }
      if (!Number.isInteger(command.generation) || command.generation <= attempt.generation) {
        return failure("invalid_generation", "Claim generation must be a positive increasing integer.");
      }
      if (
        !validTimestamp(command.leaseExpiresAt) ||
        Date.parse(command.leaseExpiresAt) <= Date.parse(context.occurredAt)
      ) {
        return failure("invalid_lease", "A claim requires a valid future lease expiry.");
      }
      patch = {
        state: "claimed",
        workerPrincipalId: command.workerPrincipalId,
        runtimeInstanceId: command.runtimeInstanceId,
        workspaceId: command.workspaceId,
        claimTokenDigest: { ...command.claimTokenDigest },
        generation: command.generation,
        leaseExpiresAt: command.leaseExpiresAt,
      };
      reason = `Attempt claimed for generation ${command.generation}.`;
      break;
    }

    case "start": {
      if (attempt.state !== "claimed") return invalidTransition(attempt, command);
      if (!workerMatches(attempt, command.generation, context.actorPrincipalId)) {
        return failure("worker_mismatch", "Only the bound worker for the current generation may start the attempt.");
      }
      if (!attempt.leaseExpiresAt || Date.parse(context.occurredAt) >= Date.parse(attempt.leaseExpiresAt)) {
        return failure("lease_expired", "An expired claim cannot start execution.");
      }
      patch = { state: "running", startedAt: context.occurredAt };
      reason = "Bound worker started the claimed attempt.";
      break;
    }

    case "renew": {
      if (attempt.state !== "claimed" && attempt.state !== "running") {
        return invalidTransition(attempt, command);
      }
      if (!workerMatches(attempt, command.generation, context.actorPrincipalId)) {
        return failure("worker_mismatch", "Only the bound worker for the current generation may renew the lease.");
      }
      if (!attempt.leaseExpiresAt || Date.parse(context.occurredAt) >= Date.parse(attempt.leaseExpiresAt)) {
        return failure("lease_expired", "An expired lease cannot be renewed or revived.");
      }
      if (
        !validTimestamp(command.leaseExpiresAt) ||
        Date.parse(command.leaseExpiresAt) <= Date.parse(attempt.leaseExpiresAt)
      ) {
        return failure("invalid_lease", "A renewal must extend the existing lease.");
      }
      patch = { leaseExpiresAt: command.leaseExpiresAt };
      reason = "Current worker renewed its lease.";
      break;
    }

    case "submit": {
      if (attempt.state !== "running") return invalidTransition(attempt, command);
      if (!workerMatches(attempt, command.generation, context.actorPrincipalId)) {
        return failure("worker_mismatch", "Only the bound worker for the current generation may submit output.");
      }
      if (!attempt.leaseExpiresAt || Date.parse(context.occurredAt) >= Date.parse(attempt.leaseExpiresAt)) {
        return failure("lease_expired", "An expired worker cannot submit accepted output.");
      }
      if (!Array.isArray(command.artifactIds) || command.artifactIds.length === 0) {
        return failure("missing_artifacts", "At least one output artifact is required.");
      }
      if (!uniqueNonBlankStrings(command.artifactIds)) {
        return failure("invalid_artifacts", "Artifact IDs must be unique non-empty strings.");
      }
      patch = {
        state: "submitted",
        submittedArtifactIds: [...command.artifactIds],
        submittedAt: context.occurredAt,
      };
      reason = "Worker submitted output artifacts for verification.";
      break;
    }

    case "verify": {
      if (attempt.state !== "submitted") return invalidTransition(attempt, command);
      if (!Number.isInteger(command.generation) || command.generation !== attempt.generation) {
        return failure("invalid_generation", "Verification must target the submitted attempt generation.");
      }
      if (
        !nonBlank(context.actorPrincipalId) ||
        context.actorPrincipalId === attempt.workerPrincipalId
      ) {
        return failure("reviewer_not_independent", "The producer cannot independently verify its own attempt.");
      }
      if (!uniqueNonBlankStrings(command.evidenceIds)) {
        return failure(
          "missing_verification_evidence",
          "Independent verification requires unique evidence references.",
        );
      }
      patch = {
        state: "succeeded",
        verificationEvidenceIds: [...command.evidenceIds],
        endedAt: context.occurredAt,
      };
      reason = "Independent verifier accepted the submitted attempt.";
      break;
    }

    case "fail": {
      if (
        attempt.state !== "claimed" &&
        attempt.state !== "running" &&
        attempt.state !== "submitted"
      ) {
        return invalidTransition(attempt, command);
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A failure reason is required.");
      }
      patch = { state: "failed", failureReason: command.reason, endedAt: context.occurredAt };
      reason = command.reason;
      break;
    }

    case "expire": {
      if (attempt.state !== "claimed" && attempt.state !== "running") {
        return invalidTransition(attempt, command);
      }
      if (!attempt.leaseExpiresAt || Date.parse(context.occurredAt) < Date.parse(attempt.leaseExpiresAt)) {
        return failure("not_expired", "Attempt lease has not expired.");
      }
      patch = { state: "expired", endedAt: context.occurredAt };
      reason = "Attempt lease expired; this does not prove the worker process has stopped.";
      break;
    }

    case "fence": {
      if (
        attempt.state !== "claimed" &&
        attempt.state !== "running" &&
        attempt.state !== "submitted"
      ) {
        return invalidTransition(attempt, command);
      }
      if (!Number.isInteger(command.newGeneration) || command.newGeneration <= attempt.generation) {
        return failure("invalid_fence_generation", "Fencing requires a strictly newer generation.");
      }
      patch = {
        state: "fenced",
        fencedByGeneration: command.newGeneration,
        endedAt: context.occurredAt,
      };
      reason = `Attempt fenced by generation ${command.newGeneration}.`;
      break;
    }

    case "cancel": {
      if (
        attempt.state === "succeeded" ||
        attempt.state === "failed" ||
        attempt.state === "expired" ||
        attempt.state === "fenced" ||
        attempt.state === "cancelled"
      ) {
        return invalidTransition(attempt, command);
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A cancellation reason is required.");
      }
      patch = {
        state: "cancelled",
        cancellationReason: command.reason,
        endedAt: context.occurredAt,
      };
      reason = command.reason;
      break;
    }

    default:
      return failure("invalid_transition", "Unknown execution-attempt command type.");
  }

  const nextAttempt: ExecutionAttempt = {
    ...attempt,
    ...patch,
    version: attempt.version + 1,
    updatedAt: context.occurredAt,
  };

  const event: ExecutionAttemptTransitionEvent = {
    type: "execution_attempt.transitioned",
    attemptId: attempt.id,
    organizationId: attempt.organizationId,
    taskExecutionRunId: attempt.taskExecutionRunId,
    from: attempt.state,
    to: nextAttempt.state,
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: attempt.version,
    newVersion: nextAttempt.version,
    generation: nextAttempt.generation,
    reason,
  };

  return { ok: true, attempt: nextAttempt, event };
}
