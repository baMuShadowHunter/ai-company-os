import test from "node:test";
import assert from "node:assert/strict";
import {
  createWorkforceProfile,
  transitionWorkforceProfile,
  workforceCharterComplete,
} from "../src/domain/workforce-profile.ts";

const now = "2026-12-04T10:00:00.000Z";
const completeCharter = {
  mission: "Own engineering delivery quality.",
  expertise: "TypeScript and API engineering.",
  competencyLimits: "Cannot deploy production without approval.",
  deliverables: "Reviewed code and test receipts.",
  qualityStandards: "Type-check and tests pass.",
  decisionRights: "May choose implementation details within task scope.",
  successMeasures: "Accepted deliverables and low rework.",
  capabilities: ["typescript", "api-design"],
};
const incompleteCharter = { ...completeCharter, mission: "", capabilities: [] };

function profile(overrides = {}) {
  return createWorkforceProfile({
    id: "profile-1",
    organizationId: "org-1",
    name: "Engineering Specialist",
    title: "Software Engineer",
    departmentId: "engineering",
    kind: "ai",
    roleLevel: "specialist",
    charter: completeCharter,
    createdAt: now,
    ...overrides,
  });
}

function transition(value, command, actor = "ceo-1", expectedVersion = value.version) {
  return transitionWorkforceProfile(value, command, {
    actorPrincipalId: actor,
    expectedVersion,
    occurredAt: now,
  });
}

function apply(value, command, actor = "ceo-1") {
  const result = transition(value, command, actor);
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.profile;
}

function activeProfile() {
  let value = profile();
  value = apply(value, { type: "assign_principal", principalId: "agent-1", principalKind: "agent" });
  return apply(value, { type: "activate" });
}

test("new workforce position starts planned and separate from principal identity", () => {
  const value = profile();
  assert.equal(value.status, "planned");
  assert.equal(value.principalId, null);
  assert.equal(value.principalKind, null);
  assert.equal(value.charterVersion, 1);
  assert.equal(value.version, 0);
});

test("creation rejects self-reporting and malformed capability identifiers", () => {
  assert.throws(() => profile({ reportsToProfileId: "profile-1" }), /reporting line/);
  assert.throws(() => profile({ charter: { ...completeCharter, capabilities: ["TypeScript"] } }), /Capabilities/);
  assert.throws(() => profile({ charter: { ...completeCharter, capabilities: ["api-design", "api-design"] } }), /Capabilities/);
});

test("charter completeness requires every narrative field and at least one capability", () => {
  assert.equal(workforceCharterComplete(completeCharter), true);
  assert.equal(workforceCharterComplete(incompleteCharter), false);
});

test("activation requires canonical principal assignment and a complete charter", () => {
  const missingPrincipal = transition(profile(), { type: "activate" });
  assert.equal(missingPrincipal.ok, false);
  if (!missingPrincipal.ok) assert.equal(missingPrincipal.code, "missing_principal");

  let assigned = profile();
  assigned = apply(assigned, { type: "assign_principal", principalId: "agent-1", principalKind: "agent" });
  const incomplete = profile({ charter: incompleteCharter });
  const assignedIncomplete = apply(incomplete, { type: "assign_principal", principalId: "agent-2", principalKind: "agent" });
  const result = transition(assignedIncomplete, { type: "activate" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_charter");
  assert.equal(assigned.status, "planned");
});

test("principal kind must match the workforce position kind", () => {
  const result = transition(profile(), {
    type: "assign_principal",
    principalId: "human-1",
    principalKind: "human",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "principal_kind_mismatch");
});

test("a valid AI role can be assigned an agent principal and activated", () => {
  const active = activeProfile();
  assert.equal(active.status, "active");
  assert.equal(active.principalId, "agent-1");
  assert.equal(active.principalKind, "agent");
  assert.equal(active.version, 2);
});

test("active profiles must be suspended before charter revision", () => {
  const active = activeProfile();
  const blocked = transition(active, { type: "revise_charter", charter: completeCharter });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.code, "invalid_transition");

  const suspended = apply(active, { type: "suspend", reason: "Reviewing role scope." });
  const revised = apply(suspended, {
    type: "revise_charter",
    charter: { ...completeCharter, successMeasures: "Accepted work with evidence and low rework." },
  });
  assert.equal(revised.charterVersion, 2);
  assert.equal(revised.version, 4);
  assert.equal(revised.status, "suspended");
});

test("suspended profile resumes only with a valid principal and charter", () => {
  const suspended = apply(activeProfile(), { type: "suspend", reason: "Temporary pause." });
  const resumed = apply(suspended, { type: "resume" });
  assert.equal(resumed.status, "active");
  assert.equal(resumed.version, 4);
});

test("reporting line cannot point to the same profile", () => {
  const result = transition(profile(), { type: "set_reporting_line", reportsToProfileId: "profile-1" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "self_reporting_line");
});

test("stale profile versions are rejected without mutation", () => {
  const value = profile();
  const result = transition(value, { type: "assign_principal", principalId: "agent-1", principalKind: "agent" }, "ceo-1", 9);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
  assert.equal(value.principalId, null);
});

test("suspension and retirement require reasons and retirement is terminal", () => {
  const active = activeProfile();
  const missingReason = transition(active, { type: "suspend", reason: " " });
  assert.equal(missingReason.ok, false);
  if (!missingReason.ok) assert.equal(missingReason.code, "missing_reason");

  const retired = apply(active, { type: "retire", reason: "Role no longer needed." });
  assert.equal(retired.status, "retired");
  const cannotResume = transition(retired, { type: "resume" });
  assert.equal(cannotResume.ok, false);
  if (!cannotResume.ok) assert.equal(cannotResume.code, "invalid_transition");
});
