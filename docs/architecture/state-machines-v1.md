# Core state machines v1 — proposed contracts

- Date: 2026-12-03
- Status: Proposed behavioral contract; not implemented
- Related: domain-model-v1.md, ADR 0003, ADR 0006

## 1. Why separate state machines

A single status column cannot accurately represent business intent, orchestration, worker ownership, approval or external publication. These lifecycles have different owners and failure modes.

This document defines the minimum separate machines for the first coding workflow:
1. Task — durable business work.
2. WorkflowRun — manager/specialist orchestration.
3. TaskExecutionRun — one execution lifecycle for a task.
4. ExecutionAttempt — one claimed worker generation.
5. ApprovalRequest — a decision over an exact action payload.
6. ExternalAction — an operation against GitHub or another provider.

## 2. Task state machine

### States

| State | Meaning |
|---|---|
| Draft | Work is being clarified; not eligible for execution |
| Ready | Acceptance criteria, scope and required permissions are sufficient to schedule |
| Assigned | An accountable agent/person has been assigned |
| InProgress | At least one active workflow/run is working on the task |
| Blocked | A declared dependency or external condition prevents progress |
| Review | Implementation/evidence is submitted for independent review |
| Completed | Acceptance policy is satisfied and verified |
| Failed | Retry policy is exhausted or an authorized human closes as failed |
| Cancelled | Work is intentionally stopped by an authorized actor |

### Allowed transitions

| From | To | Guard |
|---|---|---|
| Draft | Ready | Required description, owner, scope and acceptance criteria exist |
| Ready | Assigned | Eligible assignee and policy scope exist |
| Assigned | InProgress | Workflow/task execution has been admitted |
| InProgress | Blocked | Blocking reason/dependency recorded |
| Blocked | InProgress | Blocking condition resolved and task re-admitted |
| InProgress | Review | Required work evidence submitted |
| Review | InProgress | Reviewer requests changes with actionable findings |
| Review | Completed | Acceptance checks and required review pass |
| Any nonterminal | Cancelled | Authorized cancellation; active attempt is fenced |
| InProgress | Failed | Retry policy exhausted or authorized human decision |
| Failed | Ready | Explicit reopen by authorized actor with reason |

Terminal states: Completed, Cancelled. Failed is operationally terminal but may be explicitly reopened. No implicit transition from Completed back to InProgress; reopen creates an auditable new work cycle or successor task.

### Invariants

- Every transition records actor, previous state, new state, reason, timestamp and correlation ID.
- A task cannot be Ready without acceptance criteria and a declared scope.
- A task cannot be Completed based only on model output.
- Completion requires task-type-specific evidence and review policy.
- A task with unresolved blocking dependencies cannot enter Review/Completed unless an authorized waiver is recorded.
- Cancellation invalidates active execution generations before new side effects are allowed.
- Assignment history is append-only; changing assignee does not erase prior accountability.
- A retry does not create a duplicate task.

## 3. WorkflowRun state machine

States: Planned, Admitted, Running, Waiting, Completed, Failed, Cancelled.

| From | To | Guard |
|---|---|---|
| Planned | Admitted | Workflow definition/version and task scope validated |
| Admitted | Running | First step dispatched |
| Running | Waiting | Human approval, dependency or external response required |
| Waiting | Running | Required response received and revalidated |
| Running | Completed | All required steps terminal-success |
| Running | Failed | Unrecoverable orchestration error or retry policy exhausted |
| Any nonterminal | Cancelled | Authorized cancellation and active attempts fenced |

A WorkflowRun records the workflow definition version, input snapshot/reference, step graph, parent run, task, organization, initiating actor and policy version. A new workflow definition version must not silently mutate a running workflow's semantics.

## 4. TaskExecutionRun state machine

States: Created, Queued, Running, AwaitingReview, Succeeded, Failed, Cancelled.

- Created → Queued: execution request validated and budget/scope reserved.
- Queued → Running: an attempt is successfully claimed.
- Running → AwaitingReview: output and evidence bundle submitted.
- AwaitingReview → Succeeded: independent review/acceptance passed.
- AwaitingReview → Queued: changes requested and retry/new attempt authorized.
- Running → Queued: retryable failure and retry budget remains.
- Running → Failed: non-retryable failure or retry budget exhausted.
- Any nonterminal → Cancelled: authorized cancellation; active generation fenced.

A TaskExecutionRun may contain multiple ExecutionAttempts. A new review cycle after a completed execution should be represented as a new run or explicit rework cycle, not by mutating immutable attempt history.

## 5. ExecutionAttempt ownership and lease protocol

### States

Created, Claimed, Running, Submitted, Succeeded, Failed, Expired, Fenced, Cancelled.

### Required fields

- attempt_id, task_execution_id, task_id, organization_id;
- worker_id, runtime_instance_id and runtime image/version;
- monotonically increasing generation;
- hash of opaque claim token;
- lease_expires_at based on database clock;
- attempt number and max attempts;
- started_at, heartbeat_at, ended_at;
- workspace reference and cleanup state.

### Ownership invariants

