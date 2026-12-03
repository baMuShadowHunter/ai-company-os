import test from "node:test";
import assert from "node:assert/strict";
import {
  createTaskExecutionRun,
  transitionTaskExecutionRun,
} from "../src/domain/task-execution-run.ts";

const timestamp = "2026-12-03T10:00:00.000Z";

function created(maxAttempts = 2) {
  return createTaskExecutionRun({
    id: "execution-1",
    organizationId: "org-1",
    taskId: "task-1",
    maxAttempts,
    createdAt: timestamp,
  });
}

function transition(run, command, actorPrincipalId = "scheduler-1", expectedVersion = run.version) {
  return transitionTaskExecutionRun(run, command, {
    actorPrincipalId,
    expectedVersion,
    occurredAt: timestamp,
  });
}

function apply(run, command, actorPrincipalId = "scheduler-1") {
  const result = transition(run, command, actorPrincipalId);
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.run;
}

function queued(maxAttempts = 2) {
  return apply(created(maxAttempts), { type: "queue" });
}

function running(maxAttempts = 2, attemptId = "attempt-1", generation = 1, worker = "worker-1") {
  return apply(queued(maxAttempts), {
    type: "claim_attempt",
    attemptId,
    generation,
    workerPrincipalId: worker,
  });
}

function submitted() {
  return apply(running(), {
    type: "submit",
    attemptId: "attempt-1",
    generation: 1,
    artifactIds: ["diff-1", "test-report-1"],
  }, "worker-1");
}

test("new execution run starts Created with zero attempts", () => {
  const run = created();
  assert.equal(run.state, "created");
  assert.equal(run.attemptsUsed, 0);
  assert.equal(run.currentGeneration, 0);
  assert.equal(run.currentAttemptId, null);
});

test("execution run enters queue before claiming an attempt", () => {
  const run = apply(created(), { type: "queue" });
  assert.equal(run.state, "queued");
  assert.equal(run.version, 1);
});

test("attempt claim increments attempt count and generation", () => {
  const run = running();
  assert.equal(run.state, "running");
  assert.equal(run.attemptsUsed, 1);
  assert.equal(run.currentAttemptId, "attempt-1");
  assert.equal(run.currentGeneration, 1);
  assert.equal(run.currentWorkerPrincipalId, "worker-1");
});

test("attempt ID cannot be reused within an execution run", () => {
  const first = running();
  const failed = apply(first, {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "Temporary runtime failure.",
    retryable: true,
  }, "system-monitor");
  const duplicate = transition(failed, {
    type: "claim_attempt",
    attemptId: "attempt-1",
    generation: 2,
    workerPrincipalId: "worker-2",
  });
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.code, "invalid_attempt");
});

test("new attempt generation must increase monotonically", () => {
  const first = running();
  const failed = apply(first, {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "Temporary runtime failure.",
    retryable: true,
  }, "system-monitor");
  const staleGeneration = transition(failed, {
    type: "claim_attempt",
    attemptId: "attempt-2",
    generation: 1,
    workerPrincipalId: "worker-2",
  });
  assert.equal(staleGeneration.ok, false);
  if (!staleGeneration.ok) assert.equal(staleGeneration.code, "invalid_generation");
});

test("attempt budget prevents additional claims", () => {
  const run = running(1);
  const exhausted = apply(run, {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "No retries remain.",
    retryable: true,
  }, "system-monitor");
  assert.equal(exhausted.state, "failed");
  const claim = transition(exhausted, {
    type: "claim_attempt",
    attemptId: "attempt-2",
    generation: 2,
    workerPrincipalId: "worker-2",
  });
  assert.equal(claim.ok, false);
});

test("submission must match the current attempt, generation and worker", () => {
  const run = running();
  const wrongAttempt = transition(run, {
    type: "submit",
    attemptId: "attempt-2",
    generation: 1,
    artifactIds: ["diff-1"],
  }, "worker-1");
  assert.equal(wrongAttempt.ok, false);
  if (!wrongAttempt.ok) assert.equal(wrongAttempt.code, "attempt_mismatch");

  const wrongWorker = transition(run, {
    type: "submit",
    attemptId: "attempt-1",
    generation: 1,
    artifactIds: ["diff-1"],
  }, "worker-2");
  assert.equal(wrongWorker.ok, false);
  if (!wrongWorker.ok) assert.equal(wrongWorker.code, "worker_mismatch");
});

test("submission requires unique non-empty artifacts", () => {
  const run = running();
  const empty = transition(run, {
    type: "submit",
    attemptId: "attempt-1",
    generation: 1,
    artifactIds: [],
  }, "worker-1");
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.code, "missing_artifacts");

  const duplicate = transition(run, {
    type: "submit",
    attemptId: "attempt-1",
    generation: 1,
    artifactIds: ["diff-1", "diff-1"],
  }, "worker-1");
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.code, "invalid_artifacts");
});

test("submitted execution awaits independent review", () => {
  const run = submitted();
  assert.equal(run.state, "awaiting_review");
  assert.deepEqual(run.submittedArtifactIds, ["diff-1", "test-report-1"]);
});

