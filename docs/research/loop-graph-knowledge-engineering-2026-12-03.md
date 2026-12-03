# Loop, graph and knowledge engineering research v1

- Date: 2026-12-03
- Status: Research synthesis and proposed design; no runtime framework selected
- Scope: Explicitly cover Loop Engineering, Graph Engineering, Knowledge Graph / Context Graph Engineering, Context Engineering, Memory Engineering, Evaluation Engineering and their boundaries in AI Company OS
- Related: orchestration-engine-comparison-2026-12-03.md, knowledge-factory-architecture-research-2026-12-03.md, knowledge-connector-contract-v1.md, control-plane-execution-api-contract-v1.md, ADR 0004, ADR 0007

## 1. Direct answer: yes, reuse relevant open source — selectively

The goal is not to write every primitive from scratch. We should inspect relevant repositories, reuse components where their license and security model permit it, and keep our own product domain, policy, canonical state and integration contracts.

Reuse policy:
1. Reuse libraries/services when they solve a bounded technical problem better than our own implementation.
2. Reuse patterns and design ideas when code coupling, language mismatch, operational assumptions or licensing make direct adoption unsuitable.
3. Never copy a whole platform into our repository without source, license, dependency, security and maintenance review.
4. Preserve notices and comply with each dependency's license; record exact version, source commit, license and modifications in a dependency register before adoption.
5. Every adopted component sits behind a Company OS-owned interface so we can replace it.
6. External framework state is not canonical Company OS business state or authorization.

## 2. Important terminology: three different kinds of graph

"Graph Engineering" can mean different things. They must not be collapsed into one database or framework.

| Graph type | What nodes and edges mean | AI Company OS use |
|---|---|---|
| Agent control-flow graph | Steps, agents, tools and conditional transitions | Research → plan → implement → QA → rework/complete |
| Business dependency graph | Tasks, projects, goals and dependency relationships | Which task blocks a release; what work depends on another |
| Knowledge graph / context graph | People, projects, systems, decisions, documents and time-bounded relationships | Who owns Payil; which decision superseded an earlier design; which service depends on another |

A LangGraph state graph does not automatically create a company knowledge graph. A knowledge graph does not replace the workflow state machine. The product may query all three, but each has a different authority and lifecycle.

## 3. Loop Engineering

### Purpose

A loop is the bounded feedback cycle used inside an agent execution: observe fresh state, decide what to do, act through a permitted tool, inspect the result, and decide whether to continue, change strategy, ask for help or stop.

### Proposed loop contract

Every execution loop must have:
- an explicit goal and acceptance criteria snapshot;
- current state and source/provenance for observations;
- allowed action/tool set and capability scopes;
- maximum steps, wall-clock duration, token/cost budget and tool-call budget;
- per-step timeout and cancellation;
- duplicate-action and repeated-failure detection;
- progress/state-delta tracking;
- deterministic exit gates where possible;
- escalation/approval gates for actions outside current authority;
- persisted step events and resumable checkpoint;
- terminal reason: verified_success, blocked, budget_exhausted, timed_out, cancelled, policy_denied or failed.

A model's self-assessment is not a success gate. A task exits as successful only when required acceptance checks are verified and evidence is attached.

### Loop lifecycle

1. Observe: read current task state, workspace diff, tool outputs and approved knowledge context.
2. Decide: select the next permitted action or request clarification/delegation.
3. Authorize: broker checks principal, attempt generation, manifest, resource grant, approval and budget.
4. Act: execute one bounded tool call.
5. Observe: capture output, exit code, state delta, error and evidence.
6. Evaluate: determine whether the action advanced acceptance criteria; detect repetition or regression.
7. Route: continue, re-plan, escalate, wait for an event, or terminate.
8. Persist: save checkpoint and append-only trajectory event before yielding.

### Loop safety requirements

