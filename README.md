# AI Company OS

An evidence-driven project to build an AI-operated company workspace where a human CEO can assign goals and work, AI managers coordinate specialist agents, agents execute real tasks through approved tools, and the system preserves shared organizational knowledge and an auditable history.

## Product direction

The intended system should support:

- A human CEO command center for goals, tasks, decisions, approvals, and reports.
- An organization model with AI managers and specialist agents, configurable by role and project.
- Project planning, task delegation, dependencies, execution tracking, reviews, and evidence-backed completion reports.
- Work against existing software repositories, including code investigation, isolated changes, tests, and pull requests.
- Shared company knowledge, project context, durable memory, and searchable decisions/documents.
- Explicit permissions, budgets, audit trails, and human approval for consequential actions.
- A later Claude Code handoff for independent review, refinement, and ongoing maintenance.

## Engineering principles

1. Research before selecting frameworks or copying existing projects.
2. Record evidence, source links, alternatives, trade-offs, and unresolved questions for material decisions.
3. Inspect the current repository before modifying it; preserve existing work.
4. Prefer proven components where they meet requirements; build custom capabilities only where justified.
5. Treat model output as untrusted until validated by deterministic checks, tests, and review.
6. Use least-privilege credentials, isolated execution environments, and human approval for high-impact actions.
7. Never claim a task, test, deployment, or external action succeeded without verifiable evidence.

## Research and architecture status

Research and proposed architecture are in progress. The `dev` branch now contains pure TypeScript domain cores for Task, ApprovalRequest, ExecutionAttempt and TaskExecutionRun, plus a disposable PostgreSQL 18.7 proof for principal subtype integrity, tenant-safe FKs and RLS. No production API, authentication provider, application database adapter, agent runtime, workflow engine or deployment stack has been selected or implemented. The ADRs remain proposals unless explicitly marked otherwise.

### Research

- [Platform stack evaluation v0.1](docs/research/platform-stack-evaluation-v0.1.md) — API, frontend, authentication, database, contracts and workspace candidates with provisional recommendations.
- [Initial open-source landscape](docs/research/landscape-2026-12-03.md)
- [GitHub project landscape](docs/research/github-project-landscape-2026-12-03.md)
- [Source-code architecture audit](docs/research/source-code-architecture-audit-2026-12-03.md)
- [Execution boundary deep dive](docs/research/execution-boundary-deep-dive-2026-12-03.md)
- [Execution boundary, lease recovery and GitHub authority — deep dive 2](docs/research/execution-boundary-deep-dive-2-2026-12-03.md)
- [Knowledge Factory architecture research](docs/research/knowledge-factory-architecture-research-2026-12-03.md)
- [Knowledge storage and connector options](docs/research/knowledge-storage-and-connectors-2026-12-03.md)
- [Task lease and recovery source audit](docs/research/task-lease-and-recovery-source-audit-2026-12-03.md)
- [OpenHands Agent Canvas execution-boundary review](docs/research/openhands-agent-canvas-execution-boundary-2026-12-03.md)
- [OpenHands runtime source verification](docs/research/openhands-runtime-source-verification-2026-12-03.md)
- [Domain modeling and authorization research](docs/research/domain-modeling-and-authorization-2026-12-03.md)
- [Orchestration engine comparison: LangGraph.js vs Temporal vs DB state machine](docs/research/orchestration-engine-comparison-2026-12-03.md)
- [First executable stack compatibility research](docs/research/first-executable-stack-compatibility-2026-12-03.md)
- [Runtime worker identity model review](docs/research/runtime-worker-identity-model-review-2026-12-03.md)
- [Worker credential protocol comparison](docs/research/worker-credential-protocol-comparison-2026-12-03.md)

