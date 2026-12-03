# GitHub project landscape — AI Company OS

Research date: 2026-12-03  
Target: `baMuShadowHunter/ai-company-os`  
Research type: repository metadata, README/documentation, and selected license-file inspection. This is a shortlist and architecture-input study, **not** a full source-code/security audit and not a final technology decision.

## Executive finding

Yes. Several GitHub projects are already close to parts of the intended product. One especially important discovery is **Kortix CompanyOS** (formerly Suna), which explicitly positions itself as a CompanyOS with shared agents, company memory, connectors, event triggers, isolated agent sessions, and human-reviewed changes. However, its current repository uses the **Elastic License 2.0**, which restricts offering the software as a hosted or managed service to third parties. That makes it unsuitable as a codebase to adopt without a separate legal/business review if our goal includes operating our own hosted product.

A second direct conceptual match is **Node-Features/company-os**. Its organization-first architecture (mission → governance → objectives → departments → workflows → agents → evaluation) is very close to our desired operating model. But its README marks it pre-alpha, the repository metadata reports no declared license, and its roadmap explicitly says production readiness remains incomplete. We should study its architecture documents, but must not copy/reuse its code unless the owner clarifies licensing.

**Conclusion:** Build our own product and domain model. Reuse permissively licensed, narrowly scoped components after code/security review. Do not fork a whole CompanyOS merely because it looks similar.

## Requirement map

Our product target, from the project brief:
- Human CEO command center and approval authority.
- Company/org model: managers, specialist agents, departments, policies, goals and budgets.
- Project/task planning, delegation, dependencies, progress, blockers and reports.
- Agents execute real work, including modifying existing repositories, running tests and preparing pull requests.
- Shared organizational knowledge: documents, conversations, decisions, project history, memory and provenance.
- Multi-model and multi-runtime support, including later Claude Code handoff.
- Secure execution: scoped credentials, isolated workspaces, audit trails, stop/cancel, approvals and evidence-based completion.
- Virtual office is a later visualization layer, not the first engineering dependency.

## Direct CompanyOS / AI workforce projects

### 1. Kortix CompanyOS (formerly Suna)

Repository: https://github.com/kortix-ai/CompanyOS  
License file: https://github.com/kortix-ai/CompanyOS/blob/dev/LICENSE  
README: https://github.com/kortix-ai/CompanyOS/blob/dev/README.md

What the repository documents:
- CompanyOS positioning; company agents, skills, memory and connectors kept in a Git repository.
- A primary assistant routes work to purpose-built agents.
- Event triggers include schedules, signed webhooks, connector/app events and merged change requests.
- Agent sessions can hand off work, coordinate workflows and run in parallel.
- Sessions use separate computers/workspaces; state persists outside a single context window.
- Human review is required for changes reaching the main branch.
- Web, terminal and messaging surfaces; MCP and a TypeScript SDK; many app connectors.

License finding:
- The checked-in license is Elastic License 2.0 (ELv2), not MIT/Apache.
- ELv2 prohibits providing the software to third parties as a hosted or managed service where they can access a substantial set of its functionality.
- It also contains restrictions around license-key functionality and notices.
- The current CompanyOS repository should therefore be treated as source-available with material usage restrictions, not as a permissively licensed open-source component.

Fit:
- **Very high conceptual similarity** to our full vision.
- Useful reference for company-as-code, event-driven agent sessions, shared skills/context, connectors, persistent execution and human-reviewed change requests.
- Not recommended as our base code until licensing and intended distribution model are legally reviewed. Prefer studying the architecture and independently implementing compatible ideas.

### 2. Node-Features CompanyOS

Repository: https://github.com/Node-Features/company-os  
README: https://github.com/Node-Features/company-os/blob/main/README.md  
Architecture: https://github.com/Node-Features/company-os/blob/main/ARCHITECTURE.md  
Roadmap: https://github.com/Node-Features/company-os/blob/main/ROADMAP.md  
Documentation index: https://github.com/Node-Features/company-os/blob/main/docs/INDEX.md

What the repository documents:
- Organization-first abstraction rather than starting with agents.
- Mission, vision, policies, objectives, departments, workflows, capabilities, authority boundaries and outcome measures.
- Distinct Organization Kernel, Governance, Runtime, Daemon, Departments, Intelligence, Coding Agent Runtime, Workspaces and Durable State layers.
- Research, Monitoring & Evaluation and Finance form a feedback loop.
- The README describes a first vertical slice that reaches a real provider call and persisted workflow state; the roadmap says production readiness is still a multi-phase effort.
- README badge states pre-alpha.

