# WorkerInstance alternative-model proof v0.1

- Date: 2026-12-03
- Status: Disposable PostgreSQL 18.7 proof passed in GitHub Actions run #91; not a production schema or approved decision
- Branch: `dev`
- Schema: `db/proof/worker-instance/001-worker-instance-model.sql`
- Seed: `db/proof/worker-instance/002-seed.sql`
- Assertions: `db/proof/worker-instance/003-assertions.sql`
- Runner: `scripts/test-worker-instance-proof.sh`
- Workflow: `.github/workflows/domain-core.yml`
- Related: proposed ADR 0010 and runtime-worker identity model review

## 1. Question being tested

Should an ephemeral coding runtime be inserted into the durable Principal registry, or should it be an execution-scoped WorkerInstance attached to one ExecutionAttempt?

The existing public-schema proof validates the four-kind Principal registry, including RuntimeWorker. This alternative proof creates an isolated `worker_model` schema and tests the three durable principal kinds (human, agent, service) plus a separate WorkerInstance entity.

Neither proof is production schema or a CEO-approved decision. They are competing prototypes used to expose integrity and lifecycle trade-offs.

## 2. Relational model under test

- `principals`: durable human, agent and service identities only.
- `agent_identities`: identifies which durable agent principal is responsible for an attempt.
- `task_execution_runs`: durable execution lifecycle.
- `execution_attempts`: one attempt with its responsible AgentIdentity and monotonically positive generation.
- `worker_instances`: one ephemeral process/container bound to an exact organization, attempt and generation.
- `execution_audit_events`: records both the responsible durable AgentIdentity and the exact worker/attempt/generation.

A WorkerInstance is not a Principal and cannot be referenced by ordinary principal membership. The attempt's AgentIdentity remains the accountable actor; WorkerInstance supplies runtime provenance.

## 3. Database constraints exercised

1. WorkerInstance references an existing ExecutionAttempt using the composite key `(organization_id, execution_attempt_id, generation)`.
2. A unique key prevents more than one WorkerInstance for the same organization/attempt.
3. A worker cannot bind to another organization's attempt.
4. A worker cannot bind to a generation different from the attempt's generation.
5. A worker cannot become an ordinary principal membership because memberships reference only durable principals.
6. Credential JTI is unique within the organization.
7. The candidate broker audience is constrained to `company-os-tool-broker`.
8. Credential expiry must be later than issue time.
9. Execution audit requires the worker/attempt/generation tuple to match and the durable actor to be the AgentIdentity assigned to that exact attempt.

## 4. Verification evidence

GitHub Actions run #91 completed successfully for assertion commit `03facd55999fe619b6677636cb36ddb2c67bbb0f`. The `Run PostgreSQL WorkerInstance alternative-model proof` step passed on PostgreSQL 18.7, including schema creation, seed data, positive assertions and the added negative checks for duplicate workers per attempt, stale generation, cross-organization binding, wrong broker audience and audit actor mismatch. In the same run, the existing four-kind principal/tenant proof, all domain tests, strict TypeScript check and all six live PostgreSQL transaction-helper integration tests also passed.

Workflow: https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47091990328

## 5. What this proof does not establish

- It does not authenticate a workload credential or validate its signature, issuer, audience claim, expiry or replay at runtime.
- A database audience column is a structural assertion only; the broker must validate the signed credential.
- It does not prove immediate credential revocation, grant revocation or stale-generation rejection at the broker.
- It does not prove the runtime process lacks direct network access to PostgreSQL or provider APIs.
- It does not prove runtime attestation or container isolation.
- It does not implement role/grant/delegation authorization or RLS.
- It does not replace the original four-kind subtype-integrity proof.
- It does not select JWT, opaque token, mTLS, SPIFFE/SPIRE or any credential issuer.
- It is not a production migration.

## 6. How to interpret the comparison

The four-kind Principal proof demonstrates that a registry-plus-subtype pattern can enforce a closed set of actor kinds. The WorkerInstance proof demonstrates that process identity can instead be constrained by execution-domain foreign keys, without granting the process ordinary membership or a role.

The second model reduces the risk of treating ephemeral runtime processes as workforce identities, but moves more responsibility to the broker:
- authenticate the worker instance;
- resolve its exact attempt and generation;
- resolve the responsible AgentIdentity;
- re-check current grants, delegation, approval, budget and manifest;
- reject stale/revoked attempts before every external side effect.

The proofs do not alone settle the decision. Evaluate schema complexity, credential delivery/revocation, audit attribution, broker availability and runtime isolation together.

## 7. Next verification gate

1. Run both proofs in the same PostgreSQL CI job.
2. Review whether the WorkerInstance uniqueness rule is one process per attempt or whether supervised process replacement needs multiple worker-instance history rows per attempt.
3. Add broker-level tests for copied credential replay, generation fencing, grant revocation and exact audience validation.
4. Verify the control plane and runtime network boundaries.
5. Update the identity contract, authorization matrix and schema blueprint only after the alternative passes and the CEO approves ADR 0010.

**Current decision status:** ADR 0010 remains proposed. This proof is evidence for review, not approval to replace the existing Principal model.
