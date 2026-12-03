import test from "node:test";
import assert from "node:assert/strict";
import {
  TOOL_BROKER_AUDIENCE,
  createWorkerInstance,
  transitionWorkerInstance,
  issueWorkerCredential,
  revokeWorkerCredential,
  evaluateWorkerCredentialBinding,
} from "../src/domain/worker-instance.ts";

const t0 = "2026-12-03T10:00:00.000Z";
const t1 = "2026-12-03T10:01:00.000Z";
const t2 = "2026-12-03T10:02:00.000Z";
const t3 = "2026-12-03T10:03:00.000Z";
const lease = "2026-12-03T10:05:00.000Z";

function attempt(overrides = {}) {
  return {
    id: "attempt-1",
    organizationId: "org-1",
    taskExecutionRunId: "run-1",
    agentPrincipalId: "agent-1",
    generation: 4,
    state: "claimed",
    leaseExpiresAt: lease,
    ...overrides,
  };
}

function context(actorPrincipalId = "dispatcher-1", occurredAt = t0, expectedVersion = 0) {
  return { actorPrincipalId, occurredAt, expectedVersion };
}

function createWorker(attemptSnapshot = attempt()) {
  const result = createWorkerInstance({ id: "worker-1" }, attemptSnapshot, {
    actorPrincipalId: "dispatcher-1",
    occurredAt: t0,
  });
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.worker;
}

function activate(worker, attemptSnapshot = attempt(), at = t1) {
  const result = transitionWorkerInstance(
    worker,
    {
      type: "activate",
      runtimeReference: "container://worker-1",
      runtimeImageDigest: "sha256:immutable-image-digest",
    },
    attemptSnapshot,
    context("dispatcher-1", at, worker.version),
  );
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.worker;
}

function issue(worker, attemptSnapshot = attempt(), overrides = {}) {
  const result = issueWorkerCredential(
    {
      id: "credential-1",
      jti: "jti-1",
      verifierDigest: "hmac-sha256:stored-verifier",
      audience: TOOL_BROKER_AUDIENCE,
      expiresAt: "2026-12-03T10:04:00.000Z",
      ...overrides,
    },
    worker,
    attemptSnapshot,
    { actorPrincipalId: "credential-broker-1", occurredAt: t2 },
  );
  assert.equal(result.ok, true, result.ok ? "" : result.message);
  return result.credential;
}

