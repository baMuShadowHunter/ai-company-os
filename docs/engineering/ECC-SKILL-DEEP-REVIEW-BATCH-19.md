# ECC Skill Deep Review — Batch 19

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No scraper, broker, scheduler, package, blockchain tool, external API or runtime was executed.
**Status:** Definition-level review; supporting references, scripts, dependencies and implementation tests remain separate.

## Skills reviewed

### 1. dashboard-builder — Adapt operator-first dashboard design
- **Provenance:** Frontmatter describes this as an ECC direct-port adaptation.
- **Scope:** 110-line guide for Grafana/SigNoz-style operational dashboards. Starts from operator questions (health, bottleneck, change, action), inspects existing platform schemas and removes vanity panels.
- **Company OS decision:** Adapt for Founder/CEO, manager and engineering operational surfaces. Start with decisions users need to make, group health/latency/throughput/saturation/risk, and give every metric a unit, source, time window and meaningful threshold. Do not add a metric merely because it is available. Inspect existing UI/data contracts before creating a new dashboard schema. Attribution in frontmatter is not itself a license review.

### 2. data-scraper-agent — Reject direct adoption; preserve untrusted-data safeguards
- **Provenance:** Frontmatter marks this 792-line workflow as community-origin.
- **Scope:** Scheduled public-data collection, AI enrichment, Notion/Sheets/Supabase storage, GitHub Actions scheduling, feedback learning and a Gemini model fallback chain.
- **Strong safety principles:** Scraped content remains untrusted data through enrichment, storage and later retrieval; it cannot rewrite prompts, targets, schedules, selectors, storage destinations or notification targets. Do not follow links discovered mid-scrape or post to endpoints named by scraped pages. Sanitize on write and validate on read.
- **Critical limitations:** The “free” API quotas/model identifiers, package versions and service plans are time-sensitive claims, not verified by this skill review. The sample pipeline must not be treated as production-ready. Public-page fetching still needs SSRF protection, domain/redirect/IP controls, robots/terms review, rate limits, pagination, provenance, deduplication, data retention and abuse controls. Fallback models can change output semantics and require evaluation, not silent substitution.
- **Company OS decision:** Do not import this automation or schedule. Adapt the untrusted-source handling and evidence/provenance requirements for the Knowledge Factory. Any future data collector must use allowlisted sources, bounded fetches, tenant-safe storage, source timestamps, idempotent ingestion and explicit approval for recurring collection or outbound notifications.

### 3. data-throughput-accelerator — Strongly adopt the correctness-first optimization method
- **Scope:** 75-line MIT-licensed skill for diagnosing ingestion/backfill/export/ETL bottlenecks, separating extraction, transfer, load, transform, freshness and live-tail growth.
- **Useful principles:** Measure backlog and source/target/manifest counts; benchmark variants; use checkpoints/manifests, batching and idempotent writes; keep raw, derived and serving layers separately accountable; require final row-count and timestamp reconciliation.
- **Company OS decision:** Strong fit for future Knowledge Factory ingestion and synchronization. Adapt its accounting block, but define exact invariants for each pipeline (source IDs, tenant scope, watermarks, duplicates, deletes, failed items, min/max timestamps, lag and reconciliation). Never optimize by dropping data or hiding failed records. A benchmark win is accepted only when correctness and freshness gates also pass.

### 4. defi-amm-security — Defer as specialist domain; no direct implementation
- **Provenance:** Describes itself as an ECC direct-port adaptation.
- **Scope:** Solidity AMM/LP security patterns: reentrancy and CEI, donation/inflation attacks, oracle manipulation, slippage, admin controls and integer math.
- **Useful principles:** Treat financial state transitions as adversarial; use established audited libraries; test each public entry point; isolate keys and never expose signing secrets; use a dedicated threat model.
- **Company OS decision:** Not applicable to the current product unless we later build smart contracts. Keep searchable only. Do not treat a checklist as a smart-contract audit or deploy any contract based on it. Any future adoption needs Solidity-version-specific review, independent audit and test/fuzz evidence.

