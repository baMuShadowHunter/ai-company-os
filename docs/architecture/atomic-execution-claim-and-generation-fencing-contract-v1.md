# Atomic execution claim and generation-fencing contract v1

- Date: 2026-12-03
- Status: Proposed persistence contract; no claim repository or SQL claim transaction implemented
- Scope: first PostgreSQL-backed TaskExecutionRun/ExecutionAttempt claim, lease, reclaim and stale-worker fencing
- Related: state-machines-v1.md, execution-runtime-contract-v1.md, reliable-event-delivery-and-idempotency-contract-v1.md, identity-and-authorization-implementation-contract-v1.md, PostgreSQL application access contract v1, tenant PostgreSQL transaction helper v0.1, ADR 0003, ADR 0008, ADR 0009

## 1. Goal and safety invariants

The next database increment must prove that multiple schedulers/workers cannot own the same execution run concurrently and that a stale worker cannot regain authority after a newer generation is committed.

Invariants:
1. At most one active ExecutionAttempt exists for a TaskExecutionRun.
2. A claim is serialized against the TaskExecutionRun aggregate, not protected by an in-memory mutex.
3. Every successful new claim allocates a strictly increasing generation.
4. The attempt, run pointer, audit record and outbox event commit atomically.
5. A failed transaction produces no usable worker credential or dispatch.
6. A stale generation cannot renew, submit, mutate canonical state or pass the action broker.
7. Lease expiry is a database-time decision and does not prove process termination.
8. Workspace reuse requires runtime containment/isolation evidence; default to a new isolated workspace for a new generation.
9. Runtime workers have no direct PostgreSQL credentials or control-plane database network route.
10. All authorization is rechecked from server-side identity/grant records; worker/model claims are not trusted.

## 2. Aggregate and relational shape

The production schema is not finalized. The following are required logical relationships, not executable migration SQL.

### TaskExecutionRun

Required fields:
- id, organization_id, task_id;
- state, version;
- max_attempts, attempts_used;
- current_attempt_id, current_generation, current_worker_principal_id;
- created_at, updated_at.

Required constraints:
- unique (organization_id, id);
- tenant-safe FK to Task;
- check 0 <= attempts_used <= max_attempts;
- check current_attempt_id and current_worker_principal_id are both null or both non-null;
- active states (Running, AwaitingReview) require a current attempt; inactive/terminal states do not;
- composite FK ensures the current attempt belongs to this exact run, organization, generation and worker.

### ExecutionAttempt

Required fields:
- id, organization_id, task_id, task_execution_run_id;
- attempt_number, generation, state;
- worker_principal_id, runtime_instance_id;
- claim_token_digest or an explicitly selected credential reference;
- workspace_id;
- lease_expires_at, started_at, heartbeat_at, submitted_at, ended_at;
- created_at, updated_at.

Required constraints:
- unique (organization_id, task_execution_run_id, generation);
- unique (organization_id, task_execution_run_id, attempt_number);
- tenant-safe FK to Task and TaskExecutionRun;
- worker principal must be a RuntimeWorker identity bound to this exact attempt/generation;
- at most one active attempt per run, enforced by a partial unique index or an equivalent constraint-backed design;
- lease expiry must be after attempt creation;
- immutable attempt identity and generation after creation.

The exact active-state set must be agreed with the review lifecycle. Candidate active states: Claimed, Running and Submitted. Expired, Fenced, Failed, Succeeded and Cancelled are not active. Changes-requested review must explicitly close/rework the submitted attempt before another attempt is claimed.

### Current-attempt pointer integrity

A plain `current_attempt_id` FK is insufficient: it could point to another run or generation. Use a composite FK or a deferred constraint trigger that proves all of:
- organization_id matches;
- task_execution_run_id matches;
- attempt ID matches;
- generation matches current_generation;
- worker principal matches current_worker_principal_id.

The pointer is updated in the same transaction that inserts the new attempt.

## 3. Claim command and transaction

The command carries:
- stable command_id/idempotency key;
- organization and task-execution-run reference;
- scheduler/initiating actor resolved from authenticated server-side identity;
- requested worker/runtime allocation reference;
- workspace allocation reference;
- policy-approved lease duration and budget facts;
- canonical request payload hash.

