# ADR 0007: Keep Company OS business workflow authority separate from agent graph execution

- Status: Proposed; orchestration engine not selected
- Date: 2026-12-03

## Context

Company OS needs multi-agent planning and execution, long-running tasks, retries, human approvals, external actions and crash recovery. LangGraph.js and Temporal are both viable open-source TypeScript ecosystem candidates, but they solve different layers. A custom PostgreSQL state machine/outbox is also a possible initial option.

The system must not let an orchestration engine become the authority for task ownership, approvals, repository access or company permissions. Those are Company OS domain responsibilities and must remain enforceable even if an engine is replaced or unavailable.

## Decision proposal

1. Company OS remains the canonical owner of Task, WorkflowRun, TaskExecution, ExecutionAttempt, ApprovalRequest, PolicyDecision, ExternalActionReceipt, EvidenceArtifact and Audit state.
2. Orchestration engines integrate through a replaceable adapter boundary. Engine-specific IDs and checkpoint state are references, not canonical business records.
3. Agent graph state (planning, LLM messages, tool-routing state) is separate from company workflow state and is subject to its own retention and access policy.
4. A graph interrupt or workflow signal is not an approval. The governance service validates the authenticated human, permission scope, payload hash, expiry and policy version before any resume signal is sent.
5. All external side effects pass through the Company OS broker, which re-checks resource grant, task state, execution generation, idempotency and approval immediately before action.
6. Do not deploy both LangGraph and Temporal as production workflow engines in the first release without evidence that two distinct layers are necessary.
7. Benchmark a PostgreSQL-backed state machine/outbox against LangGraph.js and Temporal before selecting the engine.

## Candidate responsibilities

| Component | Responsibility |
|---|---|
| Company OS domain/control plane | Canonical tasks, business states, identity, permissions, approvals, audit, evidence |
| LangGraph.js (candidate) | Agent planning/delegation graph, LLM/tool routing, graph checkpoint and human interrupt |
| Temporal (candidate) | Durable scheduling, timers, retries, signals and replay for long-running workflows |
| Execution runtime | Isolated process/container/workspace for untrusted code |
| Credential/action broker | Short-lived credentials and authorized provider side effects |

## Consequences

Positive:
- The product can change orchestration engines without changing its domain model.
- Approval and authorization cannot be bypassed by graph state or workflow history.
- Agent reasoning state is not confused with the durable company audit trail.
- The first vertical slice can start small and add durable orchestration only when measured needs justify it.

Costs:
- Company OS must maintain adapter contracts and event mapping.
- If no external durable workflow engine is adopted, Company OS must implement scheduling, retry, timeout and recovery behavior.
- If LangGraph is used, developers must design nodes to tolerate replay and duplicate side effects.
- If Temporal is used, the team must operate or pay for a Temporal Service and maintain workflow compatibility/versioning.

## Alternatives

### LangGraph as the entire Company OS workflow system

Not selected. LangGraph is a strong agent graph runtime, but it does not replace the product's canonical task/approval/authorization/evidence records. Its interrupt resume re-executes the node from its beginning; side effects around interrupts must be idempotent and external permissions revalidated.

### Temporal as the entire Company OS

Not selected. Temporal can provide durable execution and retries, but it does not replace Company OS identity, task domain, approvals, authorization, credential broker or isolated execution boundary.

### Build all orchestration from scratch immediately

Not selected as a final decision. A DB state machine/outbox may be enough for the first slice, but implementing durable timers, retry policies, scheduling, worker recovery and operations creates long-term ownership. Benchmark against existing engines before deciding.

### Adopt both LangGraph and Temporal immediately

Not selected. This adds two runtime models, two state histories, cross-engine recovery and more operational complexity before a real workload proves the need.

## Required validation

- Same vertical-slice proof-of-concept on DB state machine/outbox, LangGraph.js and Temporal.
- Kill/restart control-plane process and workers at each state transition.
- Pause approval for a long period; revoke permissions while paused; verify resume does not authorize stale actions.
- Inject duplicate events and retry a failed node/activity; prove one external effect or safe reconciliation.
- Resume a stale execution generation; prove broker rejects it.
- Verify graph/workflow version upgrades and replay compatibility.
- Measure deployment, monitoring, backup, restore and operator repair effort.

## References

- [Orchestration engine comparison research](../../research/orchestration-engine-comparison-2026-12-03.md)
- [LangGraph.js](https://github.com/langchain-ai/langgraphjs)
- [LangGraph interrupt behavior](https://docs.langchain.com/oss/javascript/langgraph/interrupts)
- [Temporal TypeScript SDK](https://github.com/temporalio/sdk-typescript)
- [Temporal durable execution](https://docs.temporal.io/durable-execution)
- [Temporal self-hosted small deployment](https://docs.temporal.io/self-hosted-guide/small-deployment)
