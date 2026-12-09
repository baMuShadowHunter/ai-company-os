import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateWorkerToolAction,
} from "../src/domain/worker-authorization.ts";
import {
  TOOL_BROKER_AUDIENCE,
  createWorkerInstance,
  transitionWorkerInstance,
  issueWorkerCredential,
} from "../src/domain/worker-instance.ts";

const now = "2026-12-03T10:02:00.000Z";
const validFrom = "2026-12-03T09:00:00.000Z";
const leaseExpiresAt = "2026-12-03T10:05:00.000Z";
const payloadHash = "sha256:canonical-payload";

function attempt(overrides = {}) {
  return {
    id: "attempt-1",
    organizationId: "org-1",
    taskExecutionRunId: "run-1",
    agentPrincipalId: "agent-1",
    generation: 4,
    state: "running",
    leaseExpiresAt,
    ...overrides,
  };
}

function runtime() {
  const a = attempt();
  const created = createWorkerInstance({ id: "worker-1" }, a, {
    actorPrincipalId: "dispatcher-1",
    occurredAt: "2026-12-03T09:59:00.000Z",
  });
  assert.equal(created.ok, true);
  if (!created.ok) throw new Error(created.message);

  const activated = transitionWorkerInstance(
    created.worker,
    {
      type: "activate",
      runtimeReference: "container://worker-1",
      runtimeImageDigest: "sha256:runtime-image",
    },
    a,
    {
      actorPrincipalId: "dispatcher-1",
      expectedVersion: 0,
      occurredAt: "2026-12-03T10:00:00.000Z",
    },
  );
  assert.equal(activated.ok, true);
  if (!activated.ok) throw new Error(activated.message);

  const issued = issueWorkerCredential(
    {
      id: "credential-1",
      jti: "jti-1",
      verifierDigest: "hmac-sha256:stored-verifier",
      audience: TOOL_BROKER_AUDIENCE,
      expiresAt: "2026-12-03T10:04:00.000Z",
    },
    activated.worker,
    a,
    {
      actorPrincipalId: "credential-broker-1",
      occurredAt: "2026-12-03T10:01:00.000Z",
    },
  );
  assert.equal(issued.ok, true);
  if (!issued.ok) throw new Error(issued.message);
  return { attempt: a, worker: activated.worker, credential: issued.credential };
}

function directGrant(overrides = {}) {
  return {
    id: "grant-1",
    granteePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom,
    validUntil: "2026-12-03T11:00:00.000Z",
    revokedAt: null,
    canDelegate: false,
    maxCost: 10,
    ...overrides,
  };
}

function baseInput(overrides = {}) {
  const rt = runtime();
  const base = {
    request: {
      organizationId: "org-1",
      permission: "repository.contents.write",
      resourceType: "repository",
      resourceId: "repo-1",
      environment: "development",
      payloadHash,
      estimatedCost: 2,
    },
    actor: {
      id: "agent-1",
      organizationId: "org-1",
      kind: "agent",
      status: "active",
    },
    membership: {
      principalId: "agent-1",
      organizationId: "org-1",
      status: "active",
      validFrom,
      validUntil: null,
      revokedAt: null,
    },
    grant: directGrant(),
    delegationChain: [],
    workerCredential: rt.credential,
    worker: rt.worker,
    attempt: rt.attempt,
    manifestCapabilities: [
      {
        permission: "repository.contents.write",
        resourceType: "repository",
        resourceId: "repo-1",
        environment: "development",
      },
    ],
    budget: { spent: 1, reserved: 0 },
    policy: { version: "policy-v1", requiresHumanApproval: false, maxDelegationDepth: 0 },
    approval: null,
    approvalAuthority: null,
    evaluatedAt: now,
  };

  return {
    ...base,
    ...overrides,
    request: { ...base.request, ...overrides.request },
    actor: { ...base.actor, ...overrides.actor },
    membership: { ...base.membership, ...overrides.membership },
    grant: overrides.grant === undefined ? base.grant : overrides.grant,
    workerCredential: overrides.workerCredential ?? base.workerCredential,
    worker: overrides.worker ?? base.worker,
    attempt: overrides.attempt ?? base.attempt,
    manifestCapabilities: overrides.manifestCapabilities ?? base.manifestCapabilities,
    budget: { ...base.budget, ...overrides.budget },
    policy: { ...base.policy, ...overrides.policy },
  };
}

