# Agent orchestration and durable workflow engines — research comparison

- Date: 2026-12-03
- Status: Research; no orchestration engine selected
- Scope: TypeScript/Node.js AI Company OS, long-running multi-agent work, human approvals and external side effects

## Executive summary

LangGraph.js and Temporal solve overlapping but different layers of the problem.

- LangGraph.js is an agent-graph framework: it models nodes, state, branching, tool/agent coordination, checkpoints and human interrupts.
- Temporal is a durable workflow platform: it persists workflow event history, schedules work, retries activities and resumes workflows after worker/process failures.
- Neither should become the source of truth for Company OS authorization, task identity, approval payloads, repository grants or evidence.

The product's own task, execution, approval and audit records must remain canonical. An orchestration engine may coordinate steps, but it cannot replace the domain model or external-action broker.

**Provisional direction:** keep Company OS domain state authoritative and define an engine adapter boundary. Benchmark a PostgreSQL-backed state-machine/outbox implementation against LangGraph.js and Temporal using the same vertical-slice failure tests before choosing. Do not deploy both engines in the first release.

## 1. LangGraph.js

### Verified project facts

- Repository: https://github.com/langchain-ai/langgraphjs
- GitHub currently identifies the repository as MIT licensed.
- Its README describes it as a low-level orchestration framework for stateful language agents, with durable execution, human-in-the-loop and memory capabilities.
- It is TypeScript/JavaScript-oriented and can be used standalone.