- No open-ended while-true agent loop.
- Do not blindly retry the same failed action with identical arguments.
- Retry policy belongs to the control plane/runtime, not only the prompt.
- A timeout is not proof a subprocess stopped; fencing and broker-side checks remain authoritative.
- Async work should suspend and resume on event/notification rather than tight polling.
- Parallel subagents require isolated context and scoped capabilities; their outputs remain untrusted proposals until verified.
- A step budget should account for model calls, tool calls, wall time and monetary cost separately.

### Metrics

Measure verified task success, acceptance-check pass rate, steps per success, duplicate-action rate, recovery rate, policy-denial rate, human escalation rate, wall time, model/tool cost and regression rate.

## 4. Graph Engineering

### Agent control-flow graph

Use an explicit state graph for bounded agent reasoning and routing, not as the sole authority for business workflow.

Proposed high-level graph for a repository task:

    Intake
      -> Clarify (if acceptance criteria incomplete)
      -> Research
      -> Plan
      -> Policy/Scope Check
      -> Delegate or Implement
      -> Verify
      -> [Pass? Review : Re-plan / Fix]
      -> Evidence Package
      -> Draft PR
      -> Human Approval
      -> Brokered Action

Conditional routes:
- insufficient information → Clarify;
- policy denied → Blocked + explanation;
- test failure → Fix with bounded retry;
- repeated failure / budget exhaustion → Escalate;
- stale attempt generation → Stop and quarantine;
- human approval pending → Persist and wait;
- approval rejected/expired → Stop or revise and request new approval.

### State design

Use typed, versioned state with separate fields for:
- immutable task/acceptance snapshot;
- current plan and plan version;
- active delegation and agent identity;
- execution attempt/generation;
- scoped knowledge references and ACL generation;
- tool request/receipt references;
- evidence artifact references;
- unresolved risks and approval requests;
- loop budget and terminal status.

Do not put credentials, unrestricted secrets or authoritative approval flags in model-editable graph state.

### Graph engine boundary

- Company OS owns Task, WorkflowRun, TaskExecution, ExecutionAttempt, ApprovalRequest, PolicyDecision, ExternalActionReceipt, EvidenceArtifact and AuditEvent.
- Agent graph engine owns transient planning, model messages, tool routing and node checkpoints.
- Graph state may reference Company OS IDs; it cannot overwrite canonical business state.
- Human approval is a separate governance decision; a graph interrupt is only a pause.
- All side effects pass through the broker and re-check current policy.
- Graph nodes should be idempotent or isolate side effects before pause/retry boundaries.

### Candidate

LangGraph.js remains a candidate for agent reasoning graphs because it supports explicit state, conditional routing, checkpointing and human interruption. It is not selected as the business workflow engine. Its resume behavior and side-effect/idempotency requirements are captured in the orchestration comparison and ADR 0007.

## 5. Knowledge Graph / Context Graph Engineering

### Purpose

The Knowledge Factory should answer not only "which document contains this phrase?" but also "how are these entities connected, what changed, when was it true, who asserted it, and what source supports it?"

A graph is useful for:
- entity resolution across source systems;
- relationships among people, teams, projects, tasks, products, services, courses and decisions;
- provenance from derived facts back to original documents/events;
- temporal facts and superseded decisions;
- multi-hop questions that are difficult for flat chunk retrieval;
- traversing dependencies and impact.

### Proposed canonical model

Keep relational canonical records as the source of truth for identity, tenancy, source object, revisions, ACLs, deletion, provenance and ingestion state. Add graph projections for relationship traversal.

Core conceptual entities:
- Entity: stable Company OS identity for person, team, project, product, system, course, document or concept.
- Relationship: typed directed edge between entities.
- Fact: a claim with subject, predicate, object/value, valid time, observed time, confidence and provenance.
- Episode: original source event/document/message or structured record from which facts were derived.
- Assertion: extracted or human-entered proposition, attributed to a source/actor and review state.
- EntityAlias: provider-specific ID, former name, acronym or verified alias.
- OntologyVersion: versioned allowed entity/relationship types and extraction rules.

