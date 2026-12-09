# Source-code architecture audit — AI Company OS building blocks

**Date:** 2026-12-03  
**Working branch:** dev  
**Scope:** Static inspection of selected public source files. This is not a full clone/build, penetration test, dependency audit, or production approval.

## Executive summary

The source inspection strengthens the case for a custom AI Company OS control plane with replaceable orchestration and execution adapters. None of the inspected projects covers our full product boundary.

- **Paperclip** is the strongest inspected control-plane reference: company-scoped tasks, agent runtime state, task claims/leases, run history, approvals, authorization and background dispatch/recovery.
- **OpenHands Agent Canvas / Agent Server** is a strong coding-execution integration reference. Its ACP path launches external coding agents as subprocesses and communicates over JSON-RPC on stdio. The server owns the subprocess and credentials; the UI stores configuration and displays activity.
- **LangGraph.js** is a strong candidate for durable workflow orchestration and human pause/resume. Its Postgres checkpointer persists graph state; it does not replace our business/task database or company authorization model.
- **Letta Code** provides useful patterns for agent-scoped memory filesystems, cross-agent access guards, workspace sandbox boundaries and tool approval execution. It is a coding-agent runtime, not a company-wide Knowledge Factory.

**Current decision:** keep all four as candidates/references. Do not vendor or tightly couple any of them yet. Define our own domain model and adapter contracts first, then prove a small vertical slice.

---

## 1. Paperclip — control-plane source inspection

Repository: https://github.com/paperclipai/paperclip

### Files inspected

- packages/db/src/schema/issues.ts
- packages/db/src/schema/agent_runtime_state.ts
- packages/db/src/schema/approvals.ts
- packages/db/src/schema/heartbeat_runs.ts
- server/src/services/approvals.ts
- server/src/services/authorization.ts
- server/src/services/heartbeat/dispatch-work.ts
- doc/heartbeat-internals.md

### What the implementation demonstrates

**A. Work is a first-class durable domain object.** The issue schema carries company/project/goal relationships, parent-child tasks, assignees, creator provenance, priority, status, review policy, execution policy/state, workspace references and claim/lease metadata. Claim fields include an epoch, token hash, holder identity, lease timestamps and attempt count. This is a useful reference for preventing two workers from casually claiming the same task and for tracking delegation lineage.

**B. Agent runtime state is separate from agent definition.** The agent_runtime_state table stores adapter type, session ID, opaque state JSON, last run, token/cost totals and last error. This supports separating stable agent configuration from changing runtime/session state.

**C. Runs are durable records, not transient chat messages.** The heartbeat-run schema records company, agent, task scope, invocation source, status, responsible user, start/finish, execution control deadline, exit code, error and accounting state. Heartbeat internals document recovery and queue ordering. Recovery handles stranded status after process exits; dispatch ordering distinguishes human-directed work from ordinary agent work and recovery work.

**D. Approvals are explicit business records.** The approvals table records company, approval type, requesting agent/user, status, payload, decision note, deciding user and decision timestamps. The service supports pending, revision-requested, resubmitted and cancelled flows, with notification-aware writes. This is better than treating approval as a boolean on a task.

**E. Authorization is a dedicated service layer.** The authorization service imports company memberships, agent permissions, principal grants, issue access grants, project access, channel membership, run and approval records, trust presets and interaction policies. Permissions are contextual and resource-specific; simple role labels alone are insufficient.

### Reuse lessons

- Adopt the domain separation: Company, Department/Agent, Goal, Task, Run, Workspace, Approval, Audit/Event, Budget/Usage.
- Adopt explicit task claims/leases and idempotent run-dispatch patterns.
- Keep approval decisions as auditable records with actor, scope, payload snapshot and timestamp.
- Keep authorization in server-side policy functions, not only UI visibility or prompt instructions.
- Treat queue recovery, cancellation and retry as core design requirements.

### Cautions

- Paperclip is a large, actively evolving application. Reusing its entire model would import many assumptions and complexity.
- We inspected selected files, not every authorization path, migration, adapter or runtime boundary.
- Its large migration history and extensive tests show implementation depth, not proof that every subsystem suits our product.
- Use its architecture as a reference; any code reuse still needs licence, dependency, security and maintenance review.

---

## 2. OpenHands Agent Canvas / Agent Server — coding execution

Repository: https://github.com/OpenHands/OpenHands

### Files inspected

- docs/ACP_AGENTS.md
- src/api/runtime-service/agent-server-runtime-service.ts
- src/api/cloud/sandbox-service.api.ts
- __tests__/api/docker-conversation-boundaries.test.ts

### What the implementation demonstrates