function approvalSnapshots(overrides = {}) {
  const approval = {
    id: "approval-1",
    organizationId: "org-1",
    requesterPrincipalId: "agent-1",
    approverPrincipalId: "human-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    payloadHash,
    policyVersion: "policy-v1",
    status: "approved",
    expiresAt: "2026-12-03T10:10:00.000Z",
    revokedAt: null,
    consumedAt: null,
    ...overrides.approval,
  };

  const approvalAuthority = {
    principal: {
      id: "human-1",
      organizationId: "org-1",
      kind: "human",
      status: "active",
      ...overrides.approver,
    },
    membership: {
      principalId: "human-1",
      organizationId: "org-1",
      status: "active",
      validFrom,
      validUntil: null,
      revokedAt: null,
      ...overrides.approverMembership,
    },
    grant: {
      id: "approver-grant-1",
      granteePrincipalId: "human-1",
      organizationId: "org-1",
      permission: "approval.decide",
      resourceType: "repository",
      resourceId: "repo-1",
      environment: "development",
      validFrom,
      validUntil: null,
      revokedAt: null,
      canDelegate: false,
      maxCost: 0,
      ...overrides.approverGrant,
    },
  };

  return { approval, approvalAuthority };
}

test("direct exact-scope grant plus current worker binding allows an action", () => {
  const result = evaluateWorkerToolAction(baseInput());
  assert.equal(result.decision, "allow");
  assert.equal(result.reasonCode, "authorized");
  assert.equal(result.matchedGrantId, "grant-1");
  assert.equal(result.actorPrincipalId, "agent-1");
  assert.equal(result.workerInstanceId, "worker-1");
});

test("inactive agent is denied", () => {
  const result = evaluateWorkerToolAction(baseInput({ actor: { status: "suspended" } }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "attempt_actor_mismatch");
});

test("revoked or expired organization membership is denied", () => {
  const result = evaluateWorkerToolAction(baseInput({
    membership: { status: "revoked", revokedAt: now },
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "membership_inactive");
});

test("missing direct grant is denied", () => {
  const result = evaluateWorkerToolAction(baseInput({ grant: null }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "permission_missing");
});

test("grant must match the exact resource and environment", () => {
  const wrongResource = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ resourceId: "another-repo" }),
  }));
  assert.equal(wrongResource.reasonCode, "permission_missing");

  const wrongEnvironment = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ environment: "production" }),
  }));
  assert.equal(wrongEnvironment.reasonCode, "permission_missing");
});

test("grant expiry and revocation are checked at action time", () => {
  const expired = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ validUntil: "2026-12-03T10:01:00.000Z" }),
  }));
  assert.equal(expired.reasonCode, "permission_missing");

  const revoked = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ revokedAt: "2026-12-03T10:01:00.000Z" }),
  }));
  assert.equal(revoked.reasonCode, "permission_missing");
});

