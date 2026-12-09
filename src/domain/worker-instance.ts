export const TOOL_BROKER_AUDIENCE = "company-os-tool-broker" as const;

export type WorkerInstanceState =
  | "provisioning"
  | "active"
  | "terminated"
  | "failed";

export type WorkerAttemptState =
  | "claimed"
  | "running"
  | "succeeded"
  | "failed"
  | "expired"
  | "fenced"
  | "cancelled";

export interface WorkerAttemptSnapshot {
  readonly id: string;
  readonly organizationId: string;
  readonly taskExecutionRunId: string;
  readonly agentPrincipalId: string;
  readonly generation: number;
  readonly state: WorkerAttemptState;
  readonly leaseExpiresAt: string;
}

export interface WorkerInstance {
  readonly id: string;
  readonly organizationId: string;
  readonly taskExecutionRunId: string;
  readonly executionAttemptId: string;
  readonly generation: number;
  readonly state: WorkerInstanceState;
  readonly version: number;
  readonly runtimeReference: string | null;
  readonly runtimeImageDigest: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly terminationReason: string | null;
  readonly failureReason: string | null;
}

export interface NewWorkerInstance {
  readonly id: string;
}

export interface WorkerInstanceContext {
  readonly actorPrincipalId: string;
  readonly expectedVersion: number;
  readonly occurredAt: string;
}

export type WorkerInstanceCommand =
  | {
      readonly type: "activate";
      readonly runtimeReference: string;
      readonly runtimeImageDigest: string;
    }
  | { readonly type: "terminate"; readonly reason: string }
  | { readonly type: "fail"; readonly reason: string };

export interface WorkerCredentialRecord {
  readonly id: string;
  readonly organizationId: string;
  readonly workerInstanceId: string;
  readonly jti: string;
  readonly verifierDigest: string;
  readonly audience: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
  readonly version: number;
}

export interface NewWorkerCredential {
  readonly id: string;
  readonly jti: string;
  readonly verifierDigest: string;
  readonly audience: string;
  readonly expiresAt: string;
}

export type WorkerInstanceErrorCode =
  | "invalid_input"
  | "invalid_attempt_binding"
  | "attempt_not_claimed"
  | "attempt_lease_expired"
  | "version_conflict"
  | "invalid_transition"
  | "missing_reason"
  | "invalid_runtime_identity"
  | "worker_not_active"
  | "invalid_audience"
  | "invalid_credential"
  | "credential_expired"
  | "credential_revoked"
  | "stale_attempt_generation";

export type WorkerInstanceResult =
  | {
      readonly ok: true;
      readonly worker: WorkerInstance;
      readonly event: WorkerInstanceEvent;
    }
  | {
      readonly ok: false;
      readonly code: WorkerInstanceErrorCode;
      readonly message: string;
    };

export interface WorkerInstanceEvent {
  readonly type: "worker_instance.transitioned";
  readonly workerInstanceId: string;
  readonly organizationId: string;
  readonly from: WorkerInstanceState | null;
  readonly to: WorkerInstanceState;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly previousVersion: number | null;
  readonly newVersion: number;
  readonly executionAttemptId: string;
  readonly generation: number;
  readonly reason: string;
}

export type WorkerCredentialResult =
  | {
      readonly ok: true;
      readonly credential: WorkerCredentialRecord;
      readonly event: WorkerCredentialEvent;
    }
  | {
      readonly ok: false;
      readonly code: WorkerInstanceErrorCode;
      readonly message: string;
    };

export interface WorkerCredentialEvent {
  readonly type: "worker_credential.issued" | "worker_credential.revoked";
  readonly credentialId: string;
  readonly workerInstanceId: string;
  readonly organizationId: string;
  readonly actorPrincipalId: string;
  readonly occurredAt: string;
  readonly jti: string;
  readonly audience: string;
}

export type WorkerCredentialBindingResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: WorkerInstanceErrorCode;
      readonly message: string;
    };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: unknown): value is string {
  return nonBlank(value) && Number.isFinite(Date.parse(value));
}

function failure(
  code: WorkerInstanceErrorCode,
  message: string,
): WorkerInstanceResult {
  return { ok: false, code, message };
}

function credentialFailure(
  code: WorkerInstanceErrorCode,
  message: string,
): WorkerCredentialResult {
  return { ok: false, code, message };
}

