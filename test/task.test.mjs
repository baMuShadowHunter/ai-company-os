import test from "node:test";
import assert from "node:assert/strict";
import {
  createDraftTask,
  transitionTask,
} from "../src/domain/task.ts";

const timestamp = "2026-12-03T10:00:00.000Z";

function draft(overrides = {}) {
  return createDraftTask({
    id: "task-1",
    organizationId: "org-1",
    projectId: "project-1",
    title: "Implement a bounded task lifecycle",
    description: "First executable domain-core increment.",
    createdByPrincipalId: "human-1",
    accountableOwnerPrincipalId: "human-1",
    scope: { resourceType: "project", resourceId: "project-1" },
    acceptanceCriteria: [
      { id: "ac-1", description: "Valid transitions are deterministic." },
      { id: "ac-2", description: "Invalid transitions are rejected." },
    ],
    createdAt: timestamp,
    ...overrides,
  });
}

function transition(task, command, actorPrincipalId = "human-1", expectedVersion = task.version) {
  return transitionTask(task, command, {
    actorPrincipalId,
    expectedVersion,
    occurredAt: timestamp,
  });
}

function apply(task, command, actorPrincipalId = "human-1") {
  const result = transition(task, command, actorPrincipalId);
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.task;
}

function inProgressTask() {
  let task = draft();
  task = apply(task, { type: "mark_ready" });
  task = apply(task, { type: "assign", assigneePrincipalId: "agent-1" });
  task = apply(task, { type: "start", executionRunId: "run-1" });
  return task;
}

function reviewTask() {
  return apply(inProgressTask(), {
    type: "submit_for_review",
    evidence: [
      { criterionId: "ac-1", artifactId: "artifact-1" },
      { criterionId: "ac-2", artifactId: "artifact-2" },
    ],
  }, "agent-1");
}

test("draft task starts with version zero and remains bound to its project", () => {
  const task = draft();
  assert.equal(task.projectId, "project-1");
  assert.equal(task.state, "draft");
  assert.equal(task.version, 0);
  assert.equal(task.workCycle, 1);
  assert.equal(task.activeExecutionRunId, null);
});


test("draft creation requires an owning project", () => {
  assert.throws(
    () => draft({ projectId: "" }),
    /project/,
  );
});

test("draft details can be revised before scheduling", () => {
  const task = draft({ scope: null, acceptanceCriteria: [] });
  const revised = apply(task, {
    type: "revise_draft",
    title: "Revised title",
    description: "Revised description",
    accountableOwnerPrincipalId: "human-2",
    scope: { resourceType: "project", resourceId: "project-2" },
    acceptanceCriteria: [{ id: "ac-1", description: "A criterion exists." }],
  });
  assert.equal(revised.title, "Revised title");
  assert.equal(revised.accountableOwnerPrincipalId, "human-2");
  assert.equal(revised.state, "draft");
});

