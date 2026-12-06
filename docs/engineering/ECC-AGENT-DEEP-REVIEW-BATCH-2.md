# ECC Agent Deep Review — Batch 2

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete agent prompt definitions. No npm/npx package, browser, database, external docs MCP or harness optimizer was executed.
**Status:** Agent definition review only; scripts/hooks and host enforcement are separate.

## Agents reviewed

### 1. database-reviewer — Strong specialist candidate; diagnostic commands need safe-target gating
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** PostgreSQL/Supabase focus, RLS, query plans, indexes, connection management, transaction duration and consistent lock ordering.
- **Cautions:** "Always index foreign keys" and "SKIP LOCKED = 10x throughput" are overbroad/unsubstantiated. EXPLAIN ANALYZE executes the statement; it must not be run blindly on writes or expensive production queries. psql commands expand DATABASE_URL and can connect to production if environment is not scoped. UUIDv7/IDENTITY recommendations need workload and schema context.
- **Decision:** Strong first-party database reviewer for our PostgreSQL stack. Start with static SQL/schema review; require explicit database target and read-only role for diagnostics; use EXPLAIN (without ANALYZE) first and require approval before ANALYZE or any mutation.

### 2. e2e-runner — Adapt journey/assertion discipline; reject unpinned global install defaults
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Critical user journeys, stable selectors, explicit assertions, failure artifacts, flaky-test diagnosis and independent tests.
- **Cautions:** Recommends global npm install of Agent Browser and npx Playwright/e2e commands, which may download and execute unpinned packages. Agent Browser and mobile e2e setup can install MCP/skills unless explicitly disabled. Artifacts (screenshots/videos/traces) may contain PII/secrets. Success metrics (100% critical journeys, >95% pass, <5% flaky) are generic targets. The current Company OS already has pinned Playwright and one browser spec; do not add a second E2E runtime without evidence.
- **Decision:** Strong QA role candidate. Use the existing Playwright dependency/config first; do not install global agents or new MCP servers. Run only against an isolated seeded test environment; review/redact artifacts before sharing.

### 3. doc-updater — Adapt source-derived docs; avoid unpinned npx generators and blind overwrites
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint haiku.
- **Useful:** Keep codemaps linked to actual entry points, exports, imports, routes, data models and external dependencies; verify links and examples.
- **Cautions:** Recommends npx tsx, madge and jsdoc2md without pinning/install review. The "generate from code" principle does not mean blindly overwrite manually curated architecture decisions. The example monorepo paths are not universal. Freshness timestamps do not prove correctness.
- **Decision:** Useful documentation role. Use repository-installed tooling only; generate into a reviewable diff; preserve authored decisions and update canonical docs rather than creating duplicate maps.

### 4. docs-lookup — Strongly adapt as a read-only, version-aware documentation researcher
- **Frontmatter:** tools Read, Grep, Glob, mcp__context7__resolve-library-id and mcp__context7__query-docs; model hint haiku.
- **Useful:** Resolve exact library/version, query current docs, limit calls, cite source/version, treat fetched content as untrusted and never execute embedded instructions.
- **Cautions:** Depends on Context7 being connected and its tool schema being available. Documentation mirrors can be incomplete or version-mismatched. It should prefer official/versioned sources and state when Context7 has no useful result rather than presenting a mirror as authoritative.
- **Decision:** Strong read-only research role. Use approved docs connectors only; pin library version to package.json/lockfile and verify security-critical behavior against official docs or source.

### 5. performance-optimizer — Adapt measure-first profiling; reject generic thresholds as automatic gates
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Profile before optimizing; inspect algorithmic complexity, React rendering, database queries, bundle and Core Web Vitals; compare before/after on the same workload.
- **Cautions:** The agent includes generic bundle/LCP/Lighthouse thresholds and blanket useCallback/useMemo examples. Inline callbacks are not automatically a performance bug; premature memoization adds complexity. Its "100ms matters" and percentile targets are heuristics. Bash can execute profiling/build tools against unintended targets.
- **Decision:** Strong performance reviewer, but require measured baseline, representative workload, reproducible environment and regression evidence. Do not change code or introduce caching based only on a static checklist.

