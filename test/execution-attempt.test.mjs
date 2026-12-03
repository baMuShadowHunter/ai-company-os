import test from "node:test";
import assert from "node:assert/strict";
import {
  createExecutionAttempt,
  transitionExecutionAttempt,
} from "../src/domain/execution-attempt.ts";

const timestamp = "2026-12-03T10:00:00.000Z";
const leaseExpiry = "2026-12-03T10:05:00.000Z";
const renewedExpiry = "2026-12-03T10:10:00.000Z";
const tokenDigest = { algorithm: "sha256", digest: "opaque-token-digest" };

function created() {
  return createExecutionAttempt({
    id: "attempt-1",
    organizationId: "org-1",
    taskId: "task-1",
    taskExecutionRunId: "execution-1",
    attemptNumber: 1,
    createdAt: timestamp,
  });
}

function transition(attempt, command, actorPrincipalId = "scheduler-1", expectedVersion = attempt.version, occurredAt = timestamp) {
  return transitionExecutionAttempt(attempt, command, {
    actorPrincipalId,
    expectedVersion,
    occurredAt,
  });
}

function apply(attempt, command, actorPrincipalId = "scheduler-1", occurredAt = timestamp) {
  const result = transition(attempt, command, actorPrincipalId, attempt.version, occurredAt);
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.attempt;
}

function claimed() {
  return apply(created(), {
    type: "claim",
    workerPrincipalId: "worker-1",
    runtimeInstanceId: "runtime-1",
    generation: 1,
    claimTokenDigest: tokenDigest,
    leaseExpiresAt: leaseExpiry,
    workspaceId: "workspace-attempt-1",
  });
}

function running() {
  return apply(claimed(), { type: "start", generation: 1 }, "worker-1");
}

function submitted() {
  return apply(running(), {
    type: "submit",
    generation: 1,
    artifactIds: ["diff-1", "test-report-1"],
  }, "worker-1");
}

test("new attempt begins Created with no worker or lease", () => {
  const attempt = created();
  assert.equal(attempt.state, "created");
  assert.equal(attempt.generation, 0);
  assert.equal(attempt.workerPrincipalId, null);
  assert.equal(attempt.leaseExpiresAt, null);
});

test("claim binds worker, runtime, workspace, token digest and generation", () => {
  const attempt = claimed();
  assert.equal(attempt.state, "claimed");
  assert.equal(attempt.workerPrincipalId, "worker-1");
  assert.equal(attempt.runtimeInstanceId, "runtime-1");
  assert.equal(attempt.workspaceId, "workspace-attempt-1");
  assert.deepEqual(attempt.claimTokenDigest, tokenDigest);
  assert.equal(attempt.generation, 1);
  assert.equal(attempt.version, 1);
});

test("claim requires a strictly increasing positive generation", () => {
  const result = transition(created(), {
    type: "claim",
    workerPrincipalId: "worker-1",
    runtimeInstanceId: "runtime-1",
    generation: 0,
    claimTokenDigest: tokenDigest,
    leaseExpiresAt: leaseExpiry,
    workspaceId: "workspace-1",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_generation");
});

test("claim requires a future lease and token digest", () => {
  const noDigest = transition(created(), {
    type: "claim",
    workerPrincipalId: "worker-1",
    runtimeInstanceId: "runtime-1",
    generation: 1,
    claimTokenDigest: null,
    leaseExpiresAt: leaseExpiry,
    workspaceId: "workspace-1",
  });
  assert.equal(noDigest.ok, false);
  if (!noDigest.ok) assert.equal(noDigest.code, "invalid_claim");

  const expired = transition(created(), {
    type: "claim",
    workerPrincipalId: "worker-1",
    runtimeInstanceId: "runtime-1",
    generation: 1,
    claimTokenDigest: tokenDigest,
    leaseExpiresAt: timestamp,
    workspaceId: "workspace-1",
  });
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.code, "invalid_lease");
});

test("only the bound worker and generation can start", () => {
  const attempt = claimed();
  const wrongWorker = transition(attempt, { type: "start", generation: 1 }, "worker-2");
  assert.equal(wrongWorker.ok, false);
  if (!wrongWorker.ok) assert.equal(wrongWorker.code, "worker_mismatch");

  const wrongGeneration = transition(attempt, { type: "start", generation: 2 }, "worker-1");
  assert.equal(wrongGeneration.ok, false);
  if (!wrongGeneration.ok) assert.equal(wrongGeneration.code, "worker_mismatch");

  const started = apply(attempt, { type: "start", generation: 1 }, "worker-1");
  assert.equal(started.state, "running");
  assert.equal(started.startedAt, timestamp);
});

test("expired claim cannot start", () => {
  const result = transition(claimed(), { type: "start", generation: 1 }, "worker-1", 1, leaseExpiry);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "lease_expired");
});

test("only the current worker may renew and renewal must extend the lease", () => {
  const attempt = running();
  const wrongWorker = transition(attempt, {
    type: "renew",
    generation: 1,
    leaseExpiresAt: renewedExpiry,
  }, "worker-2");
  assert.equal(wrongWorker.ok, false);
  if (!wrongWorker.ok) assert.equal(wrongWorker.code, "worker_mismatch");

  const notExtended = transition(attempt, {
    type: "renew",
    generation: 1,
    leaseExpiresAt: leaseExpiry,
  }, "worker-1");
  assert.equal(notExtended.ok, false);
  if (!notExtended.ok) assert.equal(notExtended.code, "invalid_lease");

  const renewed = apply(attempt, {
    type: "renew",
    generation: 1,
    leaseExpiresAt: renewedExpiry,
  }, "worker-1");
  assert.equal(renewed.leaseExpiresAt, renewedExpiry);
  assert.equal(renewed.state, "running");
});