test("worker cannot independently review its own execution", () => {
  const run = submitted();
  const result = transition(run, {
    type: "review",
    attemptId: "attempt-1",
    generation: 1,
    outcome: "passed",
    evidenceIds: ["review-1"],
    findings: [],
  }, "worker-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "reviewer_not_independent");
});

test("passing review requires evidence and marks the run Succeeded", () => {
  const run = apply(submitted(), {
    type: "review",
    attemptId: "attempt-1",
    generation: 1,
    outcome: "passed",
    evidenceIds: ["test-receipt-1", "review-record-1"],
    findings: [],
  }, "qa-agent-1");
  assert.equal(run.state, "succeeded");
  assert.equal(run.review?.reviewerPrincipalId, "qa-agent-1");
  assert.equal(run.currentAttemptId, null);
});

test("passing review without evidence is rejected", () => {
  const result = transition(submitted(), {
    type: "review",
    attemptId: "attempt-1",
    generation: 1,
    outcome: "passed",
    evidenceIds: [],
    findings: [],
  }, "qa-agent-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_review_evidence");
});

test("changes requested requires findings and returns the run to Queued", () => {
  const run = apply(submitted(), {
    type: "review",
    attemptId: "attempt-1",
    generation: 1,
    outcome: "changes_requested",
    evidenceIds: [],
    findings: ["Fix the failing acceptance criterion."],
  }, "qa-agent-1");
  assert.equal(run.state, "queued");
  assert.equal(run.attemptsUsed, 1);
  assert.equal(run.currentAttemptId, null);
  assert.equal(run.review?.outcome, "changes_requested");
});

test("rework uses a new attempt ID and a higher generation", () => {
  const rework = apply(submitted(), {
    type: "review",
    attemptId: "attempt-1",
    generation: 1,
    outcome: "changes_requested",
    evidenceIds: [],
    findings: ["Fix test coverage."],
  }, "qa-agent-1");
  const next = apply(rework, {
    type: "claim_attempt",
    attemptId: "attempt-2",
    generation: 2,
    workerPrincipalId: "worker-2",
  });
  assert.equal(next.attemptsUsed, 2);
  assert.equal(next.currentGeneration, 2);
  assert.equal(next.currentAttemptId, "attempt-2");
});

test("retryable failure requeues only when attempt budget remains", () => {
  const first = running(2);
  const requeued = apply(first, {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "Transient runtime failure.",
    retryable: true,
  }, "system-monitor");
  assert.equal(requeued.state, "queued");
  assert.equal(requeued.attemptsUsed, 1);
  assert.equal(requeued.currentAttemptId, null);
});

test("non-retryable failure moves run to Failed", () => {
  const run = apply(running(), {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "Policy rejected this execution.",
    retryable: false,
  }, "policy-service");
  assert.equal(run.state, "failed");
  assert.equal(run.failureReason, "Policy rejected this execution.");
});

test("retryable failure after final attempt still fails the run", () => {
  let run = running(2);
  run = apply(run, {
    type: "fail",
    attemptId: "attempt-1",
    generation: 1,
    reason: "Transient failure one.",
    retryable: true,
  }, "system-monitor");
  run = apply(run, {
    type: "claim_attempt",
    attemptId: "attempt-2",
    generation: 2,
    workerPrincipalId: "worker-2",
  });
  run = apply(run, {
    type: "fail",
    attemptId: "attempt-2",
    generation: 2,
    reason: "Transient failure two.",
    retryable: true,
  }, "system-monitor");
  assert.equal(run.state, "failed");
  assert.equal(run.attemptsUsed, 2);
});

test("cancelling an active run requires its attempt to be fenced", () => {
  const run = running();
  const missingFence = transition(run, {
    type: "cancel",
    reason: "CEO cancelled the task.",
    fencedAttemptId: null,
    fencedGeneration: null,
  });
  assert.equal(missingFence.ok, false);
  if (!missingFence.ok) assert.equal(missingFence.code, "active_attempt_not_fenced");

  const cancelled = apply(run, {
    type: "cancel",
    reason: "CEO cancelled the task.",
    fencedAttemptId: "attempt-1",
    fencedGeneration: 1,
  });
  assert.equal(cancelled.state, "cancelled");
  assert.equal(cancelled.currentAttemptId, null);
});

test("queued run cancels without a fence only when no attempt is active", () => {
  const cancelled = apply(queued(), {
    type: "cancel",
    reason: "Task no longer required.",
    fencedAttemptId: null,
    fencedGeneration: null,
  });
  assert.equal(cancelled.state, "cancelled");
});

test("stale aggregate version is rejected", () => {
  const run = queued();
  const result = transition(run, { type: "queue" }, "scheduler-1", 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
});

test("unknown runtime commands fail closed", () => {
  const result = transition(created(), { type: "invented" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
});

test("malformed transition context fails closed", () => {
  const result = transitionTaskExecutionRun(created(), { type: "queue" }, null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_context");
});