test("draft cannot become ready without an accountable owner", () => {
  const task = draft({ accountableOwnerPrincipalId: null });
  const result = transition(task, { type: "mark_ready" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_accountable_owner");
});

test("draft cannot become ready without a resource scope", () => {
  const task = draft({ scope: null });
  const result = transition(task, { type: "mark_ready" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_scope");
});

test("draft cannot become ready without acceptance criteria", () => {
  const task = draft({ acceptanceCriteria: [] });
  const result = transition(task, { type: "mark_ready" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_acceptance_criteria");
});

test("valid transition increments version and emits an attributable event", () => {
  const result = transition(draft(), { type: "mark_ready" });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.task.state, "ready");
  assert.equal(result.task.version, 1);
  assert.equal(result.event.previousVersion, 0);
  assert.equal(result.event.newVersion, 1);
  assert.equal(result.event.actorPrincipalId, "human-1");
});

test("stale expected version is rejected without mutating the original task", () => {
  const task = apply(draft(), { type: "mark_ready" });
  const result = transition(task, { type: "assign", assigneePrincipalId: "agent-1" }, "human-1", 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(task.state, "ready");
  assert.equal(task.version, 1);
});

test("assignment requires an assignee and only follows Ready", () => {
  const ready = apply(draft(), { type: "mark_ready" });
  const missing = transition(ready, { type: "assign", assigneePrincipalId: " " });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "invalid_assignee");

  const assigned = apply(ready, { type: "assign", assigneePrincipalId: "agent-1" });
  assert.equal(assigned.state, "assigned");
  assert.equal(assigned.assigneePrincipalId, "agent-1");
});

test("execution starts only with an admitted execution run identifier", () => {
  const ready = apply(draft(), { type: "mark_ready" });
  const assigned = apply(ready, { type: "assign", assigneePrincipalId: "agent-1" });
  const missing = transition(assigned, { type: "start", executionRunId: "" });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "invalid_execution_run");

  const started = apply(assigned, { type: "start", executionRunId: "run-1" });
  assert.equal(started.state, "in_progress");
  assert.equal(started.activeExecutionRunId, "run-1");
});

test("blocked task resumes only after every declared blocker is resolved", () => {
  const blocked = apply(inProgressTask(), {
    type: "block",
    reason: "Waiting for dependency",
    blockers: [{ id: "dep-1", reason: "Dependency task is incomplete." }],
  });

  const partial = transition(blocked, { type: "resume", resolvedBlockerIds: [] });
  assert.equal(partial.ok, false);
  if (!partial.ok) assert.equal(partial.code, "unresolved_blockers");

  const resumed = apply(blocked, { type: "resume", resolvedBlockerIds: ["dep-1"] });
  assert.equal(resumed.state, "in_progress");
  assert.deepEqual(resumed.blockers, []);
});

test("review submission requires evidence mapped to every acceptance criterion", () => {
  const task = inProgressTask();
  const incomplete = transition(task, {
    type: "submit_for_review",
    evidence: [{ criterionId: "ac-1", artifactId: "artifact-1" }],
  }, "agent-1");
  assert.equal(incomplete.ok, false);
  if (!incomplete.ok) assert.equal(incomplete.code, "incomplete_evidence");

  const unknownCriterion = transition(task, {
    type: "submit_for_review",
    evidence: [
      { criterionId: "ac-1", artifactId: "artifact-1" },
      { criterionId: "not-real", artifactId: "artifact-2" },
    ],
  }, "agent-1");
  assert.equal(unknownCriterion.ok, false);
});

test("duplicate evidence references are rejected", () => {
  const result = transition(inProgressTask(), {
    type: "submit_for_review",
    evidence: [
      { criterionId: "ac-1", artifactId: "artifact-1" },
      { criterionId: "ac-1", artifactId: "artifact-1" },
      { criterionId: "ac-2", artifactId: "artifact-2" },
    ],
  }, "agent-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "incomplete_evidence");
});

test("submitter cannot independently review their own work", () => {
  const submitted = reviewTask();
  const result = transition(submitted, {
    type: "review",
    outcome: "passed",
    findings: [],
  }, "agent-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "reviewer_not_independent");
});

test("reviewer identity is derived from the authenticated actor context", () => {
  const submitted = reviewTask();
  const reviewed = apply(submitted, {
    type: "review",
    outcome: "changes_requested",
    findings: ["Add the missing assertion."],
  }, "human-3");
  assert.equal(reviewed.review?.reviewerPrincipalId, "human-3");
});

test("changes requested returns task to In Progress and records findings", () => {
  const submitted = reviewTask();
  const updated = apply(submitted, {
    type: "review",
    outcome: "changes_requested",
    findings: ["Add a missing edge-case test."],
  }, "human-2");
  assert.equal(updated.state, "in_progress");
  assert.equal(updated.review?.outcome, "changes_requested");
  assert.equal(updated.review?.findings.length, 1);
});

test("changes requested requires actionable findings", () => {
  const submitted = reviewTask();
  const result = transition(submitted, {
    type: "review",
    outcome: "changes_requested",
    findings: [],
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_review_findings");
});

test("independent passing review is the only implemented path to Completed", () => {
  const submitted = reviewTask();
  const completed = apply(submitted, {
    type: "review",
    outcome: "passed",
    findings: [],
  }, "human-2");
  assert.equal(completed.state, "completed");
  assert.equal(completed.review?.outcome, "passed");

  const cannotCancel = transition(completed, { type: "cancel", reason: "No longer needed." });
  assert.equal(cannotCancel.ok, false);
  if (!cannotCancel.ok) assert.equal(cannotCancel.code, "invalid_transition");
});

test("failed task can be explicitly reopened as a new work cycle", () => {
  const failed = apply(inProgressTask(), { type: "fail", reason: "Retry budget exhausted." });
  assert.equal(failed.state, "failed");

  const reopened = apply(failed, { type: "reopen", reason: "CEO authorized another attempt." });
  assert.equal(reopened.state, "ready");
  assert.equal(reopened.workCycle, 2);
  assert.equal(reopened.activeExecutionRunId, null);
  assert.equal(reopened.failureReason, null);
});

test("Failed cancellation is rejected until lifecycle semantics are decided", () => {
  const failed = apply(inProgressTask(), { type: "fail", reason: "Execution failed." });
  const result = transition(failed, { type: "cancel", reason: "Stop this task." });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "failed_task_cancellation_undefined");
});

test("cancellation requires a reason and is terminal", () => {
  const ready = apply(draft(), { type: "mark_ready" });
  const missingReason = transition(ready, { type: "cancel", reason: " " });
  assert.equal(missingReason.ok, false);
  if (!missingReason.ok) assert.equal(missingReason.code, "missing_reason");

  const cancelled = apply(ready, { type: "cancel", reason: "CEO cancelled the request." });
  assert.equal(cancelled.state, "cancelled");

  const reopened = transition(cancelled, { type: "reopen", reason: "Try again." });
  assert.equal(reopened.ok, false);
});

test("invalid context and malformed timestamps fail closed", () => {
  const task = draft();
  const emptyActor = transitionTask(task, { type: "mark_ready" }, {
    actorPrincipalId: " ",
    expectedVersion: 0,
    occurredAt: timestamp,
  });
  assert.equal(emptyActor.ok, false);
  if (!emptyActor.ok) assert.equal(emptyActor.code, "invalid_context");

  const badTime = transitionTask(task, { type: "mark_ready" }, {
    actorPrincipalId: "human-1",
    expectedVersion: 0,
    occurredAt: "not-a-date",
  });
  assert.equal(badTime.ok, false);
  if (!badTime.ok) assert.equal(badTime.code, "invalid_context");
});

test("unknown runtime command types fail closed without changing the aggregate", () => {
  const task = draft();
  const result = transition(task, { type: "invented_command" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
  assert.equal(task.version, 0);
  assert.equal(task.state, "draft");
});

test("malformed runtime command payloads return errors instead of throwing", () => {
  const ready = apply(draft(), { type: "mark_ready" });
  const missingAssignee = transition(ready, { type: "assign" });
  assert.equal(missingAssignee.ok, false);
  if (!missingAssignee.ok) assert.equal(missingAssignee.code, "invalid_assignee");

  const inProgress = inProgressTask();
  const malformedBlockers = transition(inProgress, {
    type: "block",
    reason: "Waiting",
    blockers: null,
  });
  assert.equal(malformedBlockers.ok, false);
  if (!malformedBlockers.ok) assert.equal(malformedBlockers.code, "invalid_blockers");

  const malformedEvidence = transition(inProgress, {
    type: "submit_for_review",
    evidence: null,
  }, "agent-1");
  assert.equal(malformedEvidence.ok, false);
  if (!malformedEvidence.ok) assert.equal(malformedEvidence.code, "missing_evidence");
});

test("malformed transition context fails closed", () => {
  const result = transitionTask(draft(), { type: "mark_ready" }, null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_context");
});

test("unknown review outcomes fail closed", () => {
  const submitted = reviewTask();
  const result = transition(submitted, {
    type: "review",
    outcome: "maybe",
    findings: [],
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_review_payload");
});

test("malformed review findings fail closed without throwing", () => {
  const submitted = reviewTask();
  const result = transition(submitted, {
    type: "review",
    outcome: "passed",
    findings: null,
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_review_payload");
});

test("transition attempts do not mutate source task objects", () => {
  const task = draft();
  const originalCriteria = task.acceptanceCriteria;
  const result = transition(task, { type: "mark_ready" });
  assert.equal(result.ok, true);
  assert.equal(task.state, "draft");
  assert.equal(task.version, 0);
  assert.equal(task.acceptanceCriteria, originalCriteria);
});
