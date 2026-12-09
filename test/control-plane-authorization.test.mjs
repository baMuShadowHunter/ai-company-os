import test from "node:test";
import assert from "node:assert/strict";
import { evaluateControlPlaneAction } from "../src/domain/control-plane-authorization.ts";

const now = "2026-12-04T10:00:00.000Z";
const principal = { id: "human-1", organizationId: "org-1", kind: "human", status: "active" };
const membership = {
  principalId: "human-1", organizationId: "org-1", status: "active",
  validFrom: "2026-12-01T00:00:00.000Z", validUntil: null, revokedAt: null,
};
const action = {
  organizationId: "org-1", permission: "workflow.plan",
  resourceType: "project", resourceId: "project-1", environment: "development",
};
const grant = {
  id: "grant-1", organizationId: "org-1", principalId: "human-1",
  permission: "workflow.plan", resourceType: "project", resourceId: "project-1",
  environment: "development", validFrom: "2026-12-01T00:00:00.000Z",
  validUntil: null, revokedAt: null,
};
function evaluate(overrides = {}) {
  return evaluateControlPlaneAction({
    principal, membership, grants: [grant], action, evaluatedAt: now, ...overrides,
  });
}

test("allows only one active exact-scope direct grant", () => {
  const result = evaluate();
  assert.equal(result.decision, "allow");
  assert.equal(result.reason, "authorized");
  assert.equal(result.matchedGrantId, "grant-1");
});

test("denies missing grants and never infers permission from job title", () => {
  assert.equal(evaluate({ grants: [] }).reason, "grant_missing");
});

test("denies grants for another project, permission or environment", () => {
  assert.equal(evaluate({ grants: [{ ...grant, resourceId: "project-2" }] }).reason, "grant_missing");
  assert.equal(evaluate({ grants: [{ ...grant, permission: "workflow.start" }] }).reason, "grant_missing");
  assert.equal(evaluate({ grants: [{ ...grant, environment: "production" }] }).reason, "grant_missing");
});

test("denies inactive principals and non-human runtime workers", () => {
  assert.equal(evaluate({ principal: { ...principal, status: "suspended" } }).reason, "principal_inactive");
  assert.equal(evaluate({ principal: { ...principal, kind: "runtime_worker" } }).reason, "principal_kind_not_supported");
});

test("denies inactive, expired, revoked or mismatched membership", () => {
  assert.equal(evaluate({ membership: null }).reason, "membership_inactive");
  assert.equal(evaluate({ membership: { ...membership, status: "revoked" } }).reason, "membership_inactive");
  assert.equal(evaluate({ membership: { ...membership, validUntil: "2026-12-04T09:00:00.000Z" } }).reason, "membership_inactive");
  assert.equal(evaluate({ membership: { ...membership, organizationId: "org-2" } }).reason, "membership_inactive");
});

test("checks grant validity and revocation at decision time", () => {
  assert.equal(evaluate({ grants: [{ ...grant, validUntil: "2026-12-04T09:00:00.000Z" }] }).reason, "grant_missing");
  assert.equal(evaluate({ grants: [{ ...grant, revokedAt: now }] }).reason, "grant_missing");
  assert.equal(evaluate({ grants: [{ ...grant, validFrom: "2026-12-05T00:00:00.000Z" }] }).reason, "grant_missing");
});

test("denies ambiguous duplicate grants instead of selecting one", () => {
  assert.equal(evaluate({ grants: [grant, { ...grant, id: "grant-2" }] }).reason, "grant_missing");
});

test("denies cross-organization and malformed requests", () => {
  assert.equal(evaluate({ action: { ...action, organizationId: "org-2" } }).reason, "invalid_context");
  assert.equal(evaluate({ evaluatedAt: "not-a-time" }).reason, "invalid_context");
});
