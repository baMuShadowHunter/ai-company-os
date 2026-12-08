import test from "node:test";
import assert from "node:assert/strict";
import { decideCompanyWorkPlan } from "../src/domain/company-work-plan-decision.ts";

const current = {
  id: "plan-1",
  organizationId: "org-1",
  proposedByPrincipalId: "agent-manager-1",
  state: "awaiting_ceo_review",
  version: 4,
  decision: null,
};
const context = { actorPrincipalId: "human-ceo-1", occurredAt: "2026-12-06T10:00:00.000Z" };
const command = { expectedVersion: 4, outcome: "approved", reason: "The proposal is evidence-backed.", findings: [] };

test("approves a pending manager plan with actor, reason and incremented version", () => {
  const result = decideCompanyWorkPlan(current, command, context);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.plan.state, "approved");
    assert.equal(result.plan.version, 5);
    assert.deepEqual(result.decision, {
      outcome: "approved",
      decidedByPrincipalId: context.actorPrincipalId,
      decidedAt: context.occurredAt,
      reason: command.reason,
      findings: [],
    });
  }
});

test("rejects stale optimistic versions", () => {
  const result = decideCompanyWorkPlan(current, { ...command, expectedVersion: 3 }, context);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
});

test("does not allow a proposer to decide their own plan", () => {
  const result = decideCompanyWorkPlan(current, command, { ...context, actorPrincipalId: current.proposedByPrincipalId });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "proposer_cannot_decide");
});

test("requires actionable findings when requesting changes", () => {
  const result = decideCompanyWorkPlan(current, { ...command, outcome: "changes_requested", findings: [] }, context);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_command");
});

test("requires a reason for every decision and rejects a second transition", () => {
  const missingReason = decideCompanyWorkPlan(current, { ...command, reason: " " }, context);
  assert.equal(missingReason.ok, false);
  if (!missingReason.ok) assert.equal(missingReason.code, "invalid_command");
  const approved = decideCompanyWorkPlan(current, command, context);
  assert.equal(approved.ok, true);
  if (approved.ok) {
    const second = decideCompanyWorkPlan(approved.plan, { ...command, expectedVersion: 5, outcome: "rejected" }, { ...context, actorPrincipalId: "human-ceo-2" });
    assert.equal(second.ok, false);
    if (!second.ok) assert.equal(second.code, "invalid_transition");
  }
});
