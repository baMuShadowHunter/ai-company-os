# Authorization transaction proof v0.1

- Date: 2026-12-03
- Status: Disposable PostgreSQL transaction proof; verified by GitHub Actions run #128; not production-approved
- Schema/function: `db/proof/authorization/001-authorization-transaction.sql`
- Seed: `db/proof/authorization/002-seed.sql`
- Assertions: `db/proof/authorization/003-assertions.sql`
- Concurrency runner: `scripts/test-authorization-transaction-proof.sh`
- CI: `.github/workflows/domain-core.yml`

## 1. What is being proven

The pure Worker Tool Authorization evaluator returns an allow/deny decision but does not persist or reserve anything. Before an external side effect, the broker needs one database transaction that:
- rechecks current attempt, worker, credential, agent membership, direct grant and attempt manifest capability;
- checks the current action-policy version;
- locks and consumes an exact payload-bound human approval when required;
- locks and reserves the action budget;
- creates one durable action intent;
- writes its outbox event in the same transaction.

This disposable proof tests those database semantics. It is not a production migration or complete authorization service.

## 2. Locking and write order

The function uses one consistent lock order:
1. idempotency key / existing action intent;
2. current action policy;
3. ExecutionAttempt;
4. WorkerInstance;
5. WorkerCredential;
6. Agent principal, membership, resource grant and manifest capability;
7. ApprovalRequest and independent approver authority when required;
8. ActionBudget;
9. consume approval, reserve budget, mark action intent pending, insert outbox event.

Rows whose revocation or lifecycle changes must take effect before an action are locked with `FOR SHARE` or `FOR UPDATE` while the action transaction is open. The budget and approval are locked `FOR UPDATE`.

## 3. Idempotency behavior

- The organization/idempotency-key pair is unique.
- A retry with the same request hash returns the original action-intent ID and does not reserve budget, consume approval or insert another outbox event.
- Reusing the same key with a different request hash fails.
- A concurrent same-key/same-hash request waits for the first transaction and resolves to the committed intent.
- The canonical request hash is supplied by the trusted application layer; this proof does not choose a production canonicalization or cryptographic hashing library.

## 4. Atomicity and concurrency scenarios

The SQL assertions cover:
- successful approval consumption + budget reservation + action intent + outbox;
- same-key retry without duplicate reservation;
- same key with a different request hash;
- budget failure rolling back the earlier placeholder intent and leaving approval unconsumed;
- exact payload mismatch;
- expired approval;
- requester/approver self-approval;
- approver without `approval.decide`;
- forced outbox uniqueness failure rolling back approval, budget and action intent.

The shell runner also executes concurrent PostgreSQL sessions to test:
- two distinct requests competing for one approval: only one may consume it;
- two different approvals competing for one limited budget: only one may reserve the remaining budget;
- two identical idempotent requests: both resolve successfully to one action intent and one reservation/outbox event.

## 5. Verification evidence

GitHub Actions run #128 completed successfully for workflow commit `8692fc790e36de5c120711a42d6b344f959a1704`. The PostgreSQL authorization transaction step passed its schema, seed, assertion and concurrent-session scenarios: one-time approval race, budget overspend race, and same-key/same-hash idempotency race. The same run passed strict TypeScript checking, all 142 unit/domain tests, the four-kind principal/tenant proof, the WorkerInstance alternative-model proof and all six live transaction-helper integration tests.

Workflow: https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47093904068

## 6. Deliberate limitations

- The proof supports direct exact-scope resource grants only; delegated authority is not yet rechecked in this SQL transaction. The pure evaluator validates delegation snapshots, but production must add locked delegation-row validation before enabling delegated actions.
- No production DB roles, grants, RLS policies, connection-pool behavior or isolation-level tuning are selected.
- No provider call is made. The outbox event is the durable handoff point.
- No worker credential signature, token format, proof-of-possession or runtime attestation is implemented here.
- No exactly-once delivery claim is made; outbox consumers must be idempotent and reconcile unknown provider outcomes.
- No production schema migration is created.

## 7. Next gate

1. Add locked delegation-chain validation and revocation tests before delegated actions can be enabled in the broker.
2. Add RLS/tenant-isolation tests for action-intent, budget, approval and outbox tables.
3. Add budget release/settlement and action-failure reconciliation transactions.
4. Integrate the function behind a service-only broker boundary; do not expose it to workers or models.
5. Recheck attempt generation, credential, membership, grant and approval immediately before provider dispatch, because state can change after the intent/outbox transaction commits.
6. Benchmark contention and lock duration under realistic concurrent action volume.

This proof establishes only the tested database behavior under its test schema and PostgreSQL service; it is not a production readiness certification.