function attemptMatchesWorker(
  worker: WorkerInstance,
  attempt: WorkerAttemptSnapshot,
): boolean {
  return (
    nonBlank(worker.id) &&
    nonBlank(worker.organizationId) &&
    nonBlank(worker.executionAttemptId) &&
    nonBlank(worker.taskExecutionRunId) &&
    nonBlank(attempt.agentPrincipalId) &&
    nonBlank(attempt.id) &&
    nonBlank(attempt.organizationId) &&
    nonBlank(attempt.taskExecutionRunId) &&
    Number.isInteger(attempt.generation) &&
    attempt.generation > 0 &&
    worker.organizationId === attempt.organizationId &&
    worker.executionAttemptId === attempt.id &&
    worker.taskExecutionRunId === attempt.taskExecutionRunId &&
    worker.generation === attempt.generation
  );
}

function attemptCanExecute(
  attempt: WorkerAttemptSnapshot,
  now: string,
): boolean {
  return (
    Number.isInteger(attempt.generation) &&
    attempt.generation > 0 &&
    (attempt.state === "claimed" || attempt.state === "running") &&
    validTimestamp(attempt.leaseExpiresAt) &&
    validTimestamp(now) &&
    Date.parse(now) < Date.parse(attempt.leaseExpiresAt)
  );
}

export function createWorkerInstance(
  input: NewWorkerInstance,
  attempt: WorkerAttemptSnapshot,
  context: Omit<WorkerInstanceContext, "expectedVersion">,
): WorkerInstanceResult {
  if (
    !input ||
    typeof input !== "object" ||
    !nonBlank(input.id) ||
    !attempt ||
    typeof attempt !== "object" ||
    !nonBlank(attempt.id) ||
    !nonBlank(attempt.organizationId) ||
    !nonBlank(attempt.taskExecutionRunId) ||
    !nonBlank(attempt.agentPrincipalId) ||
    !Number.isInteger(attempt.generation) ||
    attempt.generation < 1 ||
    !context ||
    !nonBlank(context.actorPrincipalId) ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_input", "Worker, attempt and trusted dispatcher context are required.");
  }

  if (!attemptCanExecute(attempt, context.occurredAt)) {
    return failure(
      "attempt_not_claimed",
      "A WorkerInstance can only be provisioned for a claimed or running, unexpired attempt.",
    );
  }

  const worker: WorkerInstance = {
    id: input.id,
    organizationId: attempt.organizationId,
    taskExecutionRunId: attempt.taskExecutionRunId,
    executionAttemptId: attempt.id,
    generation: attempt.generation,
    state: "provisioning",
    version: 0,
    runtimeReference: null,
    runtimeImageDigest: null,
    createdAt: context.occurredAt,
    updatedAt: context.occurredAt,
    startedAt: null,
    endedAt: null,
    terminationReason: null,
    failureReason: null,
  };

  const event: WorkerInstanceEvent = {
    type: "worker_instance.transitioned",
    workerInstanceId: worker.id,
    organizationId: worker.organizationId,
    from: null,
    to: "provisioning",
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: null,
    newVersion: 0,
    executionAttemptId: worker.executionAttemptId,
    generation: worker.generation,
    reason: "Worker provision requested for a claimed execution attempt.",
  };

  return { ok: true, worker, event };
}

/**
 * Pure WorkerInstance lifecycle transition.
 * It does not authenticate/authorize the actor, persist state, verify a runtime
 * attestation, or prove that the worker process is isolated.
 */