**A. ACP creates a clean external-agent boundary.** The Agent Server spawns an external coding-agent CLI as a subprocess and relays turns over the Agent Client Protocol (JSON-RPC over stdio). Documented examples include Claude Code, Codex, Gemini CLI, Pi and OpenCode, with availability depending on backend. The external agent owns its LLM and tools; the Agent Server owns the subprocess and credentials.

**B. UI and execution server have separate responsibilities.** Agent Canvas stores selected agent configuration and displays activity; the Agent Server launches and supervises the agent. This maps well to our future CEO dashboard and execution workers.

**C. Runtime operations are backend-aware.** The inspected runtime service uses a typed client to execute commands and download files against the conversation runtime. It handles local versus cloud runtime addressing and request timeouts.

**D. Sandbox boundaries are tested.** The inspected Docker conversation-boundary test checks the session API key and exercises runtime/workspace routes. This is evidence that runtime isolation is treated as a testable contract, but one test is not a complete sandbox security assessment.

### Reuse lessons

- Prefer a coding-agent adapter contract over hard-wiring Claude Code into our core.
- Evaluate ACP as a standard protocol for launching and supervising coding agents.
- Keep execution in a separate worker/runtime boundary, not inside the API server process.
- Pass task-scoped repository/workspace identity and short-lived credentials to execution.
- Return structured results: status, logs, changed files, test outcomes, PR references and failure reasons.

### Cautions / open questions

- ACP standardizes communication; it does not itself guarantee filesystem, network, secret or process isolation.
- Separately review container configuration, mount policy, credential injection, network egress, resource limits and cleanup.
- Agent Canvas is a complete product/UI as well as a runtime integration. Investigate its server/runtime pieces independently rather than assuming the whole UI is required.
- This review did not run a coding task end-to-end.

---

## 3. LangGraph.js — durable workflow orchestration

Repository: https://github.com/langchain-ai/langgraphjs

### Files inspected

- docs/docs/agents/human-in-the-loop.md
- libs/checkpoint-postgres/README.md

### What the implementation demonstrates

**A. Workflows can pause for human decisions.** The documented interrupt() primitive pauses graph execution. A human can approve, edit or reject a proposed tool call; a later Command({ resume: ... }) resumes the graph. The docs describe indefinite pauses backed by persisted state.

**B. Checkpointing is an explicit persistence interface.** The Postgres checkpointer stores graph state by thread_id and checkpoint namespace. It supports writing, loading and listing checkpoints, and can use an existing PostgreSQL pool. Setup/migrations are explicit.

### Reuse lessons

- Evaluate LangGraph.js for multi-step processes such as intake → classify → plan → delegate → execute → verify → report.
- Use checkpointed interrupts for long-lived human approval waits.
- Keep business records (tasks, approvals, budgets, repository permissions) in our own domain database; graph checkpoints are workflow execution state, not the company's source of truth.
- Give each workflow a stable business correlation ID and persist links to task/run/approval records.

### Cautions / open questions

- A graph checkpoint does not automatically provide company-level authorization, task ownership, budget enforcement, audit policy or safe tool execution.
- Test process restart, duplicate resume, concurrent resume, cancellation, checkpoint retention and schema migration behavior before selection.
- The inspected Postgres adapter uses node-postgres; deployment/runtime compatibility matters. Its README discusses raw TCP limitations in edge/serverless runtimes.

---

## 4. Letta Code — agent memory and local safety patterns

Repository: https://github.com/letta-ai/letta-code

### Files inspected

- src/agent/memory-filesystem.ts
- src/agent/memory-runtime.ts
- src/permissions/sandbox-policy.ts
- src/permissions/workspace-sandbox.ts
- src/permissions/cross-agent-guard.ts
- src/agent/approval-execution.ts
- src/agent/check-approval.ts

### What the implementation demonstrates

**A. Memory is scoped to agent identity.** The memory filesystem resolves paths using an agent ID and backend configuration. The runtime checks whether memory is available/enabled before exposing an active memory directory. This is a useful isolation pattern for private agent working memory.

**B. Cross-agent memory access is explicitly guarded.** The cross-agent guard derives current-agent and parent-agent context and classifies paths under agent memory roots. The sandbox policy canonicalizes paths and distinguishes writable, read-only and denied roots.

**C. Workspace isolation is a separate policy.** The workspace sandbox requires absolute paths, existing directories, an isolation root and an available kernel sandbox backend. It restricts writes to the task workspace and denies the wider isolation root.

**D. Tool approvals have execution semantics.** Approval execution models approve/deny decisions, abort handling, partial results and resource locking. Approval must be enforced at the execution boundary, not merely displayed in a dashboard.

