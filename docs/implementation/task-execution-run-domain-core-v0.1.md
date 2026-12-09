# TaskExecutionRun domain core v0.1 — implementation record

- Date: 2026-12-03
- Status: Source and tests committed; CI verified successfully
- Branch: `dev`
- Scope: pure execution-run lifecycle, attempt sequencing and retry-budget rules
- Source: `src/domain/task-execution-run.ts`
- Tests: `test/task-execution-run.test.mjs`
- Related: `docs/architecture/state-machines-v1.md`, `docs/architecture/reliable-event-delivery-and-idempotency-contract-v1.md`, `docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md`

## 1. What exists

The TaskExecutionRun domain core implements:
- Created
- Queued
- Running
- AwaitingReview
- Succeeded
- Failed
- Cancelled

Commands:
- queue
- claim_attempt
- submit
- review
- fail
- cancel

Invariants enforced by the pure transition function:
- Execution run creation requires organization/task identity, a positive max-attempt budget and a valid timestamp.
- A run must be queued before an attempt is claimed.
- Claim requires a unique attempt ID, a worker principal and a strictly increasing generation.
- Each accepted claim increments attemptsUsed exactly once.
- Attempt IDs cannot be reused within the same run.
- Attempt count cannot exceed the configured maxAttempts.
- Submission must match the current attempt ID/generation and current worker.
- Submitted artifacts must be unique non-empty IDs.
- Review must target the current attempt/generation and be performed by a principal different from the worker.
- Passing review requires unique verification evidence and moves the run to Succeeded.
- Changes requested requires findings and returns the run to Queued, retaining attempt history and generation monotonicity.
- Retryable failure returns to Queued only when budget remains; otherwise the run becomes Failed.
- Cancellation of a run with an active attempt requires matching attempt ID/generation fence information.
- Cancellation without an active attempt rejects spurious fence references.
- Unknown commands and malformed context fail closed.
- Each accepted transition increments version once and emits an attributable event value.

## 2. Cross-aggregate transaction requirement

TaskExecutionRun and ExecutionAttempt are separate aggregates. The pure functions do not update each other.

The application layer must coordinate related changes transactionally:
- claim: create/claim an ExecutionAttempt and set the run's current attempt/generation;
- submit: mark the attempt Submitted and the run AwaitingReview;
- passing review: mark the attempt Succeeded and the run Succeeded;
- changes requested: record the attempt's review/rework outcome and return the run to Queued;
- failure: mark the attempt Failed and either requeue or fail the run;
- cancellation: fence the active attempt and cancel the run.

The database implementation must define a single lock/serialization order and enforce tenant-safe foreign keys. Do not implement these as independent HTTP writes that can partially succeed.

## 3. What this code does not prove

It does not:
- create or fence an ExecutionAttempt in PostgreSQL;
- enforce globally unique generation allocation across concurrent workers;
- guarantee one active attempt under database concurrency;
- verify the actual attempt row is Fenced before accepting cancellation;
- authenticate/authorize the worker, scheduler, reviewer or cancellation actor;
- prove retryable is a valid policy decision;
- verify submitted artifact content or independent review evidence;
- persist state, audit and outbox records atomically;
- handle event duplication, provider reconciliation or runtime process cleanup.

The `retryable` flag and fence identifiers are trusted application facts only after the policy/scheduler has independently verified them. They are not safe to accept directly from worker or model input.

## 4. Verification evidence

GitHub Actions run #30 completed successfully for source/test commit `66c25bc703348e62a2c34e0554a3600084eeaa6c`:
- Node.js 26.14.0 setup passed.
- TypeScript 7.0.2 strict type-check passed.
- All 93 combined task, approval, execution-attempt and execution-run tests passed; 0 failed.
- TaskExecutionRun module contributes 22 test cases.

Workflow:
https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47082897453

## 5. Remaining decisions

1. Exact retry classification policy and who can override it.
2. Whether a review changes-requested attempt is marked Failed, remains Submitted with a review outcome, or gets a dedicated terminal review state.
3. Whether rework always stays within one TaskExecutionRun or creates a new run.
4. Whether a human task can bypass an execution attempt and what evidence then applies.
5. Whether cancellation and attempt fencing can be one PostgreSQL transaction with the chosen aggregate ownership boundaries.
6. Exact concurrency limits at task, project, organization and worker level.
7. How to recover a run if an attempt is fenced but the run transaction rolls back, or vice versa.

## 6. Next gate

The pure state-machine layer now covers Task, ApprovalRequest, ExecutionAttempt and TaskExecutionRun. Next, implement the PostgreSQL proof for principal identity, tenant-safe references, atomic attempt claim/reclaim, generation fencing and transactional audit/outbox. The database must prove the race conditions that pure functions cannot.