export function transitionWorkerInstance(
  worker: WorkerInstance,
  command: WorkerInstanceCommand,
  attempt: WorkerAttemptSnapshot,
  context: WorkerInstanceContext,
): WorkerInstanceResult {
  if (
    !worker ||
    typeof worker !== "object" ||
    !attempt ||
    typeof attempt !== "object" ||
    !command ||
    typeof command !== "object" ||
    !context ||
    typeof context !== "object" ||
    !nonBlank(context.actorPrincipalId) ||
    !Number.isInteger(context.expectedVersion) ||
    !validTimestamp(context.occurredAt)
  ) {
    return failure("invalid_input", "Worker, command and trusted transition context are required.");
  }

  if (context.expectedVersion !== worker.version) {
    return failure("version_conflict", "WorkerInstance version changed; reload before retrying.");
  }

  if (!attemptMatchesWorker(worker, attempt)) {
    return failure("invalid_attempt_binding", "WorkerInstance does not match the supplied canonical attempt.");
  }

  let nextState: WorkerInstanceState = worker.state;
  let reason: string = command.type;
  let patch: Partial<WorkerInstance> = {};

  switch (command.type) {
    case "activate": {
      if (worker.state !== "provisioning") {
        return failure("invalid_transition", "Only a provisioning worker can be activated.");
      }
      if (!attemptCanExecute(attempt, context.occurredAt)) {
        return failure("attempt_lease_expired", "The attempt is no longer eligible to start a worker.");
      }
      if (!nonBlank(command.runtimeReference) || !nonBlank(command.runtimeImageDigest)) {
        return failure("invalid_runtime_identity", "Runtime reference and immutable image digest are required.");
      }
      nextState = "active";
      patch = {
        state: nextState,
        runtimeReference: command.runtimeReference,
        runtimeImageDigest: command.runtimeImageDigest,
        startedAt: context.occurredAt,
      };
      reason = "Runtime instance started and bound to the claimed attempt.";
      break;
    }

    case "terminate": {
      if (worker.state !== "active" && worker.state !== "provisioning") {
        return failure("invalid_transition", "Only a provisioning or active worker can be terminated.");
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A termination reason is required.");
      }
      nextState = "terminated";
      patch = {
        state: nextState,
        endedAt: context.occurredAt,
        terminationReason: command.reason,
      };
      reason = command.reason;
      break;
    }

    case "fail": {
      if (worker.state !== "active" && worker.state !== "provisioning") {
        return failure("invalid_transition", "Only a provisioning or active worker can fail.");
      }
      if (!nonBlank(command.reason)) {
        return failure("missing_reason", "A failure reason is required.");
      }
      nextState = "failed";
      patch = {
        state: nextState,
        endedAt: context.occurredAt,
        failureReason: command.reason,
      };
      reason = command.reason;
      break;
    }

    default:
      return failure("invalid_transition", "Unknown WorkerInstance command.");
  }

  const updated: WorkerInstance = {
    ...worker,
    ...patch,
    version: worker.version + 1,
    updatedAt: context.occurredAt,
  };

  const event: WorkerInstanceEvent = {
    type: "worker_instance.transitioned",
    workerInstanceId: worker.id,
    organizationId: worker.organizationId,
    from: worker.state,
    to: nextState,
    actorPrincipalId: context.actorPrincipalId,
    occurredAt: context.occurredAt,
    previousVersion: worker.version,
    newVersion: updated.version,
    executionAttemptId: worker.executionAttemptId,
    generation: worker.generation,
    reason,
  };

  return { ok: true, worker: updated, event };
}

/**
 * Creates a credential metadata record. The secret is generated and returned
 * only by an infrastructure credential issuer; this domain stores a verifier
 * reference/digest, never the raw credential.
 */
export function issueWorkerCredential(
  input: NewWorkerCredential,
  worker: WorkerInstance,
  attempt: WorkerAttemptSnapshot,
  context: Omit<WorkerInstanceContext, "expectedVersion">,
): WorkerCredentialResult {
  if (
    !input ||
    typeof input !== "object" ||
    !nonBlank(input.id) ||
    !nonBlank(input.jti) ||
    !nonBlank(input.verifierDigest) ||
    !nonBlank(input.audience) ||
    !validTimestamp(input.expiresAt) ||
    !worker ||
    typeof worker !== "object" ||
    !attempt ||
    typeof attempt !== "object" ||
    !context ||
    !nonBlank(context.actorPrincipalId) ||
    !validTimestamp(context.occurredAt)
  ) {
    return credentialFailure("invalid_input", "Credential metadata and trusted issuer context are required.");
  }

  if (
    worker.state !== "active" ||
    !nonBlank(worker.runtimeReference) ||
    !nonBlank(worker.runtimeImageDigest) ||
    !validTimestamp(worker.startedAt)
  ) {
    return credentialFailure("worker_not_active", "Credentials may only be issued to an active, identified runtime.");
  }
  if (!attemptMatchesWorker(worker, attempt) || !attemptCanExecute(attempt, context.occurredAt)) {
    return credentialFailure("stale_attempt_generation", "Worker no longer belongs to the current executable attempt generation.");
  }
  if (input.audience !== TOOL_BROKER_AUDIENCE) {
    return credentialFailure("invalid_audience", "Worker credential must target the exact tool broker audience.");
  }
  if (
    Date.parse(input.expiresAt) <= Date.parse(context.occurredAt) ||
    Date.parse(input.expiresAt) > Date.parse(attempt.leaseExpiresAt)
  ) {
    return credentialFailure("invalid_credential", "Credential expiry must be after issuance and no later than the attempt lease.");
  }

  const credential: WorkerCredentialRecord = {
    id: input.id,
    organizationId: worker.organizationId,
    workerInstanceId: worker.id,
    jti: input.jti,
    verifierDigest: input.verifierDigest,
    audience: input.audience,
    issuedAt: context.occurredAt,
    expiresAt: input.expiresAt,
    revokedAt: null,
    version: 0,
  };

  return {
    ok: true,
    credential,
    event: {
      type: "worker_credential.issued",
      credentialId: credential.id,
      workerInstanceId: worker.id,
      organizationId: worker.organizationId,
      actorPrincipalId: context.actorPrincipalId,
      occurredAt: context.occurredAt,
      jti: credential.jti,
      audience: credential.audience,
    },
  };
}