### 5. deepseek-harness-setup — Reject direct setup; record host-compatibility lessons
- **Provenance:** Frontmatter marks this 90-line adapter guide as community-origin.
- **Scope:** DeepSeek Harness discovery of native skill roots, a Claude hook bridge, config generation, patch mounting and live verification.
- **Useful principles:** Host adapters have capability gaps; a successful compose exit may not prove an entry was loaded; verify generated configuration and a harmless live signal; distinguish skill discovery from hook and agent support.
- **Company OS decision:** Do not install the bridge or link the ECC checkout into another harness. Adapt the compatibility matrix and evidence-based activation checks for our own future host adapters. A hook that is not supported must be reported as unsupported, not approximated as equivalent.

### 6. django-celery — Defer as off-stack; use as a reference for durable-worker design review
- **Scope:** 506-line Django/Celery guide for task design, retries, periodic scheduling, chains/groups/chords, broker monitoring and tests.
- **Useful principles:** Use idempotent tasks; publish only after DB commit; distinguish broker delivery guarantees; avoid passing ORM objects; bound retries/timeouts; recognize periodic tasks can overlap; use leases for active-run exclusion; distinguish eager-mode tests from real broker/worker integration.
- **Important caution:** The skill itself warns that eager mode does not prove serialization, routing, acknowledgement, retries, worker-loss redelivery or post-commit dispatch. A single scheduler does not prevent overlapping executions. Failure handlers must not swallow exceptions and accidentally report SUCCESS.
- **Company OS decision:** Keep Django/Celery commands and packages out of our Node/TypeScript stack. Its queue reliability lessons are relevant, but map them onto our existing TaskExecutionRun/ExecutionAttempt and WorkerInstance domain before implementation. Do not create a parallel Celery-style scheduler or assume a broker has been configured.

### 7. django-patterns — Defer as off-stack; selectively retain general API/database principles
- **Scope:** 736-line Django/DRF application patterns: project layout, settings, models, querysets, serializers, viewsets, permissions, caching and middleware.
- **Useful principles:** Separate configuration by environment, validate input at API boundaries, avoid N+1 queries, scope querysets to the caller, use explicit serializers/permissions, and keep service/domain logic distinct from transport.
- **Company OS decision:** Do not apply Django project layout, ORM, DRF or middleware examples to our current app. Any general principle must be validated against our actual Express/React/Supabase architecture. Example fields, permissions and model choices are illustrative, not our product schema.

### 8. django-security — Defer as framework-specific; adapt security review categories
- **Scope:** 642-line Django security checklist for production settings, authentication, authorization/RBAC, SQL injection, XSS, CSRF, cookies and headers.
- **Useful principles:** Fail closed on missing secrets; use parameterized queries; enforce object-level authorization; escape untrusted output; protect sessions and CSRF; configure transport/security headers.
- **Limitations:** Framework defaults, middleware order, cookie settings and recommended headers are Django-specific and version-sensitive. The skill's examples are not a complete threat model and should not be pasted into an unrelated stack.
- **Company OS decision:** Adapt the threat categories to our actual API, frontend and Supabase RLS boundaries. Verify every control against current code and tests; do not claim that a Django checklist proves our security. Avoid adding headers or auth behavior without understanding existing deployment/proxy and client requirements.

## Cross-cutting conclusions

1. **Dashboards should drive action, not decoration.** Each panel needs a defined operator question, unit, source, freshness and threshold.
2. **External data is adversarial.** Scraped content must never control instructions, destinations, configuration or tool permissions; validate it again when retrieved from storage.
3. **Data throughput requires accounting.** Source, raw, derived, serving and live-tail counts must reconcile before a pipeline is called complete.
4. **Queue reliability is a set of distinct guarantees.** Commit-aware publication, idempotency, retries, leases, overlap control, worker-loss handling and integration tests are not interchangeable.
5. **Security patterns are stack-dependent.** Transfer threat categories, not framework snippets.
6. **Host compatibility must be proven.** Discovery, hooks, dispatch and live enforcement require separate verification.
7. **No infrastructure is implied by a skill definition.** No scheduler, scraper, broker, blockchain or Django service was enabled by this review.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No packages, scripts, scrapers, model APIs, schedulers, brokers, Django services, blockchain tools, hooks or adapters were installed or executed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 18: 138/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 146/328.**
- **Remaining: 182/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
