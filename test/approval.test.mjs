import test from "node:test";
import assert from "node:assert/strict";
import {
  createDraftApproval,
  transitionApproval,
} from "../src/domain/approval.ts";

const timestamp = "2026-12-03T10:00:00.000Z";
const expiresAt = "2026-12-03T11:00:00.000Z";
const target = { resourceType: "github_pull_request", resourceId: "repo-a#42" };
const payloadHash = "sha256:0123456789abcdef";

function draft() {
  return createDraftApproval({
    id: "approval-1",
    organizationId: "org-1",
    requesterPrincipalId: "human-1",
    createdAt: timestamp,
  });
}

function transition(approval, command, actorPrincipalId = "human-1", expectedVersion = approval.version, occurredAt = timestamp) {
  return transitionApproval(approval, command, {
    actorPrincipalId,
    expectedVersion,
    occurredAt,
  });
}

function apply(approval, command, actorPrincipalId = "human-1", occurredAt = timestamp) {
  const result = transition(approval, command, actorPrincipalId, approval.version, occurredAt);
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.approval;
}

function requested() {
  return apply(draft(), {
    type: "request",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
    policyVersion: "policy-v1",
    expiresAt,
  });
}

function approved() {
  return apply(requested(), {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [],
  }, "human-2");
}

test("draft approval starts without an action payload", () => {
  const approval = draft();
  assert.equal(approval.state, "draft");
  assert.equal(approval.version, 0);
  assert.equal(approval.payloadHash, null);
  assert.equal(approval.decision, null);
});

test("only the recorded requester can submit the approval request", () => {
  const result = transition(draft(), {
    type: "request",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
    policyVersion: "policy-v1",
    expiresAt,
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_requester");
});

test("request requires an exact action, target, payload hash and policy version", () => {
  const result = transition(draft(), {
    type: "request",
    actionType: "",
    target,
    payloadHash,
    policyVersion: "policy-v1",
    expiresAt,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_approval_payload");
});

test("request expiry must be a valid future timestamp", () => {
  const result = transition(draft(), {
    type: "request",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
    policyVersion: "policy-v1",
    expiresAt: timestamp,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_expiry");
});

test("valid request records immutable target and payload binding", () => {
  const approval = requested();
  assert.equal(approval.state, "requested");
  assert.equal(approval.actionType, "github.merge_pull_request");
  assert.deepEqual(approval.target, target);
  assert.equal(approval.payloadHash, payloadHash);
  assert.equal(approval.policyVersion, "policy-v1");
  assert.equal(approval.version, 1);
});

test("requester cannot approve their own action", () => {
  const result = transition(requested(), {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [],
  }, "human-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "requester_cannot_approve");
});

test("independent approver can approve the exact requested payload", () => {
  const approval = approved();
  assert.equal(approval.state, "approved");
  assert.equal(approval.decision?.outcome, "approved");
  assert.equal(approval.decision?.decidedByPrincipalId, "human-2");
  assert.equal(approval.decision?.payloadHash, payloadHash);
});

test("rejection requires a reason", () => {
  const result = transition(requested(), {
    type: "decide",
    outcome: "rejected",
    reason: null,
    findings: [],
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_decision_reason");
});

test("changes requested requires a reason and actionable findings", () => {
  const result = transition(requested(), {
    type: "decide",
    outcome: "changes_requested",
    reason: "The PR needs more work.",
    findings: [],
  }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_review_findings");
});

test("changes requested is recorded as a distinct terminal decision", () => {
  const approval = apply(requested(), {
    type: "decide",
    outcome: "changes_requested",
    reason: "Please update the PR.",
    findings: ["The approved head SHA is not current."],
  }, "human-2");
  assert.equal(approval.state, "changes_requested");

  const cannotReapprove = transition(approval, {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [],
  }, "human-3");
  assert.equal(cannotReapprove.ok, false);
});

test("malformed decision reason and findings fail closed", () => {
  const malformedReason = transition(requested(), {
    type: "decide",
    outcome: "approved",
    reason: { injected: true },
    findings: [],
  }, "human-2");
  assert.equal(malformedReason.ok, false);
  if (!malformedReason.ok) assert.equal(malformedReason.code, "invalid_decision");

  const malformedFinding = transition(requested(), {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [""],
  }, "human-2");
  assert.equal(malformedFinding.ok, false);
  if (!malformedFinding.ok) assert.equal(malformedFinding.code, "invalid_decision");
});

test("approval cannot be decided after expiry", () => {
  const result = transition(requested(), {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [],
  }, "human-2", 1, expiresAt);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "approval_expired");
});

test("expiry command cannot run before the expiry timestamp", () => {
  const result = transition(requested(), { type: "expire" }, "system-expirer", 1, timestamp);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "not_expired");
});

test("requested approval can expire at or after its deadline", () => {
  const approval = apply(requested(), { type: "expire" }, "system-expirer", expiresAt);
  assert.equal(approval.state, "expired");
  assert.equal(approval.expiredAt, expiresAt);
});

test("broker consumption requires an exact action, target and payload hash", () => {
  const wrongPayload = transition(approved(), {
    type: "consume",
    actionType: "github.merge_pull_request",
    target,
    payloadHash: "sha256:different",
  }, "github-broker");
  assert.equal(wrongPayload.ok, false);
  if (!wrongPayload.ok) assert.equal(wrongPayload.code, "payload_mismatch");

  const wrongTarget = transition(approved(), {
    type: "consume",
    actionType: "github.merge_pull_request",
    target: { resourceType: "github_pull_request", resourceId: "repo-b#42" },
    payloadHash,
  }, "github-broker");
  assert.equal(wrongTarget.ok, false);
  if (!wrongTarget.ok) assert.equal(wrongTarget.code, "payload_mismatch");
});

test("approved action is consumed once after broker confirmation", () => {
  const approval = apply(approved(), {
    type: "consume",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
  }, "github-broker");
  assert.equal(approval.state, "consumed");
  assert.equal(approval.consumedByPrincipalId, "github-broker");
  assert.equal(approval.consumedAt, timestamp);

  const duplicate = transition(approval, {
    type: "consume",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
  }, "github-broker");
  assert.equal(duplicate.ok, false);
});

test("approved request cannot be consumed after expiry", () => {
  const result = transition(approved(), {
    type: "consume",
    actionType: "github.merge_pull_request",
    target,
    payloadHash,
  }, "github-broker", 2, expiresAt);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "approval_expired");
});

test("requested or approved approval can be revoked with a reason", () => {
  const approval = apply(approved(), {
    type: "revoke",
    reason: "Repository grant was revoked.",
  }, "human-2");
  assert.equal(approval.state, "revoked");
  assert.equal(approval.revocationReason, "Repository grant was revoked.");
});

test("revocation requires a reason", () => {
  const result = transition(requested(), { type: "revoke", reason: " " }, "human-2");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "missing_reason");
});

test("stale approval version is rejected", () => {
  const approval = requested();
  const result = transition(approval, {
    type: "decide",
    outcome: "approved",
    reason: null,
    findings: [],
  }, "human-2", 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
});

test("unknown runtime approval commands fail closed", () => {
  const result = transition(draft(), { type: "invented" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
});

test("malformed approval context fails closed", () => {
  const result = transitionApproval(draft(), { type: "request" }, null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_context");
});