### Architecture model
- [Database schema blueprint v0.1 — first coding workflow](docs/architecture/database-schema-blueprint-v0.1.md)
- [Identity and authorization implementation contract v1](docs/architecture/identity-and-authorization-implementation-contract-v1.md)
- [Domain state-transition and concurrency test contract v1](docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md)
- [Task domain core v0.1 implementation record](docs/implementation/task-domain-core-v0.1.md)
- [PostgreSQL principal and tenant proof v0.1](docs/implementation/postgresql-principal-tenant-proof-v0.1.md)
- [Tenant PostgreSQL transaction helper v0.1](docs/implementation/tenant-postgresql-transaction-helper-v0.1.md)
- [Approval domain core v0.1 implementation record](docs/implementation/approval-domain-core-v0.1.md)
- [Execution attempt domain core v0.1 implementation record](docs/implementation/execution-attempt-domain-core-v0.1.md)
- [TaskExecutionRun domain core v0.1 implementation record](docs/implementation/task-execution-run-domain-core-v0.1.md)
- [WorkerInstance alternative-model PostgreSQL proof v0.1](docs/implementation/worker-instance-alternative-model-proof-v0.1.md)
- [WorkerInstance domain core v0.1 — experimental alternative](docs/implementation/worker-instance-domain-core-v0.1.md)
- [Worker tool-action authorization core v0.1 — experimental policy evaluator](docs/implementation/worker-authorization-domain-core-v0.1.md)
- [Authorization transaction proof v0.1](docs/implementation/authorization-transaction-proof-v0.1.md)

- [Reliable event delivery and idempotency contract v1](docs/architecture/reliable-event-delivery-and-idempotency-contract-v1.md)

- [Company OS domain model v1](docs/architecture/domain-model-v1.md)
- [Logical entity relationship model v1](docs/architecture/logical-entity-relationship-model-v1.md)
- [Authorization matrix v1](docs/architecture/authorization-matrix-v1.md)
- [PostgreSQL tenant isolation and RLS contract v1](docs/architecture/postgresql-tenant-isolation-rls-contract-v1.md)
- [PostgreSQL application access contract v1](docs/architecture/postgresql-application-access-contract-v1.md)
- [Atomic execution claim and generation-fencing contract v1](docs/architecture/atomic-execution-claim-and-generation-fencing-contract-v1.md)
- [Knowledge connector contract v1](docs/architecture/knowledge-connector-contract-v1.md)
- [Control-plane and execution API contracts v1](docs/architecture/control-plane-execution-api-contract-v1.md)
- [Core state machines v1](docs/architecture/state-machines-v1.md)
- [Execution runtime contract v1](docs/architecture/execution-runtime-contract-v1.md)

### Security

- [Initial threat model](docs/security/threat-model-v1-2026-12-03.md)

### Proposed architecture decisions

- [ADR 0001 — Own the control plane; isolate execution](docs/architecture/decisions/0001-own-control-plane-and-separate-execution.md)
- [ADR 0002 — GitHub App credential model](docs/architecture/decisions/0002-github-app-credential-model.md)
- [ADR 0003 — Task ownership and fencing](docs/architecture/decisions/0003-task-ownership-and-fencing.md)
- [ADR 0004 — Hybrid Knowledge Factory](docs/architecture/decisions/0004-hybrid-knowledge-factory.md)
- [ADR 0005 — PostgreSQL-first knowledge store](docs/architecture/decisions/0005-postgres-first-knowledge-store.md)
- [ADR 0006 — Bounded contexts and modular control plane](docs/architecture/decisions/0006-bounded-contexts-and-modular-control-plane.md)
- [ADR 0007 — Separate business workflow authority from agent graph execution](docs/architecture/decisions/0007-separate-business-workflow-and-agent-graph.md)
- [ADR 0008 — PostgreSQL transactional outbox and inbox](docs/architecture/decisions/0008-postgresql-transactional-outbox-and-inbox.md)
- [ADR 0009 — Direct PostgreSQL access and SQL-first schema](docs/architecture/decisions/0009-direct-postgresql-access-and-sql-first-schema.md)
- [ADR 0010 — Runtime worker as WorkerInstance](docs/architecture/decisions/0010-runtime-worker-as-worker-instance.md)