License and maturity:
- GitHub repository metadata reports `license: null`; a LICENSE file lookup returned 404.
- Repository metadata showed Go as the primary language, a small early project (2 stars at time of inspection), and recent activity through 2026-11-16.
- The README and roadmap are unusually detailed, but the roadmap is marked DRAFT and describes unfinished departments and production-readiness work.
- Do not copy or incorporate code until an explicit license is added or permission is obtained.

Fit:
- **Very high conceptual similarity** to our organization kernel/governance model.
- Best treated as an architecture/documentation reference, not a dependency or code source at present.
- Study its separation of organizational semantics, authority, runtime and evaluation; do not assume its design is proven at production scale.

### 3. Paperclip

Repository: https://github.com/paperclipai/paperclip  
README: https://github.com/paperclipai/paperclip/blob/master/README.md  
License: https://github.com/paperclipai/paperclip/blob/master/LICENSE

What it documents:
- Node.js server and React UI for coordinating teams of AI agents.
- Company/org charts, goals, task assignment, task threads, budgets, cost monitoring, governance and approvals.
- Bring-your-own-agent approach, with support documented for multiple agent providers/runtimes including Claude Code and Codex.
- Agent heartbeats, task execution locks, activity history and company boundaries.
- External adapters and integrations.

License:
- MIT license was inspected in the earlier research note and repository.
- MIT is permissive, subject to retaining required copyright/license notices.

Fit:
- **High** for the organization/task/governance control-plane problem.
- Not a low-level agent reasoning framework and not a complete Knowledge Factory.
- Strong reference for task lifecycle, agent lifecycle, budgets, approvals and adapter boundaries.
- Candidate to study deeply for domain design and integration patterns. Do not assume its internals are automatically the best fit for our own domain model.

## Engineering execution / coding agent projects

### 4. OpenHands Agent Canvas

Repository: https://github.com/OpenHands/OpenHands  
README: https://github.com/OpenHands/OpenHands/blob/main/README.md  
License: https://github.com/OpenHands/OpenHands/blob/main/LICENSE

What it documents:
- Self-hosted developer control center for coding agents and automations.
- Can run OpenHands and connect third-party coding agents including Claude Code, Codex, Gemini CLI, Pi and OpenCode/ACP-compatible agents.
- Supports local, Docker, VM and other agent backends.
- Intended for ongoing engineering workflows, automations and multi-agent sessions.

License:
- MIT license file inspected.

Fit:
- **Very high** for our software-engineering department: repository investigation, code changes, isolated execution, tests and developer automation.
- Not a full company OS: does not replace company goals/org model, cross-department management or company-wide knowledge.
- Candidate for an external coding-execution adapter or inspiration for our own runtime boundary. Must audit sandboxing, permissions and backend contracts before use.

### 5. Robin / Open SWE (LangChain)

Repository: https://github.com/langchain-ai/open-swe  
README: https://github.com/langchain-ai/open-swe/blob/main/README.md  
License: https://github.com/langchain-ai/open-swe/blob/main/LICENSE

What it documents:
- Software factory for issue-to-PR engineering work: investigate repository, plan, implement in isolated sandbox, validate, create/update PR.
- PR review, CI monitoring, follow-up work, parallel subagents and integrations.
- Built on Deep Agents and LangGraph; the README explains those dependencies.

Important maturity/deployment caveats from the README:
- Explicitly under active development, with breaking changes and rough edges.
- External issues/contributions are not currently accepted.
- Deploying as-is requires Managed Deep Agents; README recommends forking/adapting to another runtime if not using that managed runtime.

License:
- MIT license file inspected.

Fit:
- **High** for a coding-department workflow reference.
- Not suitable as the entire OS.
- Better to study its task-to-PR lifecycle and validation evidence, then decide whether to adapt its patterns or build an independent adapter.

## Agent orchestration and memory components

### 6. LangGraph / LangGraph.js

Repository: https://github.com/langchain-ai/langgraph  
README: https://github.com/langchain-ai/langgraph/blob/main/README.md  
License: https://github.com/langchain-ai/langgraph/blob/main/LICENSE

What it documents:
- Low-level framework for long-running, stateful agent workflows.
- Durable execution, persistence, streaming and human-in-the-loop interruption/approval.
- Graph model supports deterministic application logic and agentic steps.
- Official documentation points to LangGraph.js for TypeScript/JavaScript applications.

