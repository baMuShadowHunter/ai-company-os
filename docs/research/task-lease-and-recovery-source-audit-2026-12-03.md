# Task lease and recovery source audit — Paperclip follow-up

- Date: 2026-12-03
- Status: Source inspection of upstream Paperclip; not a security certification
- Repository inspected: https://github.com/paperclipai/paperclip

## Executive finding

Paperclip is a valuable reference for durable execution ownership, but its implementation is substantially more complex than a basic queue lease. The inspected native execution lease code uses a database clock, exact owner/attempt/controller identity, row locks, bounded renewal, and recovery-state checks. Its own design note describes an explicit claim-token/epoch protocol as a follow-up step, with unresolved fencing gaps at the time of that note.

Therefore, do not describe Paperclip as proof that ordinary lease expiry is sufficient or that its current design is a drop-in, fully fenced execution protocol. Reuse the concepts and failure tests; implement and verify our own smaller contract around the specific side effects Company OS supports.

## 1. Direct source observations

### Native execution lease implementation

Inspected:
- [native-execution-lease.ts](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease.ts)

Observed in source:
- Native session execution lease TTL is 20 minutes.
- Renewal cadence is 5 minutes.
- Renewal SQL statement timeout is bounded at 10 seconds.
- Renewal uses the database clock (clock_timestamp()) for expiry and deadline updates.
- Renewal is conditional on company/run/issue, owner token, attempt, controller boot ID, PID and process start identity.
- The renewal path obtains the coordinator row lock before testing/renewing expiry, specifically to avoid reviving a lease whose expiry passed while waiting for a lock.
- The source treats host sleep as a distinct failure mode: expiry means nobody renewed, not proof that the owner process is gone.
- A local owner may reclaim its own lapsed lease only when the exact controller generation and recovery state show no competing actor has taken ownership.
- Renewal is batched per database/process to reduce transaction overhead, while exceptional cases may renew alone.

These are implementation details from the inspected revision, not recommended Company OS TTL values. Our TTL must follow task duration, runtime characteristics and failure detection requirements.

### Explicit claim-token design note

Inspected:
- [Explicit claim tokens for native execution leases](https://github.com/paperclipai/paperclip/blob/master/doc/plans/2026-11-09-explicit-native-lease-claim-tokens.md)

The document labels explicit claim tokens as a proposed follow-up (step 2), while step 1 is described as shipped. It explains that the current expiry/recovery scheme still relies on every actor that acts on a lapsed lease writing specific fields under a coordinator lock. The proposed follow-up adds a claim token and monotonically increasing epoch, with conditional claims so only one recovery actor wins.

The note identifies remaining race classes in the earlier step, including workspace finalization, orphan sweeping, shared-workspace holder detection and cross-host owner confirmation. It also describes rolling-upgrade ordering and a race test per consumer as requirements.

Important interpretation: this is an upstream design note, not evidence that the proposed token/epoch step was merged or that all gaps are fixed in the current release. Verify current code and tests again before relying on it.

### Recovery and retry lifecycle

Inspected:
- [task-recovery.md](https://github.com/paperclipai/paperclip/blob/master/doc/task-recovery.md)
- [run-completion.ts](https://github.com/paperclipai/paperclip/blob/master/server/src/services/heartbeat/run-completion.ts)
- [heartbeat queue](https://github.com/paperclipai/paperclip/blob/master/server/src/services/heartbeat/queue.ts)

The recovery documentation describes durable retry receipts and idempotency keys, one accepted successor per retry intent, workspace reuse only after prior executor ownership is settled, and refusal to replay when external effects or execution evidence are uncertain. It distinguishes a saved retry intent from execution authority: normal admission and access checks still run when the request resumes.

The run-completion module is a large lifecycle coordinator with many failure families, retries, workspace settlement and publication receipts. This is evidence of the operational complexity that appears once a product supports real agents and persistent workspaces. It is not a reason to copy the module wholesale.

## 2. Implications for Company OS

1. Keep lease expiry and process-death detection separate. Expiry makes a run eligible for recovery; it does not prove the old worker is stopped.
2. Use monotonically increasing generations/epochs and an opaque claim token. Persist only a hash of the token where feasible.
3. Every control-plane mutation must compare the current generation. A stale worker must be unable to renew, complete, fail, cancel or publish task state.
4. External side effects require a broker that checks current authority immediately before acting. Where the external system cannot accept fencing, serialize actions and use idempotency/reconciliation.
5. Use database time for lease expiry. Worker wall clocks must not decide ownership.
6. Define lock ordering and transaction boundaries. A lock-order mismatch can create deadlocks; bounded statement timeouts and safe retries are needed.
7. Retry intent, task admission, workspace ownership, execution lease and external publication are distinct state machines. Do not compress them into one status field.
8. A restart/retry must not begin in a workspace that may still be written by an old executor. Prove containment and workspace ownership separately.
9. Keep the first Company OS execution protocol deliberately smaller: claim, renew, fenced transition, side-effect authorization, release, expiry recovery and audit. Add host-sleep reacquisition and remote-runner protocols only when those runtime modes are actually supported.

## 3. Proposed Company OS claim protocol

- Claim transaction locks the task execution row, verifies eligibility and increments generation.
- Generate a cryptographically random claim token; store its hash with owner, run ID, attempt, generation and DB-clock expiry.
- Return the raw token only to a trusted runtime broker over an authenticated channel.
- Renewal is a conditional update matching task/company, run, owner, attempt, token hash and generation, and only if no newer generation exists.
- Before each external effect, the broker rechecks the exact generation and records an idempotency receipt.
- Reclaim locks the row, records the old owner as fenced, increments generation and creates a new claim.
- A worker whose generation is stale cannot write state or ask the broker to perform a side effect.
- Completion, failure, cancellation and release are compare-and-set transitions under the same authority contract.

A database lease cannot stop an already-running process from making a direct external call. Therefore, workers must not hold broad GitHub or production credentials. All consequential external effects must pass through a broker or an explicitly constrained capability that enforces current ownership.

## 4. Required race and recovery tests

- Two workers claim the same task concurrently: exactly one generation wins.
- Old worker resumes after expiry and after a new generation is issued: every state mutation and broker side effect is rejected.
- Worker sleeps past lease expiry without dying: behavior is explicit; no duplicate owner is admitted.
- Renewal waits on a row lock until after expiry: it cannot revive a stale generation.
- Cancellation races with renewal and completion: one serialized transition wins.
- Broker receives duplicate action requests after network timeout: one external effect, or a reconciled known outcome.
- Worker crashes before, during and after Git push/PR creation: recovery does not duplicate or misreport the action.
- Workspace owner disappears but process liveness is unknown: no new writer starts until containment is proved.
- Database deadlock/statement timeout during renewal: bounded retry without widening authority.
- Duplicate webhook/retry receipt: no duplicate execution generation.
- Rolling deployment across schema/protocol versions: old and new workers cannot both own the same task.

## 5. Limitations

This review inspected selected Paperclip source and design documents. It did not execute the code, run its test suite, inspect every provider adapter, or verify the current state of every proposed upstream follow-up. No Paperclip code is copied into Company OS. No Company OS implementation or concurrency test has been created yet.
