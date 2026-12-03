# WorkerInstance domain core v0.1 — experimental alternative

- Date: 2026-12-03
- Status: Experimental pure TypeScript model; verified by GitHub Actions run #104; not production-approved
- Branch: `dev`
- Source: `src/domain/worker-instance.ts`
- Tests: `test/worker-instance.test.mjs`
- Related: proposed ADR 0010, WorkerInstance PostgreSQL proof, worker credential protocol comparison

## 1. Why this is separate

The existing ExecutionAttempt prototype still models a worker principal. ADR 0010 proposes an alternative in which durable principals remain human, agent and service, while a runtime process is represented as an attempt-scoped WorkerInstance.

This module is a parallel prototype for that alternative. It does not replace or silently migrate the existing ExecutionAttempt model. Keep both until the identity model is reviewed and explicitly approved.

## 2. What the prototype models

### WorkerInstance lifecycle
- A WorkerInstance is created only from a server-loaded, claimed/running, unexpired ExecutionAttempt snapshot.
- Organization, TaskExecutionRun, ExecutionAttempt and generation are copied from that trusted snapshot; callers cannot choose a different generation.
- Initial state is Provisioning.
- Activation requires a runtime reference and immutable runtime image digest.
- Active/Provisioning workers may terminate or fail with a reason.
- Terminated and Failed are terminal in this prototype.
- Optimistic version is required for every transition.
- Actor identity comes from trusted context; this function does not authenticate or authorize that actor.

### Credential metadata lifecycle
- Worker credentials are separate records from WorkerInstances.
- The domain stores a verifier digest/reference and JTI, never a raw credential.
- Issuance requires an Active WorkerInstance and a still-current attempt generation.
- Audience is fixed to the exact tool-broker identifier.
- Expiry must be after issuance and no later than the attempt lease.
- Revocation is an explicit immutable timestamp transition.
- Credential rotation, token format and cryptographic verifier remain infrastructure decisions.

### Broker binding check
After the infrastructure layer verifies the presented secret/signature/key, the pure binding function checks:
- credential belongs to the WorkerInstance;
- worker belongs to the exact organization, TaskExecutionRun, attempt and generation;
- credential audience is exactly the tool broker;
- credential is not revoked or expired;
- worker remains active;
- attempt remains claimed/running, current and within lease.

This function is not a complete authorization decision. It does not evaluate the AgentIdentity's current membership, grants, delegation, approval, budget, manifest capability or target resource. The broker must do those checks separately for every action.

## 3. What is deliberately not implemented

- Authentication provider, signing algorithm, token format or issuer.
- Secure random credential generation, hashing/HMAC implementation or secret delivery.
- Database persistence, unique JTI constraints, transaction boundaries or atomic credential rotation.
- Worker process creation, container attestation, termination or runtime isolation.
- Broker API, mTLS, SPIFFE/SPIRE, JWT verification or opaque-token lookup.
- Agent membership/grant/delegation/approval authorization.
- External action idempotency, provider execution or audit persistence.

## 4. Test intent

The test suite covers attempt binding, lease expiry, runtime activation, optimistic version conflicts, terminal worker states, exact broker audience, credential expiry bounded by the attempt lease, credential revocation, stale generation and terminal attempt rejection.

GitHub Actions run #104 completed successfully for source commit `17b590f2c6bd9c2d0eb6e86c2867df52f2620a81`. The strict TypeScript check and all 117 domain/unit tests passed; the same run also passed the four-kind principal/tenant proof, WorkerInstance alternative PostgreSQL proof and all six live PostgreSQL transaction-helper integration tests.

Workflow: https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47092569702

## 5. Review gates

1. Run strict TypeScript check and all WorkerInstance unit tests.
2. Compare the TypeScript lifecycle with the PostgreSQL WorkerInstance alternative proof.
3. Add concurrency/persistence tests for credential rotation and revocation.
4. Add real credential-verifier tests once a format is selected.
5. Add broker tests for copied-token replay, stale generation and grant revocation.
6. Only after proof and CEO approval, decide whether this alternative replaces the RuntimeWorker Principal prototype.

This is an experimental domain core, not a production runtime or security boundary.
