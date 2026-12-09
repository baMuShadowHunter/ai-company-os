# Domain state-transition and concurrency test contract v1

- Date: 2026-12-03
- Status: Proposed executable-contract plan; no runtime implementation yet
- Scope: deterministic transition rules and concurrency/failure tests for the first coding-task vertical slice
- Related: state-machines-v1.md, identity-and-authorization-implementation-contract-v1.md, reliable-event-delivery-and-idempotency-contract-v1.md, database-schema-blueprint-v0.1.md, ADR 0003, ADR 0007, ADR 0008

## 1. Objective

Convert the existing state-machine proposal into testable behavior before selecting a framework, ORM or workflow engine.

The first implementation must prove:
- invalid transitions are rejected deterministically;
- authorization and evidence guards are evaluated before state mutation;
- concurrent commands cannot create conflicting ownership;
- stale workers cannot mutate canonical state or cause external side effects;
- duplicate events and retries do not duplicate work or provider actions;
- a crash between database commit and event delivery is recoverable;
- audit and outbox records remain consistent with the committed transition.

This contract does not claim the state machines are already implemented. It does not select a state-machine library or workflow engine.

## 2. Ownership boundaries

| Aggregate / record | Canonical owner | What it controls |
|---|---|---|
| Task | Work Management | Business intent, acceptance criteria, assignment and task lifecycle |
| WorkflowRun | Agent Orchestration | One versioned manager/specialist orchestration instance |
| TaskExecutionRun | Execution & Tooling | One task execution lifecycle and its retries/review cycle |
| ExecutionAttempt | Execution & Tooling | One worker claim, generation, lease and attempt outcome |
| ApprovalRequest | Governance & Audit | One immutable approval request and decision lifecycle |
| ExternalAction | Integrations / broker | One provider-side operation and reconciliation lifecycle |
| EvidenceArtifact | Reporting & Evidence | Immutable artifact provenance and verification status |

No module directly mutates another module's aggregate tables. A module invokes the owning application interface or consumes a versioned event. A shared PostgreSQL database does not remove this ownership rule.

## 3. Transition command contract

Every transition is requested as a command, not as a direct status-column update.

Conceptual command envelope:
- command_id (unique);
- organization_id (resolved from trusted context);
- aggregate_id;
- expected_version;
- requested_transition;
- authenticated actor reference;
- request/correlation ID;
- reason and validated command payload;
- attempt_id/generation where execution ownership applies.

The server constructs actor and organization context from authenticated records. It ignores caller-supplied actor kind, role, approval state, worker identity and tenant assertions.

Transition handler sequence:
1. Validate payload schema and command idempotency.
2. Authenticate actor/channel and resolve principal.
3. Load aggregate under tenant scope and verify expected version.
4. Check current state and allowed transition.
5. Evaluate authorization, resource scope, delegation and separation of duties.
6. Evaluate transition-specific guards and evidence.
7. Apply state change and increment aggregate version.
8. Append audit event and domain event.
9. Insert outbox record in the same database transaction.
10. Commit and return canonical aggregate version/state.

A rejected command must not partially mutate aggregate, audit or outbox state. Denied security attempts may create a separate security audit record under a carefully designed transaction path; do not leak protected resource details to the caller.

## 4. Canonical transition tables and unresolved semantics

Use the state names in state-machines-v1.md as the current vocabulary. Before implementation, resolve the following ambiguities in tests and domain review:

### Task
- Is `Assigned` a required state when a task is assigned to a human, an AI manager, or a team?
- Does `Ready → Assigned` require a single accountable assignee or permit multiple collaborators?
- Is `InProgress` derived from an admitted execution, or can a human perform work without a workflow run?
- Can `Blocked → InProgress` occur automatically when a dependency event arrives, or must the scheduler re-admit it?
- Does `Failed → Ready` reopen the same task with a new execution cycle, or create a successor task? Preserve the original failure history either way.
- What exact task-type policy makes acceptance criteria sufficient for `Completed`?

### WorkflowRun
- Are nested workflows first-class child WorkflowRuns or steps in one run?
- Does `Waiting` encode all approval/dependency waits, or are typed wait reasons required?
- Can a workflow be resumed after a definition version is deprecated? A running run must retain its pinned definition version.

