# Open-source landscape review — 2026-12-03

## Scope

This is an initial desk-research note for the AI Company OS. It is not a final architecture decision or a security audit. The target product described by the owner is an AI-operated company workspace: human CEO command and approval, AI managers and specialists, project/task execution, work against existing repositories, shared organizational knowledge, auditability, and a later Claude Code engineering handoff.

## Repository baseline

- Target repository: https://github.com/baMuShadowHunter/ai-company-os
- Default branch: `main`
- Visibility: public
- Connected GitHub permissions reported by the repository listing: admin, maintain, push, pull.
- The GitHub Contents API returned 404 with the explicit message that the repository was empty when its root was inspected.
- First commit added the project brief in `README.md`.
- No existing application code was present to preserve at the time of inspection.

## Candidate: Paperclip

Sources:
- https://github.com/paperclipai/paperclip
- https://github.com/paperclipai/paperclip/blob/master/doc/GOAL.md
- https://github.com/paperclipai/paperclip/blob/master/README.md
- https://github.com/paperclipai/paperclip/blob/master/LICENSE

Confirmed from the public repository and project documentation:
- The repository identifies an MIT license. The license text was inspected directly.
- Paperclip describes itself as a Node.js server and React UI for orchestrating teams of AI agents.
- Its documented control-plane scope includes agent registry and org chart, task assignment/status, budgets and token spend, goal hierarchy, heartbeat monitoring, task threads, work products, governance, approvals, and activity history.
- It documents external execution adapters, including Claude Code and other agent runtimes; the control plane coordinates agents that execute externally.
- The project documentation describes task execution locks, workspace/runtime support, approval stages, budget controls, plugins, and GitHub/app connections.
- Its README roadmap marks Memory / Knowledge as in progress (yellow), rather than presenting a fully complete organization-wide knowledge factory as finished.

Why it matters:
- Paperclip is unusually close to the requested AI-company control-plane concept. It may save substantial work on org structure, task coordination, agent lifecycle, governance, budgets, and runtime adapters.
- The owner wants a company knowledge factory and a custom end-to-end product. Paperclip's documented knowledge roadmap status means this area needs a focused gap analysis; do not assume its knowledge capabilities meet our requirements.
- Reusing or extending Paperclip is a candidate, not yet an approved decision.

Risks / questions still requiring investigation:
- Current version stability, deployment and upgrade path, architecture boundaries, data model fit, extension/plugin maturity, and operational burden.
- Threat model for untrusted agent output, secrets handling, workspace isolation, tool permissions, and arbitrary code execution.
- Exact behavior and limits of GitHub integration, branch/PR lifecycle, tests, and isolated execution.
- License obligations for any copied or modified code and licenses of all transitive dependencies.
- Whether forking, plugin extension, or building a smaller custom control plane gives the best long-term maintainability.

## Candidate: LangGraph

Sources:
- https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/overview.mdx
- https://docs.langchain.com/oss/python/langgraph/overview

Confirmed from official documentation:
- LangGraph is described as a low-level orchestration framework/runtime for long-running, stateful agents.
- Its stated orchestration capabilities include durable execution, streaming, and human-in-the-loop.
- It models workflows as shared state, nodes, and edges, allowing deterministic steps and LLM-driven steps in one graph.
- It does not prescribe prompts or a single agent architecture.

Why it matters:
- It may be useful as an execution/workflow engine for custom complex processes.
- It is not, by itself, a complete AI-company application: it does not replace the product's org chart, company/task database, CEO dashboard, permissions, approvals UI, or knowledge factory.

Open questions:
- Runtime language choice and whether a Python workflow service is justified alongside a TypeScript application.
- Operational complexity, persistence setup, observability, test strategy, and fit with candidate control-plane software.

## Preliminary direction (not a final ADR)

1. Do not build every subsystem from scratch before evaluating existing control-plane software.
2. Perform a structured Paperclip architecture and security review first because its documented product scope closely overlaps the requested company control plane and it has a permissive MIT license.
3. Compare extension/plugin integration against a fork and a custom implementation.
4. Treat the Knowledge Factory as a separately specified capability with explicit source connectors, indexing, access control, provenance, freshness, retrieval evaluation, and memory lifecycle. Do not equate a vector database with organizational memory.
5. Keep code execution isolated from the control plane. A task manager must not imply unrestricted shell, repository, network, or secret access.
6. Require evidence-backed completion: commits/diffs, test output, review findings, and explicit approval before merge or deployment.

## Research status

| Area | Status |
|---|---|
| User product intent | Captured from project brief and conversation |
| Target repository baseline | Inspected; initially empty |
| Paperclip project scope | Initial public-doc review complete |
| Paperclip license | MIT text inspected |
| Paperclip code architecture | Not yet audited |
| Paperclip security model | Not yet audited |
| LangGraph orchestration fit | Initial official-doc review complete |
| Other frameworks/runtimes | Not yet compared systematically |
| Knowledge Factory requirements | Needs formal specification |
| Final architecture | Not decided |
| Implementation plan | Not approved |

## Evidence sources

- Paperclip README: https://github.com/paperclipai/paperclip/blob/master/README.md
- Paperclip goal/architecture description: https://github.com/paperclipai/paperclip/blob/master/doc/GOAL.md
- Paperclip MIT license: https://github.com/paperclipai/paperclip/blob/master/LICENSE
- LangGraph official overview source: https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/overview.mdx

## Next research tasks

1. Inspect Paperclip's package structure, server boundaries, database schema/migrations, adapter interfaces, plugin API, tests, and deployment docs.
2. Review security-sensitive paths: authentication/authorization, secret injection, tool gateway, workspace isolation, subprocess execution, and audit events.
3. Compare Paperclip extension vs fork vs custom build against a written requirements matrix.
4. Compare execution runtimes for coding tasks, including Claude Code integration, isolation, cancellation, resumability, and evidence capture.
5. Specify the Knowledge Factory independently and evaluate retrieval/graph/memory designs only after data and access requirements are clear.
6. Produce architecture decision records (ADRs) with sources, alternatives, trade-offs, and explicit unresolved assumptions before implementation.