License:
- MIT license file inspected.

Fit:
- **High** as a workflow/orchestration engine candidate.
- It is not the Company OS application: it does not provide our CEO dashboard, organization database, permissions, budgets, connectors or business memory by itself.
- Compare LangGraph.js against a simpler custom state-machine/workflow layer and other runtimes before choosing.

### 7. Letta Code

Repository: https://github.com/letta-ai/letta-code  
README: https://github.com/letta-ai/letta-code/blob/main/README.md  
License: https://github.com/letta-ai/letta-code/blob/main/LICENSE

What it documents:
- Stateful agent harness with memory, identity and experience over time.
- Skills, hooks, subagents, permission modes, schedules and multiple channels.
- Its README describes MemFS, where agent context/memory is tracked with Git and can be synchronized to a custom GitHub repository.
- The current active codebase is `letta-code`; the older `letta` repository describes itself as historical/archived for its V1 server.

License:
- Apache License 2.0 file inspected.

Fit:
- **High** as a stateful agent runtime/memory design reference.
- Not the company control plane; does not replace company-level objectives, departments, budgets and approvals.
- Evaluate whether its agent runtime or memory model can be used behind our own agent interface. Avoid binding the entire product to one runtime.

### 8. Mem0

Repository: https://github.com/mem0ai/mem0  
README: https://github.com/mem0ai/mem0/blob/main/README.md  
License: https://github.com/mem0ai/mem0/blob/main/LICENSE

What it documents:
- Memory layer for AI agents, available as Python and TypeScript SDKs and a self-hosted server.
- Supports configurable LLM, embedding, vector store and reranker choices; documents metadata filters, hybrid search and memory history.
- Self-hosted setup includes authentication and an audit log.

License:
- Apache License 2.0 file inspected.

Fit:
- **Medium-high** for long-term agent memory.
- A memory product is not the same as an organization-wide Knowledge Factory. We still need source connectors, ACL-aware ingestion, document/version provenance, freshness, retention/deletion, project boundaries, citations and retrieval evaluation.
- Compare Mem0 with a PostgreSQL/pgvector-first design and Letta's memory model before selecting.

### 9. CrewAI

Repository: https://github.com/crewAIInc/crewAI  
README: https://github.com/crewAIInc/crewAI/blob/main/README.md  
License: https://github.com/crewAIInc/crewAI/blob/main/LICENSE

What it documents:
- Python multi-agent framework with role-based Crews and event-driven Flows.
- Open-source orchestration primitives; a separate commercial AMP/control-plane offering provides additional governance and observability.

License:
- MIT license file inspected.

Fit:
- **Medium-high** as an alternative agent orchestration framework.
- Compare against LangGraph on durable execution, state model, pause/resume, observability, tool security, testing and TypeScript integration.
- Do not adopt both frameworks without a clear boundary; two orchestration engines can create unnecessary complexity.

### 10. n8n

Repository: https://github.com/n8n-io/n8n  
README: https://github.com/n8n-io/n8n/blob/master/README.md  
License: https://github.com/n8n-io/n8n/blob/master/LICENSE.md

What it documents:
- Workflow automation and integrations, including AI workflows, approvals and a large integration catalog.
- Can be self-hosted and extended with code.

License:
- Sustainable Use License and n8n Enterprise License (fair-code), not a standard permissive OSI license.
- Must be reviewed against our intended use and distribution before bundling or offering it as part of a product.

Fit:
- **Medium** for optional integrations/automation; not the core company OS or agent runtime.
- Prefer standard APIs/MCP and permissively licensed connectors in the core. Consider n8n as an optional separately deployed integration service only after license review.

## Business data / company operations layer

### 11. Continual Company OS

Repository: https://github.com/continual-ai/company-os  
README: https://github.com/continual-ai/company-os/blob/main/README.md  
License: https://github.com/continual-ai/company-os/blob/main/LICENSE

What it documents:
- Agent-first business application and data model: business objects, links, interfaces, queries and actions.
- TypeScript, React, Effect and PostgreSQL.
- MCP-compatible agents can read/update business records through one API.
- GitHub connector documentation describes polling/import of repositories, issues and pull requests; the README says this first integration is read-only with no writes back to GitHub.
- README labels it early preview.
- Repository metadata reported Apache-2.0 and 3 stars at time of inspection. A recent commit entry reports 499 tests, checks and build passing (that is a maintainer-authored commit message, not an independent test run by us).