export function revokeWorkerCredential(
  credential: WorkerCredentialRecord,
  context: Omit<WorkerInstanceContext, "expectedVersion">,
): WorkerCredentialResult {
  if (
    !credential ||
    typeof credential !== "object" ||
    !nonBlank(credential.id) ||
    !nonBlank(credential.jti) ||
    !nonBlank(credential.verifierDigest) ||
    !validTimestamp(credential.issuedAt) ||
    !validTimestamp(credential.expiresAt) ||
    !nonBlank(credential.audience) ||
    Date.parse(credential.expiresAt) <= Date.parse(credential.issuedAt) ||
    !nonBlank(credential.organizationId) ||
    !nonBlank(credential.workerInstanceId) ||
    !context ||
    !nonBlank(context.actorPrincipalId) ||
    !validTimestamp(context.occurredAt)
  ) {
    return credentialFailure("invalid_input", "Credential and trusted revocation context are required.");
  }
  if (credential.revokedAt) {
    return credentialFailure("credential_revoked", "Credential has already been revoked.");
  }
  if (Date.parse(context.occurredAt) < Date.parse(credential.issuedAt)) {
    return credentialFailure("invalid_input", "Credential cannot be revoked before it was issued.");
  }

  const updated: WorkerCredentialRecord = {
    ...credential,
    revokedAt: context.occurredAt,
    version: credential.version + 1,
  };

  return {
    ok: true,
    credential: updated,
    event: {
      type: "worker_credential.revoked",
      credentialId: credential.id,
      workerInstanceId: credential.workerInstanceId,
      organizationId: credential.organizationId,
      actorPrincipalId: context.actorPrincipalId,
      occurredAt: context.occurredAt,
      jti: credential.jti,
      audience: credential.audience,
    },
  };
}

/**
 * Checks the server-loaded credential/worker/attempt binding after the
 * infrastructure verifier has authenticated the presented secret or key.
 * This is not a full authorization decision and never checks agent grants.
 */
export function evaluateWorkerCredentialBinding(
  credential: WorkerCredentialRecord,
  worker: WorkerInstance,
  attempt: WorkerAttemptSnapshot,
  now: string,
  expectedAudience: string = TOOL_BROKER_AUDIENCE,
): WorkerCredentialBindingResult {
  if (
    !credential ||
    !worker ||
    !attempt ||
    !nonBlank(credential.id) ||
    !nonBlank(credential.jti) ||
    !nonBlank(credential.verifierDigest) ||
    !nonBlank(credential.organizationId) ||
    !nonBlank(credential.workerInstanceId) ||
    !nonBlank(credential.audience) ||
    !validTimestamp(credential.issuedAt) ||
    !validTimestamp(credential.expiresAt) ||
    Date.parse(credential.expiresAt) <= Date.parse(credential.issuedAt) ||
    (credential.revokedAt !== null && !validTimestamp(credential.revokedAt)) ||
    !validTimestamp(now) ||
    !nonBlank(expectedAudience)
  ) {
    return { ok: false, code: "invalid_input", message: "Credential, worker, attempt and current time are required." };
  }
  if (
    credential.organizationId !== worker.organizationId ||
    credential.workerInstanceId !== worker.id ||
    !attemptMatchesWorker(worker, attempt)
  ) {
    return { ok: false, code: "invalid_attempt_binding", message: "Credential, worker and canonical attempt do not match." };
  }
  if (credential.audience !== expectedAudience || expectedAudience !== TOOL_BROKER_AUDIENCE) {
    return { ok: false, code: "invalid_audience", message: "Credential audience does not match this broker." };
  }
  if (credential.revokedAt) {
    return { ok: false, code: "credential_revoked", message: "Credential has been revoked." };
  }
  if (Date.parse(now) < Date.parse(credential.issuedAt) || Date.parse(now) >= Date.parse(credential.expiresAt)) {
    return { ok: false, code: "credential_expired", message: "Credential is outside its validity window." };
  }
  if (
    worker.state !== "active" ||
    !nonBlank(worker.runtimeReference) ||
    !nonBlank(worker.runtimeImageDigest) ||
    !validTimestamp(worker.startedAt)
  ) {
    return { ok: false, code: "worker_not_active", message: "WorkerInstance is not active or has no verified runtime identity." };
  }
  if (!attemptCanExecute(attempt, now)) {
    return { ok: false, code: "stale_attempt_generation", message: "Attempt is no longer current or its lease has expired." };
  }
  return { ok: true };
}