### Product and UX
- [CEO Workspace low-fidelity wireframes v0.1](docs/product/ceo-workspace-wireframes-v0.1.md) — structural layouts for Overview, Task detail, Execution, QA review and Approval detail.
- [CEO Workspace UI/UX blueprint v0.1](docs/product/ceo-workspace-ux-blueprint-v0.1.md) — proposed screen map, roles, interaction states, responsive behavior and acceptance criteria.
- [UI-to-API contract and repository structure gap audit v0.1](docs/architecture/ui-api-contract-and-repository-structure-gap-audit-v0.1.md) — evidence-based implementation gaps, incremental target structure and first API delivery gates.
- [API foundation execution plan v0.1](docs/architecture/api-foundation-execution-plan-v0.1.md) — staged API, identity, Project/Task persistence, security gates and first CEO journey.

## Initial executable prototype

- [Task domain core](src/domain/task.ts) and [tests](test/task.test.mjs)
- [Approval lifecycle core](src/domain/approval.ts) and [tests](test/approval.test.mjs)
- [Execution attempt core](src/domain/execution-attempt.ts) and [tests](test/execution-attempt.test.mjs)
- [Task execution run core](src/domain/task-execution-run.ts) and [tests](test/task-execution-run.test.mjs)
- [WorkerInstance alternative core](src/domain/worker-instance.ts) and [tests](test/worker-instance.test.mjs) (experimental; does not replace the current ExecutionAttempt prototype)
- [Worker tool-action authorization core](src/domain/worker-authorization.ts) and [tests](test/worker-authorization.test.mjs) (experimental; pure policy evaluation only)
- [Atomic approval/budget/action-intent/outbox proof](db/proof/authorization/001-authorization-transaction.sql) with [assertions](db/proof/authorization/003-assertions.sql) and [concurrency runner](scripts/test-authorization-transaction-proof.sh)
- [PostgreSQL principal/tenant proof schema](db/proof/001-principal-tenant-proof.sql), [assertions](db/proof/003-assertions.sql), and [runner](scripts/test-postgres-proof.sh)
- [WorkerInstance alternative schema proof](db/proof/worker-instance/001-worker-instance-model.sql), [assertions](db/proof/worker-instance/003-assertions.sql), and [runner](scripts/test-worker-instance-proof.sh)
- [Tenant transaction helper](src/infrastructure/postgres/tenant-transaction.ts), [unit tests](test/tenant-transaction.test.mjs), and [live PostgreSQL tests](test/postgres/tenant-transaction.integration.test.mjs)
- Exact dependencies pinned in [package.json](package.json) and [package-lock.json](package-lock.json); CI installs with `npm ci`.
- [Domain core GitHub Actions checks](.github/workflows/domain-core.yml)
- Runtime pinned in `.nvmrc`; strict TypeScript settings in `tsconfig.json`.
- Verified by GitHub Actions run #128: `npm ci`, TypeScript strict check, all 142 unit/domain tests, PostgreSQL 18.7 four-kind principal/tenant proof, WorkerInstance alternative-model proof, atomic authorization transaction proof with three concurrency races, and all 6 live tenant-transaction integration tests passed. The two identity models remain competing prototypes; ADR 0010 is still proposed.

## Product scope

- [MVP vertical slice v0.1 — scope and acceptance criteria](docs/product/mvp-vertical-slice-v0.1.md)

## Decision policy

No framework, base repository, runtime, database, or deployment choice is considered approved merely because it appears in an early research note. Final decisions require a documented comparison against product requirements, maintenance status, security model, compatibility, and license.

## Branch policy

- Research, architecture and implementation work happens on `dev`.
- `main` remains the stable branch.
- Changes reach `main` only through a reviewed pull request and explicit CEO approval.


## Engineering research

- [Loop, graph and knowledge engineering research](docs/research/loop-graph-knowledge-engineering-2026-12-03.md)