test("manifest must independently allow the exact action and target", () => {
  const result = evaluateWorkerToolAction(baseInput({
    manifestCapabilities: [{
      permission: "repository.contents.write",
      resourceType: "repository",
      resourceId: "different-repo",
      environment: "development",
    }],
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "manifest_scope_missing");
});

test("worker credential binding is required before policy grants are considered", () => {
  const result = evaluateWorkerToolAction(baseInput({
    workerCredential: { ...runtime().credential, revokedAt: now },
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "worker_credential_invalid");
});

test("budget includes spent, reserved and requested cost", () => {
  const result = evaluateWorkerToolAction(baseInput({
    budget: { spent: 8, reserved: 1 },
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "budget_exceeded");
});

test("delegation can narrow a delegable exact-scope grant to an agent", () => {
  const delegation = {
    id: "delegation-1",
    parentDelegationId: null,
    delegatorPrincipalId: "human-manager-1",
    delegateePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom,
    validUntil: "2026-12-03T10:04:00.000Z",
    revokedAt: null,
    canSubdelegate: false,
    maxCost: 5,
  };
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({
      granteePrincipalId: "human-manager-1",
      canDelegate: true,
      maxCost: 10,
    }),
    delegationChain: [delegation],
    policy: { maxDelegationDepth: 1 },
  }));
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.delegationIds, ["delegation-1"]);
});

test("delegation cannot widen resource, environment, expiry or budget", () => {
  const delegation = {
    id: "delegation-1",
    parentDelegationId: null,
    delegatorPrincipalId: "human-manager-1",
    delegateePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom,
    validUntil: "2026-12-03T12:00:00.000Z",
    revokedAt: null,
    canSubdelegate: false,
    maxCost: 11,
  };
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({
      granteePrincipalId: "human-manager-1",
      canDelegate: true,
      validUntil: "2026-12-03T11:00:00.000Z",
      maxCost: 10,
    }),
    delegationChain: [delegation],
    policy: { maxDelegationDepth: 1 },
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "delegation_invalid");
});

test("delegation chain must end at the attempt's assigned agent", () => {
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ granteePrincipalId: "human-manager-1", canDelegate: true }),
    delegationChain: [{
      id: "delegation-1",
      parentDelegationId: null,
      delegatorPrincipalId: "human-manager-1",
      delegateePrincipalId: "other-agent",
      organizationId: "org-1",
      permission: "repository.contents.write",
      resourceType: "repository",
      resourceId: "repo-1",
      environment: "development",
      validFrom,
      validUntil: "2026-12-03T10:04:00.000Z",
      revokedAt: null,
      canSubdelegate: false,
      maxCost: 5,
    }],
  }));
  assert.equal(result.reasonCode, "delegation_invalid");
});

test("multi-hop delegation requires explicit subdelegation and preserves every parent ceiling", () => {
  const first = {
    id: "delegation-1",
    parentDelegationId: null,
    delegatorPrincipalId: "human-manager-1",
    delegateePrincipalId: "agent-middle",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom: "2026-12-03T09:10:00.000Z",
    validUntil: "2026-12-03T10:04:00.000Z",
    revokedAt: null,
    canSubdelegate: true,
    maxCost: 8,
  };
  const second = {
    id: "delegation-2",
    parentDelegationId: "delegation-1",
    delegatorPrincipalId: "agent-middle",
    delegateePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom: "2026-12-03T09:20:00.000Z",
    validUntil: "2026-12-03T10:03:00.000Z",
    revokedAt: null,
    canSubdelegate: false,
    maxCost: 5,
  };
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({
      granteePrincipalId: "human-manager-1",
      canDelegate: true,
      maxCost: 10,
    }),
    delegationChain: [first, second],
    policy: { maxDelegationDepth: 2 },
  }));
  assert.equal(result.decision, "allow");
  assert.deepEqual(result.delegationIds, ["delegation-1", "delegation-2"]);

  const forbidden = evaluateWorkerToolAction(baseInput({
    grant: directGrant({
      granteePrincipalId: "human-manager-1",
      canDelegate: true,
      maxCost: 10,
    }),
    delegationChain: [{ ...first, canSubdelegate: false }, second],
    policy: { maxDelegationDepth: 2 },
  }));
  assert.equal(forbidden.reasonCode, "delegation_invalid");
});

test("revoked delegation is rejected even while its parent grant remains active", () => {
  const delegation = {
    id: "delegation-1",
    parentDelegationId: null,
    delegatorPrincipalId: "human-manager-1",
    delegateePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom,
    validUntil: "2026-12-03T10:04:00.000Z",
    revokedAt: "2026-12-03T10:01:30.000Z",
    canSubdelegate: false,
    maxCost: 5,
  };
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ granteePrincipalId: "human-manager-1", canDelegate: true }),
    delegationChain: [delegation],
    policy: { maxDelegationDepth: 1 },
  }));
  assert.equal(result.reasonCode, "delegation_invalid");
});

