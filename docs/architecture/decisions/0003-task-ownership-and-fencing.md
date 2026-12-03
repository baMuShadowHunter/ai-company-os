# ADR 0003: Durable Task Ownership with Leases and Fencing

- **Status:** Proposed; database choice and topology not yet finalized
- **Date:** 2026-12-03

## Context

A task may be claimed by multiple workers due to retries, process crashes, host sleep, queue redelivery or scheduler races. A simple locked-until timestamp is insufficient: an old worker may resume after its lease expires and continue performing side effects while a replacement worker is already active.

Paperclip's native execution lease implementation demonstrates database-clock expiry, row locking, identity checks and controller-generation fencing. Our product needs an explicit contract independent of Paperclip.

## Decision proposal

Model task ownership as a durable lease with a monotonically increasing fencing generation.

Each claim attempt records:
- task ID and company/project scope;
- worker ID and run/attempt ID;
- opaque random claim token (store only a cryptographic hash);
- monotonically increasing generation/epoch;
- attempt number and configured max attempts;
- lease expiry based on database time;
- worker boot/runtime identity where useful;
- status and audit timestamps.

### Claim
Within one database transaction:
1. Lock the task/claim row.
2. Verify task is eligible, not cancelled, within retry budget and not already held by a valid owner.
3. Increment generation and attempt number.
4. Create a fresh opaque claim token and store only its hash.
5. Set owner and expiry using database time.
6. Record an immutable claim event.
7. Return token once to the trusted worker broker.

### Renew
- Renew only if task ID, worker/run ID, token hash and generation all match.
- Use database time and a bounded TTL.
- A stale generation cannot renew.
- Renewal must not resurrect a generation after a new owner has claimed it.

### Side effects
Before any consequential external action (Git push, PR creation/update, artifact publication, approval transition), the broker verifies the current generation and task policy. Where possible, use an idempotency key derived from task + generation + action identity. External side effects must be reconciled after ambiguous network failures.

### Reclaim/recovery
- Lease expiry makes a task eligible for recovery; it does not prove the old process stopped.
- Recovery transaction locks the row, increments generation, records the previous owner as fenced and assigns the new owner.
- All subsequent control-plane writes from the old generation are rejected.
- External side-effect broker checks fencing immediately before acting; if the external system cannot validate fencing, broker serialization and idempotency/reconciliation are required.

### Completion/failure/cancel
Use explicit state transitions with expected current generation and valid transition checks. Cancel/reassign invalidates the current generation. Every transition writes an audit event in the same transaction.

## Upstream source-audit refinement

The Paperclip source audit reinforces that lease expiry is not proof of process death. Its native lease implementation uses database-clock expiry, exact owner/attempt/controller identity, coordinator row locks, bounded renewal and recovery-state checks. Its explicit claim-token design note describes a follow-up token/epoch protocol and documents remaining race classes in the earlier design. Treat this as a design lesson, not as a claim that Paperclip already provides a simple, fully fenced protocol we can adopt unchanged.

Company OS must keep retry intent, task admission, execution ownership, workspace ownership and external publication as distinct state machines. A lease alone cannot stop a stale process from calling an external API; workers must not hold broad credentials, and consequential effects must pass through a broker that checks the current generation or an equivalent tightly constrained capability.

See [task lease and recovery source audit](../../research/task-lease-and-recovery-source-audit-2026-12-03.md) for observed source details and required race tests.

## Consequences

Positive:
- Prevents stale workers from mutating task state after a new generation is issued.
- Provides durable recovery semantics and traceable ownership.
- Makes concurrency behavior testable.

Costs:
- Requires transactional database operations and careful idempotency for external systems.
- Fencing must be enforced at every side-effect boundary; checking only task status is insufficient.
- Long-running tasks need renewal and cancellation propagation.

## Alternatives considered

- **In-memory mutex:** rejected for durable multi-process work.
- **Queue visibility timeout only:** insufficient as source of truth; delivery systems may redeliver and stale workers may resume.
- **Lease expiry without generation:** rejected because stale workers can continue after expiry/reassignment.
- **Adopt Paperclip lease code wholesale:** rejected until dependency, schema, licence compatibility and fit are reviewed; adopt concepts and tests first.

## Required tests

- Concurrent claim: exactly one winner.
- Stale owner after generation increment: renewal and all state writes denied.
- Lease expiry + host sleep + reclaim race: no dual valid generation.
- Cancel vs renew race: serialized outcome.
- Worker crash at every Git side-effect boundary: restart reconciles without duplicate PR/commit.
- Duplicate webhook and retry: idempotent state.
- Database clock is authoritative; worker clock skew does not grant ownership.
- Audit row exists for every claim, renewal, reclaim, release, cancellation and terminal transition.

## Open questions

- PostgreSQL confirmed or another transactional database?
- Single scheduler or multiple independent worker hosts?
- Lease TTL/renewal interval based on expected task duration and failure detection?
- Should claim token be delivered only through runtime provisioning or an authenticated short-lived worker session?
- Which external side effects need broker-mediated serialization?

## References

- [Paperclip native execution lease source](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease.ts)
- [Paperclip lease reacquisition tests](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease-reacquire.test.ts)
- [Execution boundary deep dive](../../research/execution-boundary-deep-dive-2-2026-12-03.md)