### Reuse lessons

- Separate private agent memory from shared company knowledge.
- Keep per-agent memory and cross-agent access rules explicit.
- Canonicalize filesystem paths and enforce sandbox rules at tool execution time.
- Model tool approvals with stable tool-call IDs, decision records, abort behavior and idempotent result handling.

### Cautions / open questions

- Agent-local memory files are not our Knowledge Factory. Company-wide knowledge needs source connectors, document/version provenance, ACL-aware retrieval, freshness, deletion/retention and evaluation.
- A filesystem policy is only one layer. Shell commands, network access, credentials, process escape and host/container boundaries need independent testing.
- Inspect the underlying sandbox backend and test matrix before relying on these patterns in production.

---

## 5. Cross-project comparison

| Requirement | Strongest inspected reference | What we should own |
|---|---|---|
| Company structure, managers, tasks and goals | Paperclip | Our company/departments/roles/authority model |
| Task claims, runs, retries and recovery | Paperclip | Task lifecycle and run ledger |
| Human approvals and authorization | Paperclip + LangGraph | Approval policy, permissions, decision history |
| Existing-repo coding execution | OpenHands ACP / Agent Server | Repository grants, workspaces, PR policy |
| Multi-step durable agent workflows | LangGraph.js | Workflow definitions and business correlation |
| Per-agent memory isolation | Letta Code | Agent identity and memory boundaries |
| Shared Knowledge Factory | No single inspected project | Source ingestion, ACLs, provenance, retrieval and evaluation |
| CEO dashboard / virtual office | Paperclip and OpenHands UI patterns | Our UX and visual company workspace |

---

## 6. Proposed system boundary (not a final stack decision)

CEO Dashboard / Virtual Office  
↓  
Our API + Authentication  
↓  
Our Company Control Plane  
- company / departments / agents
- goals / tasks / delegation
- approvals / permissions
- audit / budgets / run ledger  
↓  
Workflow Interface (LangGraph candidate)  
↓  
Agent Runtime Interface  
- Coding Agent Adapter (ACP / OpenHands candidate)
- General Agent Adapter (to be evaluated)  
↓  
Isolated task workspace  
↓  
Git branch → tests → PR → human review

Shared Knowledge Factory (our own domain):
- source connectors and sync
- document and conversation provenance
- tenant/resource ACLs
- retrieval and citations
- freshness, deletion and evaluation

Private agent memory remains separately scoped.

This is a boundary proposal only. It intentionally does not select a database, UI framework, model provider or deployment topology.

---

## 7. Decisions and non-decisions

### Decisions supported by this audit

1. Build our own company domain model, control plane, Knowledge Factory and CEO experience.
2. Keep orchestration, agent execution, memory and connectors behind replaceable interfaces.
3. Treat human approval and authorization as server-side enforcement, not prompt-only rules.
4. Isolate coding workspaces and use task-scoped credentials.
5. Track every task/run/approval with durable IDs and evidence.

### Not decided yet

- LangGraph.js versus a simpler persisted state machine for initial orchestration.
- ACP versus direct Claude Code CLI / other agent protocols as the first coding adapter.
- Paperclip-inspired schema versus a smaller custom schema.
- Letta/Mem0 versus PostgreSQL-first design for agent memory and company knowledge.
- Docker, microVM or remote sandbox provider.
- Monolith versus separately deployed services.

No dependency is approved for production by this document.

---

## 8. Next source-audit and proof plan

1. **Paperclip:** trace one task from creation through assignment, claim, heartbeat run, workspace selection, approval and terminalization; inspect relevant tests and migration constraints.
2. **OpenHands:** inspect Agent Server launch configuration, Docker/container boundaries, workspace mounts, secrets, network policy and process cleanup; run a controlled sample task if a safe local environment is available.
3. **LangGraph.js:** build a small TypeScript proof with Postgres checkpointing, pause/resume approval, restart recovery and duplicate-resume tests.
4. **Letta Code:** trace tool execution through permission checks into the actual sandbox backend; inspect memory Git sync and deletion behavior.
5. **Knowledge Factory:** independently compare source ingestion, ACL-aware retrieval, provenance, update/delete propagation and evaluation; do not assume agent memory products solve this.
6. Write architecture decision records (ADRs), a threat model and a dependency/licence inventory before adopting packages.

## Evidence and review limits

This report is based on selected source files fetched from the repositories' current default branches on 2026-12-03. File-level source references and blob SHAs were recorded during inspection. We did **not** clone and run all four projects, execute their full test suites, inspect every transitive dependency, perform penetration testing, or complete legal review. GitHub default branches can change; re-check exact commits before any code reuse.