### TaskExecutionRun
- Does `Succeeded` mean technical execution succeeded, or business acceptance succeeded? The current proposal uses `AwaitingReview → Succeeded`; preserve that meaning and do not equate it with worker completion.
- Is rework represented by a new TaskExecutionRun or a new review cycle under the existing run? Choose one rule and test it.
- Is the retry budget owned by task policy, execution policy or both? It must have one authoritative enforcement point.

### ExecutionAttempt
- Distinguish `Expired` (lease elapsed) from `Fenced` (newer generation invalidates this attempt), `Cancelled` (authorized stop) and `Failed` (known execution failure).
- Define how a worker process is contained before a shared workspace is reused. Fencing broker access alone does not stop an old process from writing to a shared filesystem.
- Define whether stale attempts may upload quarantined diagnostics and how those artifacts are prevented from being mistaken for accepted evidence.

### ApprovalRequest
- Define whether `ChangesRequested` is terminal for a request or can return to `Requested`. Prefer creating a new immutable request for changed payloads.
- Define when an approval becomes `Consumed`: before provider call, after provider confirmation, or through a separate consumption/receipt state. A crash after provider success must reconcile without duplicate action.
- Decide whether approval is always single-use; this is the default candidate.

### ExternalAction
- Clarify whether `Authorized` is durable and whether policy/approval is re-evaluated at dispatch.
- A timeout after dispatch is `ReconciliationRequired`, never an assumed failure.
- Retrying after reconciliation must reuse the idempotency identity for the same logical action, or create a new action only when the first is proven not to have happened and a new authorization is recorded.

Do not silently resolve these product semantics in code. Add explicit ADR or decision records for material choices.

## 5. Pure domain transition functions

Implement transition logic as deterministic functions with no database, network, clock, framework or model dependency.

Conceptual shape:
```ts
type TransitionResult<S, E> =
  | { ok: true; state: S; emittedEvents: DomainEvent[] }
  | { ok: false; error: E };

type TransitionContext = {
  now: string; // supplied by trusted application clock
  actor: AuthenticatedActor;
  expectedVersion: number;
  policyFacts: VerifiedPolicyFacts;
  evidence: VerifiedEvidenceFacts;
};

function transitionTask(
  current: Task,
  command: TaskCommand,
  context: TransitionContext,
): TransitionResult<Task, TaskTransitionError>;
```

This is illustrative only. Exact TypeScript types and error vocabulary are part of implementation. The function must not fetch policy facts itself; the application layer obtains trusted facts and passes a bounded, validated context. The domain function must still enforce domain invariants rather than trusting a caller-supplied `allowed: true` flag.

Do not accept arbitrary status strings from API or LLM output. Use closed unions/enums and validated command schemas at every untrusted boundary.

## 6. Versioning and optimistic concurrency

- Every mutable aggregate has an integer version.
- A transition command carries the version observed by the caller.
- Update succeeds only when the stored version matches the expected version.
- Concurrent commands against the same version: one commits; the other receives a version conflict and must reload/re-evaluate.
- A retry must not blindly replay a stale transition command.
- Version checks and state update occur in one transaction.
- Outbox event records carry aggregate type, ID and committed aggregate version.
- Consumers preserve per-aggregate ordering or detect and defer gaps.

Do not rely on an in-memory mutex for correctness across multiple application instances.

## 7. Execution claim, lease and fencing tests

The authoritative claim transaction must:
1. lock or atomically compare-and-swap the task-execution ownership record;
2. verify eligibility, cancellation state, budget and concurrency limits;
3. allocate a strictly increasing generation;
4. create a new attempt and bind exactly one worker identity;
5. persist only a hash of the opaque claim token;
6. set lease expiry using database time;
7. write audit and outbox records atomically.

Renewal must check attempt ID, worker ID, token hash, generation, attempt state and database-clock lease validity. A lease cannot be renewed after a newer generation has won.

Required concurrent integration tests:
- 20 simultaneous claim attempts for one execution: exactly one active generation/owner.
- Two renewals racing expiry and reclaim: no old generation becomes current again.
- Cancel racing completion: transaction ordering yields one valid terminal path.
- Two events with same sequence: one accepted, duplicate idempotently acknowledged.
- Event sequence N+1 before N: do not roll state backwards; defer or reject with a retryable ordering response.
- Old worker wakes after reclaim: state mutation and broker action denied.
- Reclaim while old workspace is still writable: new attempt is not allowed to share it until containment/isolation is verified.
- DB transaction rollback after claim: no worker receives a usable token and no outbox event is published.
- Process crash after commit before dispatch: outbox/dispatcher recovery eventually delivers the committed attempt exactly as an idempotent command.