Sources:
- [LangGraph.js repository](https://github.com/langchain-ai/langgraphjs)
- [LangGraph interrupts documentation](https://docs.langchain.com/oss/javascript/langgraph/interrupts)

### Relevant behavior

- A graph can pause using `interrupt()`, persist state with a checkpointer and wait for external input.
- Resuming requires the same `thread_id`; the checkpointer loads the saved graph state.
- Production use requires a durable checkpointer, not the in-memory development saver.
- A node restarts from its beginning when resumed after an interrupt. Code before the interrupt runs again.
- The documentation explicitly warns that side effects before an interrupt should be idempotent; side effects after an interrupt may also be repeated if a node fails after committing an effect but before completion.
- After a long pause, external state and permission must be re-read before the mutation.

### Fit for Company OS

Strong candidate for:
- CTO/manager planning graph;
- researcher → architect → implementer → reviewer agent subgraphs;
- conditional routing and iterative tool-use loops;
- human review of agent-generated plans or drafts;
- resumable agent reasoning state.

Not sufficient by itself for:
- canonical company task and approval records;
- task/attempt fencing against stale workers;
- repository permission and credential brokerage;
- guaranteed exactly-once GitHub effects;
- cross-system idempotency/reconciliation;
- complete company-wide audit and evidence lifecycle.

The graph's interrupt/resume input must be treated as an event from the application, not as proof that a valid human approval exists. The control plane must validate the authenticated approver and immutable payload separately.

## 2. Temporal TypeScript SDK and service

### Verified project facts

- SDK repository: https://github.com/temporalio/sdk-typescript
- Temporal Server repository: https://github.com/temporalio/temporal
- GitHub currently identifies both repositories as MIT licensed.
- Temporal describes its system as durable execution for asynchronous, long-running business logic.
- The TypeScript SDK is the TypeScript/JavaScript workflow authoring SDK.

Sources:
- [Temporal TypeScript SDK](https://github.com/temporalio/sdk-typescript)
- [Temporal Server](https://github.com/temporalio/temporal)
- [Durable Execution](https://docs.temporal.io/durable-execution)
- [Small self-hosted service guide](https://docs.temporal.io/self-hosted-guide/small-deployment)

### Relevant behavior

- Temporal records workflow steps and their results in event history.
- If a worker stops, another worker can replay history and continue from recorded progress.
- Activities have retry policies and can move to another worker after failure/timeout.
- A self-hosted small deployment uses a Temporal Server process, PostgreSQL and the Temporal Web UI.
- That small deployment has no server high availability: workflows pause while the server is unavailable and resume when it returns.
- Production operation includes database persistence, schema upgrades, retention, visibility, monitoring, TLS/mTLS and backup planning. Larger deployments split/scaled server roles.

### Fit for Company OS

Strong candidate for:
- multi-day or long-running business workflows;
- durable timers, waits, signals and retries;
- work that must resume after worker or host failures;
- coordinating many independent worker processes;
- durable external workflow orchestration when operational complexity is justified.

Not sufficient by itself for:
- Company OS's domain model and CEO dashboard;
- resource-level authorization and knowledge ACLs;
- human approval policy or immutable approval payloads;
- fencing of external actions unless every activity/action broker checks current Company OS authority;
- isolated execution of untrusted code.

Temporal activity retries are not permission to retry non-idempotent external actions blindly. Activities that perform GitHub or other provider mutations must use idempotency keys and reconciliation, and the broker must re-check current generation and approval before each effect.

## 3. Company OS-owned database state machines + outbox

### What this means

Company OS stores Task, WorkflowRun, TaskExecution, ExecutionAttempt, ApprovalRequest, ExternalAction and Audit records in its canonical database. A transaction records state changes and an outbox event. A dispatcher claims outbox work and invokes the selected orchestration adapter or worker. Consumers deduplicate by event ID and enforce current task generation.

### Strengths

- Direct alignment with the existing domain model and proposed state machines.
- No second orchestration service required for the initial vertical slice.
- Approval, task lifecycle, execution ownership and audit share a clear source of truth.
- Easier to make permission checks and state transitions explicit at the product boundary.

### Risks

- Company OS must correctly implement scheduling, retries, backoff, timers, worker recovery, observability, stuck-run repair and operational tooling.
- A simple queue/outbox must not be mistaken for a complete durable workflow engine.
- If workflow complexity and worker count grow, custom orchestration may become a maintenance burden.

The transactional outbox solves atomic publication of a domain event with a database change; it does not by itself solve long-running workflow replay, distributed scheduling or idempotent provider side effects.

## 4. Comparison

| Requirement | Company OS DB state machine + outbox | LangGraph.js | Temporal |
|---|---|---|---|
| Agent graph / LLM branching | Build/adapt separately | Strong native fit | Workflow code can call agents; graph semantics are custom |
| Business task source of truth | Strong; owned by product | Must remain external | Must remain external |
| Durable step history/replay | Must implement | Checkpointed graph state | Core platform capability |
| Human pause/resume | Product approval record + event | Native interrupt/checkpointer | Signals/updates and workflow state |
| Worker crash recovery | Must implement | Checkpoint/resume; adapter/runtime recovery still needed | Core platform capability |
| Timers and retries | Must implement | Graph-level logic/checkpointer; external scheduling needed | Core platform capability |
| Fencing against stale external effects | Own broker required | Own broker required | Own broker required |
| Operational footprint | Lowest initial infra, more code ownership | Library + checkpointer and supporting infra | Separate service + persistence + operational lifecycle |
| TypeScript fit | Native | Native | Native SDK |
| Product authorization and approvals | Own | Own | Own |
| Best role | Canonical domain state and initial workflow | Agent reasoning/delegation graph | Durable business workflow engine at larger scale |

## 5. Proposed first vertical slice

Use one bounded workflow with no hidden side effects:

1. Create task and acceptance criteria in Company OS.
2. Commit WorkflowRun and outbox event in the same DB transaction.
3. Dispatcher claims event idempotently and starts an orchestration adapter.
4. Agent manager creates a bounded plan and specialist subtasks.
5. Each execution attempt is admitted through the Company OS state machine and fencing protocol.
6. Coding agent executes in the isolated runtime contract.
7. Evidence and independent review are recorded in Company OS.
8. Draft PR is created through the GitHub broker with idempotency/reconciliation.
9. ApprovalRequest binds to exact PR, base SHA and head SHA.
10. Human approval is recorded by the governance service; the graph engine only receives a resume signal after validation.
11. Broker re-checks current grant, attempt generation and approval before merge.

The engine must not be allowed to create or approve the governance record by returning `approved: true`.

## 6. Benchmark and decision criteria

Implement the same proof-of-concept workflow using:
- a small Company OS DB state machine/outbox;
- LangGraph.js with a durable checkpointer;
- Temporal TypeScript SDK and a local/self-hosted Temporal service.

Measure:
- process restart and worker crash recovery;
- duplicate delivery and duplicate side-effect resistance;
- approval pause for several hours/days and safe resume;
- permission revocation while paused;
- stale worker/fencing rejection;
- workflow version change and replay compatibility;
- operator ability to inspect, retry, cancel and repair stuck runs;
- operational components, deployment, backup and upgrade burden;
- end-to-end latency and database load.

Do not compare only happy-path execution speed. Correctness and recovery are the primary criteria.

## 7. Recommendation and unresolved choices

No engine is selected in this research note.

The safest architecture boundary is clear even before the engine choice:
- Company OS owns business state, authorization, approvals, evidence and external-action receipts.
- Agent graph runtime owns only agent reasoning/coordination state.
- Durable workflow engine, if adopted, owns scheduling and replay of workflow steps.
- Execution runtime owns isolated code/tool execution.
- Broker owns credentials and consequential external effects.

Choose the smallest engine that passes the failure matrix without requiring the team to build a second workflow platform. If the initial vertical slice is short and low-volume, the DB state machine/outbox may be sufficient. If multi-day waits, retries and independent worker hosts are core from day one, Temporal deserves a focused prototype. LangGraph.js is the strongest agent-graph candidate but must not be mistaken for the whole business workflow system.

## References

- [LangGraph.js repository and MIT license](https://github.com/langchain-ai/langgraphjs)
- [LangGraph interrupts and resume](https://docs.langchain.com/oss/javascript/langgraph/interrupts)
- [Temporal TypeScript SDK and MIT license](https://github.com/temporalio/sdk-typescript)
- [Temporal Server and MIT license](https://github.com/temporalio/temporal)
- [Temporal durable execution](https://docs.temporal.io/durable-execution)
- [Temporal small self-hosted deployment](https://docs.temporal.io/self-hosted-guide/small-deployment)
- [Temporal persistence](https://docs.temporal.io/temporal-service/persistence)