Fit:
- **High** for agent-accessible business data and operations, but **low-medium** for AI employee orchestration itself.
- Useful reference for an agent-facing business object/action API and company-specific business schema.
- It does not replace our manager hierarchy, agent runtime, task delegation or engineering execution system.

## Preliminary comparison

| Project | Closest capability | License inspected / metadata | Reuse stance |
|---|---|---|---|
| Kortix CompanyOS | Full CompanyOS / shared agents / events / isolated sessions | Elastic License 2.0 | Study; do not adopt as core without legal review |
| Node-Features CompanyOS | Organization kernel / governance / departments | No declared license found | Study docs only; no code reuse without permission |
| Paperclip | Agent organization / task control plane / budgets / approvals | MIT | Deeply study; candidate patterns/components after audit |
| OpenHands Agent Canvas | Coding agent execution / backends / automation | MIT | Candidate coding runtime adapter after security review |
| Robin / Open SWE | Issue-to-PR software factory | MIT; active development and managed runtime caveat | Study workflow; adapt selectively |
| LangGraph | Durable stateful agent workflow | MIT | Candidate orchestration engine |
| Letta Code | Stateful agent runtime / memory / skills | Apache-2.0 | Candidate runtime/memory adapter |
| Mem0 | Long-term agent memory | Apache-2.0 | Candidate memory component; compare with pgvector-first |
| CrewAI | Role-based multi-agent crews and flows | MIT | Alternative to LangGraph; benchmark before choice |
| n8n | Workflow automation / integrations | Fair-code | Optional integration service only after license review |
| Continual Company OS | Agent-facing business data model / operations API | Apache-2.0; early preview | Study data/action model; not our agent control plane |

## Recommended direction for our own implementation

This is a **research recommendation**, not yet an approved architecture decision:

1. **Own the product domain and control plane.** Our database and APIs should own Company, Organization, Department, Role, Agent, Goal, Project, Task, Workflow, Approval, Budget, Artifact, Knowledge Source, Memory and Audit Event. This is what makes it our product rather than a thin UI on another CompanyOS.
2. **Keep agent execution behind adapters.** Define a stable internal AgentRuntime contract. Evaluate LangGraph.js, Letta Code, OpenHands/ACP and Claude Code as separate possible backends. A manager should not depend on one vendor/runtime.
3. **Separate company workflows from agent reasoning.** Deterministic state transitions, authorization, budgets, approvals, retries and audit must be enforced by our backend, not left to prompts.
4. **Build coding execution as a guarded subsystem.** Each task gets an isolated workspace/branch, scoped GitHub permissions, resource/time limits, logs and artifact capture. Agents can prepare PRs; merge/deploy remains approval-gated.
5. **Build Knowledge Factory as its own domain.** Ingest source systems with ACLs and provenance; distinguish canonical documents, project facts, decisions, event/status data and learned agent memory. Evaluate Mem0/Letta/pgvector against these requirements.
6. **Build UI incrementally.** CEO dashboard and project/task/approval views first; virtual office visualization later.
7. **Prefer permissive components.** MIT/Apache-2.0 are easier starting points, but still inspect transitive dependencies, notices, trademarks, model/API terms and any optional enterprise features. This note is not legal advice.

## Next technical research (before choosing stack)

- Inspect Paperclip's actual server modules, schema, task locking, adapter API, authorization and audit implementation.
- Inspect OpenHands Agent Canvas backend interface and sandbox boundaries.
- Inspect LangGraph.js persistence/checkpointing and human-interruption semantics.
- Inspect Letta Code runtime integration and MemFS/memory APIs.
- Inspect Mem0 self-host deployment, ACL/filter behavior, memory history/deletion and TypeScript SDK.
- Inspect Continual Company OS business-object model and API contracts.
- Inspect Node-Features CompanyOS accepted ADRs and first-slice code only as architectural reference; resolve license first.
- Produce requirement-by-requirement evaluation matrix, threat model and ADRs before adding runtime/database dependencies.

## Evidence and caveats

- Repository metadata, README files and selected license files were inspected through public GitHub endpoints on 2026-12-03.
- Star counts and push dates change; avoid treating them as quality measures.
- A repository's README is a maintainer description, not independent proof that all advertised features work.
- We did not clone/run these repositories, audit all dependencies, fuzz security boundaries or verify production claims.
- License status is based on the repository license file or GitHub metadata inspected at research time; re-check before copying code or distributing a product.