1. Claim is a transaction that locks the task-execution ownership row and increments generation.
2. Raw claim token is returned once to the trusted broker; persist only its hash.
3. Renew requires exact attempt, worker, token hash and current generation.
4. Database time controls expiry.
5. A stale generation cannot renew, submit, complete, fail, cancel or publish task state.
6. Expiry makes an attempt eligible for recovery; it does not prove the process is dead.
7. Before a new writer uses the workspace, old writer containment/termination or workspace isolation must be established.
8. All consequential external effects are mediated by a broker that validates current generation and action policy.
9. An attempt's final evidence and output are immutable after submission; corrections create new records/attempts.
10. Cleanup is its own lifecycle and must be retried safely.

### Race conditions to test

- Simultaneous claims: exactly one generation wins.
- Renew racing expiry: stale lease cannot be revived after a new generation wins.
- Old worker wakes after fencing: all control-plane mutations and broker effects are rejected.
- Cancel races renew/complete: one serialized transition wins.
- Worker crashes before/after Git push or PR creation: reconciliation avoids duplicate or falsely reported effects.
- Duplicate queue message/webhook: no duplicate attempt claim.
- Workspace cleanup races retry: no concurrent writers to one mutable workspace.

## 6. ApprovalRequest state machine

States: Draft, Requested, Approved, Rejected, ChangesRequested, Expired, Revoked, Consumed.

| From | To | Guard |
|---|---|---|
| Draft | Requested | Exact payload, target, risk and expiry recorded |
| Requested | Approved | Authorized human approves matching payload hash |
| Requested | Rejected | Authorized human rejects |
| Requested | ChangesRequested | Authorized human requests changes |
| Requested | Expired | Expiry reached before decision |
| Approved | Consumed | Broker performs the exact approved action once |
| Approved | Revoked | Authorized policy/approver revokes before consumption |

An approval is single-use by default. If a provider action is ambiguous after timeout, reconcile the external state before retry; do not simply consume a second approval or create a duplicate action.

### Approval invariants

- Approval is bound to canonical payload hash, action type, target and scope.
- Any material payload change requires a new request.
- Approver identity and authority are verified server-side.
- Requester cannot approve their own request where separation of duties is required by policy.
- Approval expiry and policy version are checked at action time.
- Approval never grants broader permissions than the action payload specifies.
- Consumed/revoked/expired approvals cannot be reused.

## 7. ExternalAction state machine

States: Proposed, Authorized, Dispatched, Confirmed, ReconciliationRequired, Rejected, Cancelled.

- Proposed → Authorized: policy and required approval pass.
- Authorized → Dispatched: broker validates current generation and records idempotency key before provider call.
- Dispatched → Confirmed: provider response or subsequent read proves action occurred.
- Dispatched → ReconciliationRequired: timeout/connection loss leaves outcome uncertain.
- ReconciliationRequired → Confirmed: provider read proves action occurred.
- ReconciliationRequired → Authorized: provider read proves action did not occur and policy/approval remain valid.
- Proposed/Authorized → Rejected: policy/approval denies action.
- Proposed/Authorized → Cancelled: task canceled or generation fenced before dispatch.

Never equate a successful HTTP request with durable provider state if the provider response is ambiguous. Store provider request IDs, object IDs, idempotency keys and reconciliation evidence without storing secret tokens.

## 8. Event and persistence rules

- State transition and its audit record commit atomically.
- Cross-context events are written to an outbox in the same transaction.
- Outbox publisher is at-least-once; consumers deduplicate by event ID.
- External provider actions use idempotency keys where supported and a durable action receipt regardless.
- Timestamps from worker hosts are observational only; ownership expiry uses database time.
- State transition commands include expected current state and expected generation where applicable.
- Invalid transitions fail closed and produce an auditable denial event.

## 9. Minimum contract tests before implementation is considered complete

### Task
- Cannot mark Completed without required evidence/review.
- Invalid transition and missing acceptance criteria are rejected.
- Cancellation fences active attempts.
- Reopen/retry preserves history and creates a new execution cycle.

### Execution
- Two workers cannot own one generation.
- Stale worker cannot renew or mutate task/run state.
- Stale worker cannot push/PR through the broker.
- Lease expiry and worker death are modeled separately.
- Retry cannot start in a workspace still writable by old attempt.

### Approval
- Payload hash mismatch invalidates approval.
- Wrong target/repository/branch/head commit cannot consume approval.
- Unauthorized approver and expired request are rejected.
- Duplicate consume does not perform action twice.

### External action
- Timeout after provider success is reconciled rather than blindly retried.
- Duplicate event delivery does not duplicate side effects.
- Revoked grant or fenced generation blocks dispatch.

## 10. Implementation gate

Do not generate migrations or controllers directly from this draft. First:
1. Review the lifecycle vocabulary and terminal-state semantics.
2. Convert each allowed transition into executable unit/property tests.
3. Model the claim/renew/recovery races with concurrent integration tests.
4. Verify exact GitHub API behavior for branch and draft-PR idempotency/reconciliation.
5. Threat-model the broker and approval payload canonicalization.
6. Implement one narrow task type before generalizing the state machine.
