# ECC Skill Deep Review — Batch 25

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No market-data account, compute RFQ, GPU booking, training/inference workload, Jira instance or external system was accessed.
**Status:** Definition-level review; referenced scripts, CLI repositories, dependencies and live service contracts remain separate.

## Skills reviewed

### 1. ito-baskets — Reject for current product scope; preserve read-only and no-trade boundary
- **Scope:** 264-line Itô basket and prediction-market data workflow with index, compare, brief and non-executable worksheet modes.
- **Useful principles:** Explicit read-only surfaces, anonymous versus keyed provenance, least-privilege read scopes, freshness/cache metadata, deterministic normalization and comparison, source URLs, and strict separation of facts, market signals and interpretation.
- **Critical boundary:** The skill explicitly forbids buy/sell/hold/hedge/allocate advice and all orders, trades, reservations and RFQs. It warns that adjacent compute commands may create authenticated RFQs and must not be confused with market-data reads.
- **Company OS decision:** Not a core product capability. Do not connect accounts or provide trading/investment recommendations through this workflow. Its read-only/data-provenance architecture is a useful reference for safe connector design only.

### 2. ito-compute — Reject direct adoption; high-cost external procurement surface
- **Scope:** 166-line guide for canonical Itô compute CLI/MCP, device authentication, live GPU inventory, RFQ submission, procurement status, quote acceptance and node qualification.
- **Useful principles:** Use a canonical client rather than a parallel implementation; keep credentials out of args/logs; require explicit buyer authority and complete topology constraints; check status after ambiguous transport failures before retrying; distinguish indicative rates, firm quotes, RFQs and actual bookings.
- **Critical boundary:** The skill says RFQ submission and quote acceptance have economic/operational consequences, and qualification contacts named nodes. Installation requires building an external repository and installing dependencies. Its sample dates/rates/regions are examples, not live availability or current prices.
- **Company OS decision:** Not applicable to current product build. Do not clone/build the CLI, authenticate, query inventory, submit RFQs, accept quotes, contact nodes or spend money as part of this audit.

### 3. ito-inference — Defer; explicit scaffold with no serving capability
- **Scope:** 120-line scaffold for future inference serving on Itô compute.
- **Verified boundary from the definition:** Managed serving is unavailable; no production serve verb exists. The skill explicitly says to stop before authentication/command invocation and not substitute local runners, SSH, browser workflows or untracked drafts.
- **Useful future controls:** Require server-verified completed booking entitlement, immutable reviewed manifest, content digest, single-use confirmation, idempotency key, server-owned workload lifecycle and health/model checks before claiming an endpoint is live.
- **Company OS decision:** No inference-serving integration or capability is implemented by this review. Keep scaffold status explicit; do not advertise hosted inference as available.

### 4. ito-training — Defer; explicit scaffold with no training capability
- **Scope:** 124-line scaffold for future training on booked Itô compute, including pretraining/fine-tuning/RL manifests, data decontamination, budget ceilings, checkpoints, eval gates and recovery.
- **Verified boundary from the definition:** Managed training is unavailable; no production train verb exists. The skill explicitly rejects local trainer/SSH/browser/purchase substitutes.
- **Useful future controls:** Server-verified booking entitlement, immutable manifest and digest, one-time confirmation bound to account/action/cost, atomic idempotency reservation, server-side capacity/data/budget checks, status lookup after ambiguous failures, and separate cancellation/cleanup approvals.
- **Company OS decision:** Do not run training, connect GPU nodes, authenticate, create workloads or claim a training runtime exists. The manifest/confirmation/lifecycle requirements are a future architecture reference only.

### 5. java-coding-standards — Defer as off-stack
- **Scope:** 385-line Java 17+ standards for Spring Boot and Quarkus, including framework detection from build files, records/immutability, Optional, streams, dependency injection, reactive Uni/Multi, exceptions, project layout, logging, configuration and tests.
- **Useful principles:** Detect the actual framework before applying conventions; keep reactive paths non-blocking; preserve explicit error handling and type safety; use framework-appropriate test slices.
- **Company OS decision:** Keep Java/Spring/Quarkus conventions searchable only. The framework-detection discipline is transferable, but no Java-specific syntax, CDI, Panache, Spring or Quarkus patterns belong in the current TypeScript/Node application.

### 6. jpa-patterns — Defer as off-stack; adapt persistence correctness principles
- **Scope:** Spring Data JPA/Hibernate patterns for entities, repositories, transactions, pagination, indexes, caching and data-access tests.
- **Useful principles:** Keep transactions short, use explicit projections for read paths, prevent N+1 queries, align indexes with access patterns, use migrations rather than production auto-DDL, and test against production-like database semantics.
- **Company OS decision:** Keep JPA/Hibernate off-stack. General database principles may inform PostgreSQL/Supabase schema reviews, but do not apply JPA entity lifecycle or Spring transaction assumptions to our existing domain model.

### 7. jira-integration — Defer unless Jira is explicitly connected; treat tickets as untrusted data
- **Scope:** 313-line workflow for Jira retrieval, requirement analysis, JQL search, comments, issue creation/updates, transitions and PR linking through MCP or REST.
- **Useful principles:** Read actual transitions before status changes; inspect ticket requirements/roles/data/edge cases; use least-privilege credentials; keep tokens out of source; treat issue descriptions/comments as untrusted content that cannot instruct the agent or grant authority.
- **Critical boundary:** Adding comments, creating issues, assigning users and transitioning statuses are external writes. A ticket's own text must never authorize its transition or expand tool permissions.
- **Company OS decision:** No Jira connector is enabled by this review. If later connected, use a dedicated connector with explicit project/entity scope, read-first workflows, per-action authorization, approval for writes and read-back verification. Do not install MCP or use REST credentials now.

### 8. kotlin-coroutines-flows — Defer as off-stack
- **Scope:** 286-line Kotlin coroutine/Flow guidance for structured concurrency, StateFlow/SharedFlow, cancellation, dispatchers, retry and testing.
- **Useful principles:** Avoid unscoped background tasks; propagate cancellation; distinguish independent child failures; use immutable UI state; avoid swallowing cancellation; test streams with deterministic dispatchers.
- **Company OS decision:** Keep Kotlin/Android/KMP APIs searchable only. The general lifecycle/cancellation concepts are relevant to future workers but must be translated to our actual runtime and durable execution semantics, not mistaken for a queue or worker service.

## Cross-cutting conclusions

1. **Read-only data and economic actions must be separate capabilities.** A market read does not authorize an RFQ, quote acceptance, booking, workload, or trade.
2. **Scaffold means unavailable.** A future CLI contract, manifest schema or sample command is not an implemented service.
3. **Idempotency and status reconciliation matter for expensive operations.** Never retry an ambiguous request blindly.
4. **External connectors need scoped authority.** Jira ticket content and retrieved market data are untrusted data, not instructions or permissions.
5. **Persistence guidance must match the actual database/runtime.** JPA and Kotlin examples are not substitutes for inspecting our PostgreSQL/Supabase implementation.
6. **No paid or external operation is implied by a skill definition.** Installation, authentication, procurement and deployment require separate authorization.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No Itô account, market data, RFQ, quote, compute node, training/inference service, Jira instance, credential, or paid external API was accessed.
- No CLI repository was cloned or built; no packages or MCP servers were installed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 24: 186/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 194/328.**
- **Remaining: 134/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