test("worker is created as an attempt-scoped runtime entity, not a principal", () => {
  const result = createWorkerInstance({ id: "worker-1" }, attempt(), {
    actorPrincipalId: "dispatcher-1",
    occurredAt: t0,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.worker.state, "provisioning");
  assert.equal(result.worker.executionAttemptId, "attempt-1");
  assert.equal(result.worker.generation, 4);
  assert.equal("principalId" in result.worker, false);
  assert.equal(result.event.previousVersion, null);
});

test("worker cannot be provisioned for an unclaimed or terminal attempt", () => {
  const result = createWorkerInstance({ id: "worker-1" }, attempt({ state: "fenced" }), {
    actorPrincipalId: "dispatcher-1",
    occurredAt: t0,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "attempt_not_claimed");
});

test("worker cannot be provisioned after the attempt lease expires", () => {
  const result = createWorkerInstance(
    { id: "worker-1" },
    attempt({ leaseExpiresAt: t0 }),
    { actorPrincipalId: "dispatcher-1", occurredAt: t1 },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "attempt_not_claimed");
});

test("activation binds runtime reference and immutable image digest", () => {
  const worker = activate(createWorker());
  assert.equal(worker.state, "active");
  assert.equal(worker.runtimeReference, "container://worker-1");
  assert.equal(worker.runtimeImageDigest, "sha256:immutable-image-digest");
  assert.equal(worker.version, 1);
  assert.equal(worker.startedAt, t1);
});

test("activation rejects missing runtime identity", () => {
  const worker = createWorker();
  const result = transitionWorkerInstance(
    worker,
    { type: "activate", runtimeReference: " ", runtimeImageDigest: "sha256:image" },
    attempt(),
    context("dispatcher-1", t1, worker.version),
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_runtime_identity");
});

test("activation rejects stale generation or mismatched attempt", () => {
  const worker = createWorker();
  const result = transitionWorkerInstance(
    worker,
    {
      type: "activate",
      runtimeReference: "container://worker-1",
      runtimeImageDigest: "sha256:image",
    },
    attempt({ generation: 5 }),
    context("dispatcher-1", t1, worker.version),
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_attempt_binding");
});

test("activation rejects an attempt whose lease has expired", () => {
  const worker = createWorker();
  const result = transitionWorkerInstance(
    worker,
    {
      type: "activate",
      runtimeReference: "container://worker-1",
      runtimeImageDigest: "sha256:image",
    },
    attempt({ leaseExpiresAt: t1 }),
    context("dispatcher-1", t2, worker.version),
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "attempt_lease_expired");
});

test("stale worker version is rejected", () => {
  const worker = activate(createWorker());
  const result = transitionWorkerInstance(
    worker,
    { type: "terminate", reason: "Finished." },
    attempt(),
    context("dispatcher-1", t2, 0),
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
});

test("worker termination is terminal and requires a reason", () => {
  const worker = activate(createWorker());
  const missing = transitionWorkerInstance(
    worker,
    { type: "terminate", reason: " " },
    attempt(),
    context("dispatcher-1", t2, worker.version),
  );
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "missing_reason");

  const terminated = transitionWorkerInstance(
    worker,
    { type: "terminate", reason: "Execution attempt ended." },
    attempt(),
    context("dispatcher-1", t2, worker.version),
  );
  assert.equal(terminated.ok, true);
  if (!terminated.ok) return;
  assert.equal(terminated.worker.state, "terminated");

  const cannotReactivate = transitionWorkerInstance(
    terminated.worker,
    {
      type: "activate",
      runtimeReference: "container://replacement",
      runtimeImageDigest: "sha256:image",
    },
    attempt(),
    context("dispatcher-1", t3, terminated.worker.version),
  );
  assert.equal(cannotReactivate.ok, false);
});

test("credential cannot be issued before WorkerInstance is active", () => {
  const worker = createWorker();
  const result = issueWorkerCredential(
    {
      id: "credential-1",
      jti: "jti-1",
      verifierDigest: "digest",
      audience: TOOL_BROKER_AUDIENCE,
      expiresAt: "2026-12-03T10:04:00.000Z",
    },
    worker,
    attempt(),
    { actorPrincipalId: "credential-broker-1", occurredAt: t1 },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "worker_not_active");
});

test("credential is limited to exact tool-broker audience", () => {
  const worker = activate(createWorker());
  const result = issueWorkerCredential(
    {
      id: "credential-1",
      jti: "jti-1",
      verifierDigest: "digest",
      audience: "company-os-admin-api",
      expiresAt: "2026-12-03T10:04:00.000Z",
    },
    worker,
    attempt(),
    { actorPrincipalId: "credential-broker-1", occurredAt: t2 },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_audience");
});

test("credential expiry must not exceed attempt lease", () => {
  const worker = activate(createWorker());
  const result = issueWorkerCredential(
    {
      id: "credential-1",
      jti: "jti-1",
      verifierDigest: "digest",
      audience: TOOL_BROKER_AUDIENCE,
      expiresAt: "2026-12-03T10:06:00.000Z",
    },
    worker,
    attempt(),
    { actorPrincipalId: "credential-broker-1", occurredAt: t2 },
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_credential");
});

test("credential binding is accepted only for current worker, attempt, generation and audience", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const result = evaluateWorkerCredentialBinding(credential, worker, attempt(), t3);
  assert.deepEqual(result, { ok: true });
});

test("credential binding rejects a revoked credential", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const revoked = revokeWorkerCredential(credential, {
    actorPrincipalId: "security-service-1",
    occurredAt: t3,
  });
  assert.equal(revoked.ok, true);
  if (!revoked.ok) return;
  const result = evaluateWorkerCredentialBinding(revoked.credential, worker, attempt(), t3);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "credential_revoked");
});

test("credential binding rejects an expired credential", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const result = evaluateWorkerCredentialBinding(
    credential,
    worker,
    attempt(),
    "2026-12-03T10:04:00.000Z",
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "credential_expired");
});

test("credential binding rejects a stale or fenced attempt generation", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const result = evaluateWorkerCredentialBinding(
    credential,
    worker,
    attempt({ generation: 5, state: "running" }),
    t3,
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_attempt_binding");
});

test("credential binding rejects a terminal attempt even if the token has not expired", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const result = evaluateWorkerCredentialBinding(
    credential,
    worker,
    attempt({ state: "fenced" }),
    t3,
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "stale_attempt_generation");
});

test("credential revocation is idempotency-safe and cannot be repeated", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const revoked = revokeWorkerCredential(credential, {
    actorPrincipalId: "security-service-1",
    occurredAt: t3,
  });
  assert.equal(revoked.ok, true);
  if (!revoked.ok) return;

  const duplicate = revokeWorkerCredential(revoked.credential, {
    actorPrincipalId: "security-service-1",
    occurredAt: "2026-12-03T10:03:30.000Z",
  });
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.code, "credential_revoked");
});

test("credential validity cannot outlive its attempt lease", () => {
  const worker = activate(createWorker());
  const credential = issue(worker);
  const result = evaluateWorkerCredentialBinding(
    credential,
    worker,
    attempt({ leaseExpiresAt: t3 }),
    t3,
  );
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "stale_attempt_generation");
});