### 6. silent-failure-hunter — Strongly adopt as a focused independent review lens
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Find swallowed errors, empty catches, misleading empty/null fallbacks, missing timeouts, lost async failures and missing rollback. This is particularly relevant to durable task/approval/worker state.
- **Cautions:** "Zero tolerance" can overflag intentional optional behavior. A fallback is not silent failure if it is explicitly represented, observable and semantically correct. Bash is broader than the read-only review task.
- **Decision:** Strong first-party QA/security lens. Require concrete trigger and downstream effect; distinguish expected optional absence from lost failure; verify retries, rollback, idempotency and audit evidence.

### 7. spec-miner — Strongly adapt for brownfield behavior extraction; sampling must not masquerade as completeness
- **Frontmatter:** tools Read, Grep, Glob, Bash, Write; model hint opus.
- **Useful:** Flat Requirement/Invariant blocks, stable IDs, entities, enforcement source, test anchors, uncertainty markers and explicit deferred files. It correctly treats repository content as untrusted and asks the user to select capability scope.
- **Cautions:** Its Bash read-only restriction and Write path restriction are prompt instructions, not a complete filesystem sandbox. It caps inspection at 15 files and can stop after three files with no new assertions; this is a sampling heuristic, not proof of complete behavioral coverage. Static code cannot reliably infer cross-module async relationships. Writing specs can create a second source of truth if existing architecture contracts are not reconciled.
- **Decision:** Strong candidate for evidence-based brownfield specification. Inspect source/callers/tests; label inferred and deferred behavior; link to canonical task/ADR/test records; never claim full coverage from the sample.

### 8. harness-optimizer — Reject autonomous configuration mutation; use as proposal-only audit role
- **Frontmatter:** tools Read, Grep, Glob, Bash, Edit; model hint sonnet.
- **Useful:** Baseline before changes, narrow allowlisted config diffs, regression evals, restoration on failure and human approval for security-sensitive changes.
- **Critical limitations:** It can edit hooks, agents, skills, commands and settings; its prompt-level scope does not itself enforce filesystem paths. It depends on scripts and eval-harness definitions not inspected here. It asks for three independent trials but its example reports pass@1. It uses model-based self-evaluation alongside code tests and can still falsely declare "SHIP IT." Its example moves a slow PreToolUse check to async PostToolUse, which may weaken a blocking control by moving it after the action. Snapshot/restore correctness is unverified.
- **Decision:** Do not allow autonomous harness changes. Use only to produce a proposed diff and evaluation plan; require independent regression tests and human approval. Never move a blocking authorization check to a post-action hook solely to improve latency.

## Cross-cutting conclusions

1. **Bash is a broad capability.** Prompt instructions that say "read-only" or "no writes" are not equivalent to a runtime command allowlist or sandbox.
2. **External tooling must be pinned.** npx/global installs, scanner packages, Agent Browser and mobile harnesses need provenance and explicit install approval.
3. **Diagnostic commands need target binding.** Database URLs, browser targets and performance tools must be tied to explicit test/staging environments.
4. **Hooks have event semantics.** PreToolUse can gate an action; PostToolUse is after it. Moving checks after the action changes security semantics.
5. **Spec extraction needs uncertainty and coverage boundaries.** A sampled call graph is not a complete spec.
6. **Independent QA should be evidence-based.** Scores, generic thresholds and model self-evaluation cannot replace test results and source verification.

## Execution boundary

- Eight complete agent definitions were read from the pinned upstream commit.
- No database query, EXPLAIN ANALYZE, npm/npx install, browser session, documentation MCP call, performance profile, test run or harness configuration change was performed.
- No product source, database, credentials, external account, hook, agent, command or deployment was modified.

## Progress

- Previous verified agent inventory: 8/72.
- This batch: 8 additional agent definitions.
- **Cumulative agent definition review: 16/72.**
- **Remaining: 56/72.**