Every fact must carry:
- organization and permitted scope;
- source system, source object ID and revision;
- evidence span/record pointer;
- observed_at and valid_from/valid_to when known;
- extraction method/model/prompt version;
- confidence and verification state;
- ACL generation and classification.

Do not convert an LLM inference into a verified fact without provenance and an explicit confidence/review policy.

### Temporal semantics

Distinguish:
- valid time: when the fact was true in the real/business world;
- transaction/observation time: when Company OS learned or stored it.

A later source observation may correct an earlier claim without erasing the historical record. A superseded decision remains queryable as historical, but must not be presented as current.

### Retrieval strategy

Use hybrid retrieval:
1. authorize the user's query scope;
2. retrieve candidate documents/chunks using keyword and vector search;
3. resolve candidate entities and aliases;
4. traverse only permitted graph edges within bounded depth/limits;
5. rerank evidence by relevance, recency, source authority and verification state;
6. return a concise answer with citations/provenance and "as of" timestamp;
7. fetch live operational facts from source APIs when current status is required.

Graph traversal is never an authorization shortcut. Every node, edge, source episode and evidence pointer must obey the same ACL/tenant policy. A graph path must not reveal restricted entity names or relationships.

### Avoid premature graph database adoption

First implement the canonical relational model and measure real query patterns. Graph projection can initially be built in PostgreSQL tables or a separate projection. Add a dedicated graph database only when benchmarks show meaningful gains for multi-hop traversal, temporal query latency or scale.

## 6. Context Engineering and Memory Engineering

These are related but not interchangeable:

- Context engineering: selecting and ordering the right task, policy, knowledge, tools, evidence and recent observations for one model call.
- Working memory: active plan, unresolved questions and intermediate state for one task.
- Agent-private memory: agent-specific preferences and learned execution notes, subject to policy.
- Shared organizational knowledge: governed facts/documents available to authorized company members.
- Business operational state: current authoritative state in systems of record; fetched live when required.
- Execution transcript: append-only record of model/tool/worker actions for audit and debugging.

Context assembly must be permission-aware, token-budgeted, provenance-preserving and task-specific. Do not dump the entire Knowledge Factory or all MCP tool schemas into every prompt. Use progressive disclosure and retrieval.

Memory writes should be proposals with provenance, deduplication, confidence, retention and correction rules. A model must not silently rewrite company policy or overwrite a verified fact.

## 7. Evaluation Engineering

Create a repeatable benchmark suite before tuning loop/graph/memory behavior.

Benchmark classes:
- simple task solved by one tool;
- multi-step task with branching;
- stale or contradictory knowledge;
- temporal question ("what was true last month?");
- multi-hop dependency question;
- permission-denied document mixed with allowed documents;
- source ACL revoked after indexing;
- tool timeout and duplicate event;
- agent repeated-action cycle;
- worker crash and stale generation;
- approval pause/resume;
- changed PR after approval.

Measure:
- exact task success and acceptance criteria;
- evidence correctness and citation coverage;
- retrieval precision/recall and freshness;
- ACL leakage (must be zero);
- temporal correctness;
- loop efficiency and repetition;
- graph routing correctness;
- recovery and resume correctness;
- cost/latency;
- human intervention and false approval rate.

## 8. External repository assessment

### WithAgenticAI/AgenticAI — MIT

Repository: https://github.com/WithAgenticAI/AgenticAI

What is relevant:
- explicit Loop Engineering: bounded perception/action/reflection cycles, step/energy budgets, duplicate-action detection and deterministic exit gates;
- explicit Graph Engineering: state objects, nodes, conditional edges and common topologies;
- memory, context, capability, multi-agent and evaluation concepts;
- reference Go loop, context compaction and SafePath code;
- protocol/specification examples for tool execution and capability grants.

How we should use it:
- adopt as a research/reference source and checklist for missing disciplines;
- translate relevant concepts into our own TypeScript contracts and tests;
- do not import the repository wholesale or treat it as a ready-to-run Company OS framework.