test("expired lease cannot be revived by renewal", () => {
  const attempt = running();
  const result = transition(attempt, {
    type: "renew",
    generation: 1,
    leaseExpiresAt: "2026-12-03T10:20:00.000Z",
  }, "worker-1", attempt.version, leaseExpiry);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "lease_expired");
});

test("worker must submit unique non-empty artifacts under its active generation", () => {
  const attempt = running();
  const missing = transition(attempt, {
    type: "submit",
    generation: 1,
    artifactIds: [],
  }, "worker-1");
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "missing_artifacts");

  const duplicate = transition(attempt, {
    type: "submit",
    generation: 1,
    artifactIds: ["diff-1", "diff-1"],
  }, "worker-1");
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.code, "invalid_artifacts");

  const accepted = apply(attempt, {
    type: "submit",
    generation: 1,
    artifactIds: ["diff-1", "test-report-1"],
  }, "worker-1");
  assert.equal(accepted.state, "submitted");
  assert.deepEqual(accepted.submittedArtifactIds, ["diff-1", "test-report-1"]);
});

test("stale worker cannot submit after its lease expires", () => {
  const attempt = running();
  const result = transition(attempt, {
    type: "submit",
    generation: 1,
    artifactIds: ["diff-1"],
  }, "worker-1", attempt.version, leaseExpiry);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "lease_expired");
});

test("producer cannot independently verify its own submitted attempt", () => {
  const attempt = submitted();
  const result = transition(attempt, {
    type: "verify",
    generation: 1,
    evidenceIds: ["review-1"],
  }, "worker-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "reviewer_not_independent");
});

test("independent verifier can accept a submitted attempt with evidence", () => {
  const attempt = apply(submitted(), {
    type: "verify",
    generation: 1,
    evidenceIds: ["test-receipt-1", "review-record-1"],
  }, "qa-agent-1");
  assert.equal(attempt.state, "succeeded");
  assert.deepEqual(attempt.verificationEvidenceIds, ["test-receipt-1", "review-record-1"]);
  assert.equal(attempt.endedAt, timestamp);
});

test("submitted attempt cannot succeed without verification evidence", () => {
  const result = transition(submitted(), {
    type: "verify",
    generation: 1,
    evidenceIds: [],
  }, "qa-agent-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_verification_evidence");
});

test("attempt expires only after lease deadline and expiry does not assert process death", () => {
  const result = transition(running(), { type: "expire" }, "lease-monitor", 2, leaseExpiry);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.attempt.state, "expired");
  assert.match(result.event.reason, /does not prove the worker process has stopped/);
});

test("attempt cannot expire before its lease deadline", () => {
  const result = transition(running(), { type: "expire" }, "lease-monitor", 2, timestamp);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "not_expired");
});

test("fencing requires a strictly newer generation", () => {
  const attempt = running();
  const invalid = transition(attempt, { type: "fence", newGeneration: 1 }, "scheduler-1");
  assert.equal(invalid.ok, false);
  if (!invalid.ok) assert.equal(invalid.code, "invalid_fence_generation");

  const fenced = apply(attempt, { type: "fence", newGeneration: 2 }, "scheduler-1");
  assert.equal(fenced.state, "fenced");
  assert.equal(fenced.fencedByGeneration, 2);
});

test("cancellation requires a reason and stops the attempt lifecycle", () => {
  const attempt = claimed();
  const missing = transition(attempt, { type: "cancel", reason: " " });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "missing_reason");

  const cancelled = apply(attempt, { type: "cancel", reason: "CEO cancelled the task." });
  assert.equal(cancelled.state, "cancelled");
  assert.equal(cancelled.cancellationReason, "CEO cancelled the task.");
});

test("failure requires a reason and is terminal", () => {
  const attempt = running();
  const failed = apply(attempt, { type: "fail", reason: "Runtime process exited unexpectedly." }, "system-monitor");
  assert.equal(failed.state, "failed");

  const cannotRestart = transition(failed, { type: "start", generation: 1 }, "worker-1");
  assert.equal(cannotRestart.ok, false);
});

test("stale attempt version is rejected without mutation", () => {
  const attempt = claimed();
  const result = transition(attempt, { type: "start", generation: 1 }, "worker-1", 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(attempt.state, "claimed");
  assert.equal(attempt.version, 1);
});

test("unknown runtime commands fail closed", () => {
  const result = transition(created(), { type: "invented" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
});

test("malformed transition context fails closed", () => {
  const result = transitionExecutionAttempt(created(), { type: "claim" }, null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_context");
});

test("terminal attempts cannot be cancelled or mutated", () => {
  const succeeded = apply(submitted(), {
    type: "verify",
    generation: 1,
    evidenceIds: ["review-1"],
  }, "qa-agent-1");
  const result = transition(succeeded, { type: "cancel", reason: "Cancel it." });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
});
