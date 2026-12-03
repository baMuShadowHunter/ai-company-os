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

## Current status

- Repository initialized on `main`.
- Initial repository inspection found no existing source files; the repository was empty at the start of this work.
- Architecture and implementation choices are not yet finalized.
- See [`docs/research/landscape-2026-12-03.md`](docs/research/landscape-2026-12-03.md) for the first open-source landscape review.

## Decision policy

No framework, base repository, runtime, database, or deployment choice is considered approved merely because it appears in an early research note. Final decisions require a documented comparison against the product requirements, maintenance status, security model, compatibility, and license.