Use real PostgreSQL concurrency tests for row locking, uniqueness, transaction isolation and database time. Pure unit tests cannot prove those properties.

## 8. Event delivery, inbox and external side effects

- Aggregate transition, audit record and outbox event commit atomically.
- Outbox publishing is at-least-once; consumers use a unique inbox key such as (consumer_name, event_id).
- Consumer handler effects and inbox completion should commit atomically where both are in the same database.
- Provider calls cannot be made inside a database transaction and assumed atomic with it.
- ExternalAction is persisted before dispatch with a stable idempotency key.
- After provider timeout, read/reconcile provider state before deciding whether to retry.
- A broker rechecks current principal, membership, grant, delegation, approval, generation and manifest at dispatch time.
- Provider receipts and reconciliation evidence are append-only or versioned; never overwrite the history of an uncertain attempt.

Failure-injection tests:
1. Crash before aggregate transaction commit: no state/audit/outbox change.
2. Crash after commit before publisher sees event: event is eventually published.
3. Crash after publish before marking outbox row delivered: duplicate publish is safe.
4. Consumer crash before inbox commit: event is retried.
5. Consumer crash after atomic inbox/effect commit: duplicate is acknowledged without repeating effect.
6. Provider succeeds but response is lost: reconciliation confirms success and no duplicate operation is sent.
7. Provider does not perform action: reconciliation proves absence before retry.
8. Approval or grant revoked between authorization and dispatch: broker denies.
9. Generation fenced between worker proposal and broker dispatch: broker denies.
10. Idempotency key reused with different payload hash: reject and audit.

## 9. Evidence-gated completion

Task completion must be a policy decision over verified evidence, not a worker-reported status.

Minimum evidence facts for the first coding workflow:
- source repository and installation/resource grant;
- base commit and resulting head commit;
- patch/diff artifact hash;
- test/check command identity and captured exit status;
- stdout/stderr/log artifact references with content hashes;
- independent review record and reviewer identity;
- acceptance-criterion-to-evidence mapping;
- draft PR provider receipt and current PR/head state;
- required approval decision for any high-impact action.

Evidence verification must check producer attempt/generation, artifact integrity, runtime image and command receipt. A model's textual assertion is stored as a claim, not accepted as verified evidence.

## 10. Property-based and model-based testing

In addition to example tests, generate command sequences and verify invariants:
- no transition from a terminal state except an explicitly authorized reopen path;
- aggregate version increases exactly once per committed transition;
- no unauthorized command changes state;
- no completion without required evidence;
- no two active attempts own the same execution generation;
- generation strictly increases on reclaim;
- stale generation never produces accepted state mutation or external action;
- consumed/expired/revoked approval never authorizes dispatch;
- duplicate command/event delivery does not duplicate side effects;
- event consumer state never moves aggregate projection backwards;
- cross-organization references never commit.

Maintain a small reference model independent of persistence. Run the same generated command sequences against the pure model and PostgreSQL-backed implementation, then compare outcomes and state.

## 11. Observability and evidence for test results

Every test run should capture:
- test suite and version;
- commit SHA;
- PostgreSQL version and relevant configuration;
- concurrency parameters;
- random seed for generated tests;
- pass/fail and assertion details;
- logs/traces for failed races;
- runtime image digest for execution-boundary tests.

A green unit test suite is not proof of network isolation, filesystem containment, broker credential scope or provider reconciliation. Mark each claim as unit-tested, database-integration-tested, runtime-tested or provider-sandbox-tested.

## 12. Exit gates before implementation is called complete

1. Domain owner signs off transition vocabulary and unresolved semantics.
2. Pure transition functions and table-driven tests cover every allowed and denied transition.
3. Property-based/model-based tests cover invariant preservation.
4. PostgreSQL integration tests prove optimistic concurrency, claim/fencing and tenant-safe references.
5. Outbox/inbox crash tests prove recoverability and duplicate safety.
6. Isolated worker tests prove stale-generation fencing and workspace containment.
7. Broker/provider sandbox tests prove idempotency and timeout reconciliation.
8. Evidence tests prove completion cannot be self-certified by a model.
9. Threat-model and authorization contract are updated from observed test results.
10. Only then choose the minimum implementation stack and create production-oriented migrations.

This document is a test and implementation contract, not a claim that these tests have run or that any runtime exists.