test("high-impact policy requires a payload-bound independent human approval", () => {
  const approval = approvalSnapshots();
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...approval,
  }));
  assert.equal(result.decision, "allow");
  assert.equal(result.approvalId, "approval-1");
});

test("missing approval is denied when policy requires it", () => {
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
  }));
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "approval_required");
});

test("approval for a changed payload is denied", () => {
  const approval = approvalSnapshots({ approval: { payloadHash: "sha256:other-payload" } });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...approval,
  }));
  assert.equal(result.reasonCode, "approval_invalid");
});

test("approver must be human, active, a member and hold approval.decide", () => {
  const noMembership = approvalSnapshots({
    approverMembership: { status: "revoked", revokedAt: now },
  });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...noMembership,
  }));
  assert.equal(result.reasonCode, "approver_not_authorized");
});

test("requester cannot approve their own request", () => {
  const selfApproval = approvalSnapshots({
    approval: {
      requesterPrincipalId: "human-1",
      approverPrincipalId: "human-1",
    },
  });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...selfApproval,
  }));
  assert.equal(result.reasonCode, "approval_invalid");
});

test("agent actor cannot be the human approver", () => {
  const selfApproval = approvalSnapshots({
    approval: { approverPrincipalId: "agent-1" },
    approver: { id: "agent-1", kind: "agent" },
    approverMembership: { principalId: "agent-1" },
    approverGrant: { granteePrincipalId: "agent-1" },
  });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...selfApproval,
  }));
  assert.equal(result.reasonCode, "approval_invalid");
});

test("approval must use current policy version and remain unrevoked", () => {
  const oldPolicy = approvalSnapshots({ approval: { policyVersion: "policy-old" } });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...oldPolicy,
  }));
  assert.equal(result.reasonCode, "approval_invalid");
});

test("a consumed approval cannot authorize a second action", () => {
  const approval = approvalSnapshots({ approval: { status: "consumed", consumedAt: now } });
  const result = evaluateWorkerToolAction(baseInput({
    policy: { requiresHumanApproval: true, maxDelegationDepth: 0 },
    ...approval,
  }));
  assert.equal(result.reasonCode, "approval_invalid");
});

test("delegation depth is bounded by the explicit policy snapshot", () => {
  const delegation = {
    id: "delegation-1",
    parentDelegationId: null,
    delegatorPrincipalId: "human-manager-1",
    delegateePrincipalId: "agent-1",
    organizationId: "org-1",
    permission: "repository.contents.write",
    resourceType: "repository",
    resourceId: "repo-1",
    environment: "development",
    validFrom,
    validUntil: "2026-12-03T10:04:00.000Z",
    revokedAt: null,
    canSubdelegate: false,
    maxCost: 5,
  };
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ granteePrincipalId: "human-manager-1", canDelegate: true }),
    delegationChain: [delegation],
    policy: { maxDelegationDepth: 0 },
  }));
  assert.equal(result.reasonCode, "delegation_invalid");
});

test("malformed context fails closed without throwing", () => {
  const result = evaluateWorkerToolAction(null);
  assert.equal(result.decision, "deny");
  assert.equal(result.reasonCode, "invalid_context");
});

test("delegation cannot be used when the source grant disallows delegation", () => {
  const result = evaluateWorkerToolAction(baseInput({
    grant: directGrant({ granteePrincipalId: "human-manager-1", canDelegate: false }),
    delegationChain: [{
      id: "delegation-1",
      parentDelegationId: null,
      delegatorPrincipalId: "human-manager-1",
      delegateePrincipalId: "agent-1",
      organizationId: "org-1",
      permission: "repository.contents.write",
      resourceType: "repository",
      resourceId: "repo-1",
      environment: "development",
      validFrom,
      validUntil: "2026-12-03T10:04:00.000Z",
      revokedAt: null,
      canSubdelegate: false,
      maxCost: 5,
    }],
  }));
  assert.equal(result.reasonCode, "delegation_invalid");
});