The server must not accept caller-supplied principal kind, role, organization membership, policy decision or approval state as proof.

Transaction outline:
1. Validate the authenticated scheduler/agent identity and its task/resource grant before admission.
2. Allocate command/attempt/workspace identifiers and a secure worker-credential strategy.
3. Enter `withTenantTransaction` using the verified organization ID.
4. Lock the TaskExecutionRun row with `SELECT ... FOR UPDATE` (or use a proven equivalent compare-and-swap).
5. Re-read and validate state = Queued, attempt budget, cancellation state, concurrency policy and idempotency key.
6. Compute generation = committed current_generation + 1.
7. Establish an attempt-bound RuntimeWorker identity using the separately approved identity-provisioning path.
8. Insert ExecutionAttempt with state Claimed, unique attempt number/generation, lease expiry from database clock and token digest/credential reference.
9. Update TaskExecutionRun to Running, increment attempts_used and version, and set the exact current attempt/generation/worker pointer.
10. Insert AuditEvent and OutboxEvent in the same transaction.
11. Commit.
12. Only after commit is confirmed may the dispatcher start the isolated runtime and deliver an attempt-scoped credential.

Do not call an LLM, create a GitHub branch, push code or invoke a provider inside this transaction.

## 4. Locking and concurrency reasoning

A row lock on the single TaskExecutionRun ownership row is the initial candidate because all claims for that run must serialize on one canonical record.

Expected behavior under PostgreSQL READ COMMITTED:
- claimant A locks the queued run;
- claimant B blocks on the same row;
- A creates attempt/generation N, updates run and commits;
- B acquires the lock and sees the committed current state;
- B rejects because the run is no longer Queued (or returns the idempotent result if it carries the same command ID and payload hash).

This must be demonstrated with independent database connections and real transactions. A mocked repository or sequential test is insufficient.

Use both:
- row-level serialization for the state transition;
- database uniqueness constraints as a final invariant against programming mistakes or alternate write paths.

Do not rely on an in-process mutex. Do not assume SERIALIZABLE isolation is required before testing the row-lock design; choose isolation based on observed anomalies and concurrency tests.

## 5. Lease time and renewal

Lease expiry is calculated using the database clock inside the claim/renew transaction. PostgreSQL `now()` / `CURRENT_TIMESTAMP` is fixed at transaction start; `clock_timestamp()` returns actual wall-clock time during the transaction. The exact expression must be used consistently and tested.

Renewal must atomically verify:
- attempt ID;
- bound worker principal;
- claim-token digest or credential identity;
- current generation and run pointer;
- attempt state Claimed/Running;
- lease has not expired;
- new expiry strictly extends current expiry;
- grant, membership, policy and budget remain valid.

A renewal after lease expiry is denied. A stale generation cannot renew after a newer generation is committed.

Do not set a production lease duration or heartbeat interval in this contract. These values depend on runtime startup latency, tool-call duration, network partitions and recovery objectives; benchmark them before pinning.

## 6. Reclaim and fencing

Reclaim is not the same operation as a normal first claim.

A reclaim flow must:
1. lock the TaskExecutionRun row;
2. confirm the current attempt's lease expired according to database time;
3. mark the old attempt Expired/Fenced according to the lifecycle policy;
4. ensure the old runtime is contained or allocate a new isolated workspace;
5. allocate a strictly newer generation;
6. create a new attempt and update the run pointer atomically;
7. append audit/outbox events;
8. commit before dispatching the successor.

Lease expiry alone does not prove the process stopped. A successor must not write to the old attempt's mutable workspace until the runtime controller proves containment or workspace isolation. Prefer a new workspace per attempt.

The broker validates the current generation immediately before every consequential action. A stale worker may still be alive, but it must have no authority to push, create/update a PR, merge, deploy or mutate canonical state.

## 7. Idempotency and credential-delivery ambiguity

The claim command needs a stable idempotency key and canonical payload hash.

