# ECC Skill Deep Review — Batch 4

**Reviewed snapshot:** `affaan-m/ECC` `main` at `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review date:** 2026-12-06  
**Scope:** Eight complete skill entry-point definitions plus the two PostgreSQL SQL examples directly referenced by the database-migrations skill. This is a targeted content review, not an all-assets or whole-repository audit.

## Skills reviewed

### 1. `team-agent-orchestration`
- Defines work cards with a single owner, bounded scope, state, evidence and an explicit merge gate.
- Kanban transitions have exit criteria; Ready requires an owner and branch/worktree, Review requires tests/diff/risk checks, and Merged requires actual integration.
- Calls out agent-soup, invisible work, board-theater and overlapping writes as failure modes.
- **Adapt:** use the work-card contract and evidence/merge-gate model in the Company OS manager → specialist lifecycle. Keep branch/worktree isolation explicit and ensure a single integrator owns integration.
- **Do not copy literally:** its JSON sample and external harness modes (tmux/Zellij/dmux/desktop orchestrators) are examples, not our current execution runtime. A visual board alone is not proof of execution.

### 2. `browser-qa`
- Uses a read-only-by-default browser safety boundary; mutating journeys require explicit opt-in and staging/preview, test credentials, and redaction before artifacts are saved.
- Separates smoke, interaction, visual regression and accessibility phases.
- No visual baseline means INCONCLUSIVE, not PASS. Automated axe checks cover only part of WCAG; keyboard and screen-reader review remain necessary.
- **Adapt:** strengthen our browser QA reports with environment, mutation scope, baseline presence, console/network results, responsive breakpoints, accessibility automation and manual checks. Treat missing baselines or unavailable checks as inconclusive/skipped.
- **Do not copy literally:** its generic Core Web Vitals thresholds and three-breakpoint recipe are not universal release gates; set targets from our product's performance budget and supported device matrix.

### 3. `database-migrations`
- Advocates immutable production migrations, forward-only production evolution, separation of schema changes from data backfills, bounded lock waits, production-sized testing and expand/contract for renames.
- Correctly emphasizes that avoiding a table rewrite does not mean avoiding locks: PostgreSQL `ADD COLUMN` still needs an `ACCESS EXCLUSIVE` lock. Volatile defaults can rewrite the table; non-volatile defaults have different behavior.
- Expand/contract guidance explicitly drains old-only writers before backfill, performs reconciliation using current row values, validates parity while dual writes continue, and delays contract until old readers/writers are drained.
- Inspected `skills/database-migrations/examples/postgres-add-column.sql`: temporary-table self-checks verify lock mode, filenode rewrite behavior, constant defaults, NOT NULL failure and volatile-default rewrite.
- Inspected `skills/database-migrations/examples/postgres-column-rename.sql`: deterministic fixture demonstrates stale-value failure when backfill precedes draining old-only writers, then verifies `IS DISTINCT FROM` reconciliation and idempotent reruns.
- **Adapt:** retain migration immutability, lock/time-out review, real PostgreSQL migration proofs, explicit migration ordering/prerequisites, bounded backfills and recovery planning.
- **Caution:** the skill's sample transactional `DO` loop with `COMMIT` is not a universal safe backfill template; transaction-control legality depends on invocation/context. Review every SQL pattern against the actual PostgreSQL version and migration runner. Do not execute upstream examples against any product or production database.

### 4. `api-design`
- Covers resource naming, HTTP method/status semantics, validation, structured errors, pagination, filtering, versioning, rate limiting and API documentation.
- Cursor pagination is more stable for large/changing collections; offset pagination is useful for smaller admin views and page-number UX.
- **Adapt:** use as a review checklist, especially explicit error contracts, bounded pagination, input validation, rate limits, and no internal error leakage. For our CEO inbox, preserve deterministic ordering and parameterized LIMIT/OFFSET; tests must verify placeholder binding and pagination boundaries.
- **Do not copy literally:** sample code is Next.js, Django and Go; our application uses Fastify/Node and PostgreSQL. Example role/ownership checks are not sufficient for our tenant-scoped, permission-revocation-safe authorization model. Existing route conventions and API contracts take precedence over generic pluralization rules.

### 5. `architecture-decision-records`
- Proposes numbered ADRs with context, decision, alternatives, consequences and lifecycle status.
- Its workflow explicitly says to ask before initializing a new ADR directory and to obtain approval before writing a decision record; implicit decision signals should only prompt a suggestion.
- **Adapt:** record material accepted architecture decisions with alternatives, consequences, risks and supersession links; keep proposed decisions distinct from accepted ones.
- **Do not do:** do not create a parallel ADR structure without checking existing architecture decision documentation and repository conventions. This review itself does not authorize a new architectural decision or directory.

### 6. `e2e-testing`
- Recommends stable Playwright fixtures, explicit locators, state-based waits, retry/flake diagnosis, failure screenshots/traces and clear CI artifacts.
- Warns against arbitrary sleeps and notes that retries/quarantine can hide flakiness if not tracked.
- **Adapt:** preserve deterministic browser journeys, trace/screenshot artifacts on failure, targeted waits, and explicit failed/skipped/flaky counts. Require a linked issue and expiry/owner for quarantined tests.
- **Do not copy literally:** the sample config uses a generic app port, four browser projects and `networkidle`; our actual Vite/Fastify environment, browser support and request patterns determine configuration. Do not add browser projects or wait conditions without need.

### 7. `project-flow-ops`
- Describes GitHub as public status and Linear as internal execution truth; recommends triaging PRs using full diff, review comments, CI and linked issues.
- Classifies work as merge, port/rebuild, close or park; warns not to mirror every GitHub issue into Linear.
- **Adapt:** the PR triage discipline and explicit classification/rationale. Our GitHub repository and engineering master record are currently the authoritative project tracking surface.
- **Defer:** no Linear connector or approved Linear operating model is evidenced. Do not invent or create Linear tasks, and do not make GitHub/Linear dual-source-of-truth claims.

### 8. `team-builder`
- Discovers agent personas dynamically from the Claude CLI and Markdown files, groups by domain, limits selection to five, dispatches independent work and synthesizes agreement/conflict.
- **Adapt:** dynamic capability discovery, bounded specialist team size, explicit specialist outputs, and synthesis of agreement/conflict as product design concepts.
- **Reject as a direct implementation:** it assumes `claude agents`, Claude-specific Agent tool dispatch and Claude filesystem conventions. Those commands/tools are not our product runtime and must not be invoked or represented as available. Our future registry must be first-party, tenant-aware, permission-scoped and runtime-neutral.

## Cross-cutting conclusions

1. The strongest reusable idea is not “spawn more agents”; it is bounded ownership, work-item scope, evidence, independent review and explicit integration gates.
2. Browser QA must report INCONCLUSIVE when visual baselines or required environments are missing. Automated accessibility results are not a complete accessibility verdict.
3. Migration safety must reason about locks, concurrent old/new writers, backfill ordering, parity and rollback/reconciliation—not merely whether SQL applies to an empty test database.
4. Generic API conventions cannot override the product's server-side authorization, tenant isolation, immutable approvals and existing contract.
5. Claude-specific commands and Linear workflows are host/provider assumptions, not portable product capabilities.

## Provenance and execution boundary

- All eight skill definitions were fetched from the pinned ECC commit above.
- The two referenced PostgreSQL example SQL files were read, not executed.
- No ECC code, skill text, dependency or installer was imported or run.
- No product source code, database, production configuration, PR merge or deployment was changed in this review batch.
- Detailed adopt/adapt/reject decisions are specific to this repository's Node/Fastify/React/PostgreSQL architecture and existing CEO approval gates.

## Progress

- Previous individually reviewed skill bodies: 25/328.
- This batch: 8.
- Cumulative individually reviewed skill bodies: **33/328**.
- Remaining skill bodies: **295**.
- Supporting assets, agents, rules, hooks, adapters, installers, dependencies and tests still require broader audit; 33/328 is not a whole-repository audit percentage.