Source-level caveats observed:
- the repository is a knowledge/specification repository, not a complete deployable orchestration platform;
- its reference loop is Go, while our current product direction is TypeScript/Node;
- in the inspected loop.go, ExitOnGoalPass is declared but not used, and timeout enforcement depends on the executor honoring the passed context; the reference should be treated as illustrative, not copied as production code;
- the guide's conceptual claims require independent testing against our own threat model and workload.

### Graphiti — Apache-2.0

Repository: https://github.com/getzep/graphiti

Relevant capability:
- temporal context graph construction/querying;
- entities, relationships/facts and source episodes;
- incremental updates, historical validity and provenance;
- supports bring-your-own graph database, LLM and embedder.

Critical boundary:
- Graphiti README explicitly says the framework does not supply the full enterprise context product; the consuming application must build ingestion, tenancy, access control and operations.
- therefore evaluate as a graph projection/retrieval component, not as our Knowledge Factory authority.
- prototype against our data and ACL requirements before adoption.

### Microsoft GraphRAG — MIT

Repository: https://github.com/microsoft/graphrag

Relevant capability:
- extraction/transformation pipeline for graph-structured context from unstructured text;
- useful research and benchmark reference for global/corpus-level questions.

Critical limitation:
- repository README states it is largely in maintenance mode and not accepting new features; indexing can be expensive.
- do not select it as the core live Knowledge Factory engine without a current maintenance and performance review.

### LangGraph.js — MIT

Repository: https://github.com/langchain-ai/langgraphjs

Use candidate for agent control-flow graphs only. Keep business workflow and governance state in Company OS. See orchestration-engine-comparison-2026-12-03.md.

## 9. Proposed engineering sequence

1. Write TypeScript interfaces for loop policy, graph state, tool capabilities and evidence events.
2. Implement a deterministic loop runner with fake tools and bounded budgets; test duplicate calls, timeout, cancellation, state regression and exit criteria.
3. Implement one plan → execute → verify → replan graph with checkpoint/resume and no privileged side effects in graph nodes.
4. Connect graph nodes to the control-plane broker using attempt/generation-bound tool requests.
5. Build Knowledge Factory canonical source/revision/ACL/provenance records in PostgreSQL.
6. Benchmark PostgreSQL relational + vector retrieval before adding graph projections.
7. Prototype Graphiti with synthetic, permission-labelled project data; test temporal updates, provenance, ACL filtering and deletion.
8. Compare simple hybrid retrieval against graph-assisted retrieval on a fixed question set.
9. Add evaluation gates to CI; only then choose a graph runtime or graph database.

## 10. Adoption decision

- WithAgenticAI/AgenticAI: reference and checklist; no direct dependency planned.
- LangGraph.js: candidate for agent control-flow graph; not selected.
- Graphiti: candidate for temporal knowledge graph projection; not selected.
- Microsoft GraphRAG: research/benchmark reference; not selected as core dependency.
- PostgreSQL: canonical company, source, ACL and provenance store remains the current baseline proposal.
- Temporal: candidate for durable business workflow execution if the first slice justifies it; not an agent graph replacement.

## 11. References

- WithAgenticAI/AgenticAI README: https://github.com/WithAgenticAI/AgenticAI
- Loop Engineering: https://github.com/WithAgenticAI/AgenticAI/blob/main/concepts/loop-engineering/README.md
- Graph Engineering: https://github.com/WithAgenticAI/AgenticAI/blob/main/concepts/graph-engineering/README.md
- Agent Memory: https://github.com/WithAgenticAI/AgenticAI/blob/main/concepts/agent-memory/README.md
- Capability Engineering: https://github.com/WithAgenticAI/AgenticAI/blob/main/concepts/capability-engineering/README.md
- Graphiti README and license: https://github.com/getzep/graphiti
- Microsoft GraphRAG README and license: https://github.com/microsoft/graphrag

All repository licenses and source observations here were checked at the time of research; re-check exact commits, transitive dependencies and notices before adding any code to our product.