- Same key + same payload: return/reconcile the same logical claim; do not create a second attempt.
- Same key + different payload: reject and audit.
- Duplicate outbox delivery: dispatcher deduplicates by event ID and command ID.
- Crash after DB commit but before dispatch: outbox recovery dispatches the committed attempt.
- Crash after credential minting but before delivery: credential reissue/reconciliation must be safe and scoped to the same attempt/generation.

Open design issue: if the raw opaque claim token is generated before commit and only its hash is stored, a lost response after successful commit may leave the worker without the raw token. The system must choose and test one strategy before implementation:
1. mint an attempt-scoped short-lived credential after commit from a trusted broker;
2. derive a stable, high-entropy token from a broker-held secret and attempt/generation, storing only its digest;
3. store an encrypted, short-lived credential envelope in a dedicated secret service for one-time retrieval.

Do not store a raw worker token in the database, outbox payload, task transcript or LLM context. Do not return a token before commit confirmation. The credential strategy is deliberately unresolved here.

## 8. Runtime worker identity provisioning — unresolved security boundary

The identity contract requires RuntimeWorker to be bound to exactly one attempt and generation. The generic tenant runtime DB role is deliberately not granted access to the global principals registry.

Before claim SQL is implemented, decide which trusted control-plane component provisions the RuntimeWorker principal/subtype:
- scheduler/dispatcher service with a dedicated least-privilege identity-provisioning capability;
- separate identity service issuing a worker identity/binding;
- another explicit server-side provisioning protocol.

The runtime worker itself must not create its own principal, choose its organization, bind itself to an attempt or mint its own permissions. Do not weaken the global principal registry grants merely to make a claim function convenient.

## 9. Audit and outbox transaction

One successful claim transaction must atomically persist:
- TaskExecutionRun version/state/current pointer;
- ExecutionAttempt row and generation;
- RuntimeWorker binding or verified reference;
- AuditEvent with actor, organization, run, attempt, generation, command ID and policy version;
- OutboxEvent with stable event ID, aggregate version and correlation ID.

Outbox publishing happens after commit and is at-least-once. Dispatcher inbox dedupe prevents duplicate runtime creation. External runtime creation cannot be part of the database transaction; uncertain runtime creation must be reconciled by stable runtime allocation ID.

## 10. Required PostgreSQL concurrency and failure tests

### Competing claims
1. Start 20 independent connections against one Queued run with distinct command IDs and workers.
2. Synchronize them at a barrier before the claim transaction.
3. Assert exactly one claim succeeds.
4. Assert exactly one active attempt exists.
5. Assert attempts_used increments once.
6. Assert current_generation increments once.
7. Assert run pointer matches the winning attempt and worker.
8. Assert all losing attempts leave no partial rows, audit records or outbox events.

### Idempotency
9. Same command ID + same payload returns the same logical attempt.
10. Same command ID + changed payload is rejected.
11. Duplicate outbox event does not start a second runtime.

### Lease and fencing
12. Renew before expiry extends lease.
13. Renew after expiry is rejected.
14. Reclaim increments generation.
15. Old generation cannot renew, submit or mutate run.
16. Old generation cannot perform a broker action after new generation commits.
17. Old workspace is not reused until containment/isolation is proven.

### Transaction failure
18. Failure before commit leaves no attempt/run/audit/outbox changes.
19. Crash after commit before dispatch is recovered by outbox.
20. Lost COMMIT response is reconciled by command ID before retry.
21. Audit/outbox insert failure rolls back the claim.
22. Cancellation racing claim produces one serialized valid outcome.
23. Cancellation racing renewal cannot leave a cancelled run with a valid worker lease.

Run these against PostgreSQL 18.7 using separate PoolClient connections. Add PostgreSQL 19 as a compatibility lane before promoting it.

## 11. Implementation sequence

1. Resolve worker identity provisioning and credential delivery.
2. Finalize the relational constraints and migration order, including circular attempt/run pointer FKs.
3. Implement SQL repository commands using the tenant transaction helper.
4. Add a single-connection deterministic claim test.
5. Add two-connection and 20-connection race tests.
6. Add idempotency, audit/outbox and crash-recovery tests.
7. Add reclaim/fencing tests with a simulated stale worker.
8. Only after the database proof passes, connect one isolated runtime adapter.

This is a persistence contract, not an implementation or security certification.
