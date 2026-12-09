# Execution attempt domain core v0.1 — implementation record

- Date: 2026-12-03
- Status: Source and tests committed; CI verified successfully
- Branch: `dev`
- Scope: pure execution-attempt lifecycle and lease-state rules
- Source: `src/domain/execution-attempt.ts`
- Tests: `test/execution-attempt.test.mjs`
- Related: `docs/architecture/state-machines-v1.md`, `docs/architecture/execution-runtime-contract-v1.md`, `docs/architecture/identity-and-authorization-implementation-contract-v1.md`, `docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md`

## 1. What exists

The execution-attempt domain core implements:
- Created
- Claimed
- Running
- Submitted
- Succeeded
- Failed
- Expired
- Fenced
- Cancelled

Commands:
- claim
- start
- renew
- submit
- verify
- fail
- expire
- fence
- cancel

Invariants enforced by the pure transition function:
- Attempt creation requires organization/task/execution IDs, a positive attempt number and a valid timestamp.
- Claim requires a worker identity, runtime identity, attempt-specific workspace, token digest, future lease and positive increasing generation.
- Start requires the bound worker and current generation while the lease remains valid.
- Renew requires the bound worker/current generation and an unexpired lease; a renewal must strictly extend the existing expiry.
- An expired lease cannot be revived.
- Submit requires the bound worker/current generation, a valid lease and unique non-empty artifact IDs.
- Verify requires a submitted attempt, matching generation, a verifier distinct from the producer and unique evidence references.
- Failure and cancellation require reasons.
- Expire is only allowed at or after lease expiry.
- Expiry event text explicitly states that lease expiry does not prove the process stopped.
- Fencing requires a strictly newer generation.
- Terminal states reject further transitions.
- Unknown commands and malformed context fail closed.
- Each accepted transition increments version once and emits an attributable event value.

## 2. What this code does not prove

This is not a distributed claim/lease implementation.

It does not:
- authenticate worker identity or verify the raw claim token against the stored digest;
- transactionally allocate a globally monotonic generation across all attempts in a TaskExecutionRun;
- ensure only one current attempt exists for an execution;
- compare-and-swap the current generation in PostgreSQL;
- prove the old worker process has stopped after expiry or fencing;
- isolate or clean workspaces;
- enforce container/network/filesystem security;
- persist state, audit, outbox or external action receipts;
- broker GitHub credentials or external actions;
- verify artifact contents, hashes, test receipts or reviewer authority.

The scheduler, database and broker must enforce these controls. The pure function only validates the lifecycle command against the in-memory aggregate snapshot supplied to it.

## 3. Important distinction: lease expiry vs process termination

An attempt may enter Expired when its lease deadline passes. This means the attempt no longer has valid lease authority. It does not prove the worker process is dead, that its container stopped, or that its workspace is safe to reuse.

Before a successor generation can write to a workspace, the runtime must establish process containment or allocate a new isolated workspace. The broker must reject every stale-generation side effect even if the old process remains alive.

Fencing is a canonical state transition; it is not a host-level kill operation.

## 4. Verification evidence

GitHub Actions run #25 completed successfully for source/test commit `2e042f9d0f139e7031581befd467ed09a187ac35`:
- Node.js 26.14.0 setup passed.
- TypeScript 7.0.2 strict type-check passed.
- All 71 combined task, approval and execution-attempt tests passed; 0 failed.
- Execution-attempt module contributes 22 test cases.

Workflow:
https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47082644142

## 5. Open design decisions

1. Whether one TaskExecutionRun can have more than one active attempt under any exceptional policy.
2. Whether a submitted attempt may be fenced while its independent verification is running.
3. Which runtime evidence must be mandatory before Succeeded for each task type.
4. How worker identity and claim-token proof are transported from the runtime to the broker.
5. Whether worker renewal is direct to a lease service or mediated by the scheduler.
6. How runtime process termination, workspace quarantine and cleanup are represented as separate lifecycles.
7. Exact lease duration, heartbeat interval, retry budget and maximum attempts.
8. Whether a failure in Submitted state is recorded as verification failure or execution failure in a separate review record.

Do not infer production values for lease duration, retry budget or concurrency from this prototype.

## 6. Next gate

Implement the TaskExecutionRun aggregate that owns current-generation and active-attempt invariants, then prove its claim/reclaim/renew/cancel races in real PostgreSQL integration tests. Only after that should the worker broker and isolated runtime adapter be connected.
