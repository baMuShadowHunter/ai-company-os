# ECC Skill Deep Review — Batch 16

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned upstream ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight additional complete skill definitions. No MCP server, database, hook, script, package or external service was installed or executed.  
**Status:** Definition-level review; supporting assets and implementation remain separate.

## Skills reviewed

### 1. `code-tour` — Adapt selectively
- Creates persona-specific CodeTour `.tour` artifacts with verified file/line/selection anchors and a coherent narrative (orientation → execution path → gotcha → next action).
- Correctly emphasizes that a PR tour's `ref` must point to the PR branch when steps reference newly added files; guessed line anchors are prohibited.
- **Company OS decision:** Useful for reusable technical onboarding and PR walkthroughs when a guided editor artifact is requested. Do not create tours for every task or substitute them for source-backed architecture docs. Validate paths, line ranges and the exact target ref before writing.

### 2. `codebase-onboarding` — Adapt
- Uses bounded reconnaissance of manifests, framework configs, entry points, directory structure, CI and tests; then maps architecture, one request lifecycle, conventions and common tasks.
- Requires unknowns to be stated rather than guessed and advises selective reading instead of scanning every file.
- Its second output is a starter `CLAUDE.md`, which is a Claude-specific artifact.
- **Company OS decision:** Adopt the evidence-first reconnaissance and concise onboarding guide. Preserve the repository's existing canonical docs and instruction files; do not generate or overwrite `CLAUDE.md` unless explicitly requested. Do not copy illustrative stack examples as project facts.

### 3. `codehealth-mcp` — Defer; no third-party service assumed
- **Provenance:** Marked `origin: community`; points to CodeScene's external MCP server and requires a user-supplied access token.
- Offers structural maintainability analysis before/after changes and says missing MCP results must be reported as skipped rather than fabricated.
- The numeric score bands and example score improvement are vendor/workflow claims, not universal quality metrics or independently verified evidence.
- **Company OS decision:** Keep as an optional reference only. Do not install the MCP, send repository paths/code to a third party, store a token or make a score a release gate without explicit approval, privacy review, verified tool availability and product-specific calibration. Existing tests/lint/typecheck and independent review remain primary evidence.

### 4. `clickhouse-io` — Defer as off-stack
- Covers ClickHouse MergeTree variants, analytical query patterns, materialized views, batch ingestion, performance monitoring, ETL and PostgreSQL notification-based CDC.
- **Company OS decision:** Keep searchable for a future analytical data warehouse. The current product's PostgreSQL/Supabase architecture is not a reason to introduce ClickHouse. Examples are starting points, not production-ready CDC/reliability contracts: ingestion needs checkpoints, replay/idempotency, schema evolution, backpressure, monitoring and reconciliation. ClickHouse-specific ordering, deduplication and query advice must be checked against the deployed version and workload.

### 5. `click-path-audit` — Adapt; high relevance to UI QA
- **Provenance:** Marked `origin: community`; the skill's self-reported bug-count anecdote is not independently verified.
- Traces each user-facing handler in execution order, maps state-store writes/resets, detects sequential undo, async races, stale closures, missing state transitions, dead conditions and effect interference, then checks the final UI state against the control's promise.
- **Company OS decision:** Adopt this as a targeted UI interaction audit method for important workflows. Pair handler/state tracing with browser interaction, accessibility and regression tests. Audit only the requested page/store or release-critical flows; do not claim a full-app audit or parallel agent run without evidence.

### 6. `coding-standards` — Adapt selectively; do not copy blanket rules
- Provides cross-project naming, readability, KISS/DRY/YAGNI, TypeScript/JavaScript, React, API, validation, file organization, documentation, performance, testing and code-smell examples.
- It explicitly positions itself as a shared baseline and delegates framework-specific work to narrower skills.
- **Company OS decision:** Use the principles as a lightweight review checklist, subordinate to the actual repo's lint, TypeScript config, established conventions and domain invariants. Several examples are context-dependent, not universal mandates: immutable updates are not a prohibition on all local mutation; `Promise.all` is only safe for independent operations within rate/concurrency budgets; `useMemo`/callbacks should be justified; generic error replacement can lose useful cause/context; Next.js/Supabase examples do not establish our runtime. Avoid enforcing arbitrary function-length/nesting limits as correctness gates.

### 7. `config-gc` — Adapt human-in-the-loop lifecycle; reject autonomous cleanup
- Audits Claude configuration surfaces for stale/redundant skills, memory, hooks, permissions, MCP servers, jobs and caches.
- Strong safeguards: age is only a signal; present evidence per item; confirm one by one; prefer reversible soft-delete; preserve an audit/undo log; never bulk-delete autonomously.
- **Company OS decision:** Adapt the review/retention/undo principles for a future Skill Registry and integration catalogue. Do not inspect or modify the user's local Claude configuration from this repo task. Never delete, disable, revoke or prune a skill/permission/integration without explicit authorization and a recoverable audit trail.

### 8. `config-health` — Adapt observability principle; reject Claude hook implementation
- **Scope:** 265-line Claude-only configuration monitor. It checks hook script references, rule references and rule-fire staleness; default SessionStart mode warns without blocking, while per-tool PreToolUse mode is optional and has measured recurring overhead.
- A strong principle is to report what was not judged: unresolved placeholders, unparsable commands, nested shell depth and unreadable settings are visible unknowns, not silently treated as healthy.
- The skill carefully distinguishes plugin/project/user roots and warns that standalone installs can create false negatives or misleading missing-path reports.
- **Company OS decision:** Adapt explicit coverage/unknown reporting for our own runtime health checks. Do not install its Python modules or Claude-specific hooks, and do not run an expensive configuration audit before every tool call without evidence that the per-call check adds value.

## Cross-cutting conclusions

1. **User-visible UI correctness is an end-state property.** Trace state transitions and side effects, then verify that the final screen matches what the control promises.
2. **Repository onboarding should be evidence-led and scoped.** Inspect manifests, real imports, configs, tests and request paths; state unknowns rather than copying illustrative defaults.
3. **Quality scores are not correctness proof.** Third-party maintainability scores require privacy approval and calibration; tests, security review and real behaviour remain distinct.
4. **Do not add infrastructure because a skill describes it.** ClickHouse, CodeScene MCP and Claude hook monitors are not current product capabilities.
5. **Unknown must remain visible.** Unparsed hooks, missing baselines, unavailable tools and skipped checks must not be reported as healthy.
6. **Cleanup is a privileged mutation.** Use evidence, per-item approval, soft-delete and undo/audit trails; no autonomous deletion.
7. **Standards are subordinate to the real stack.** Avoid generic rules that conflict with concurrency, error provenance, performance or the existing codebase.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No CodeScene MCP, ClickHouse database, config monitor, hooks, packages, third-party services or local configuration was installed/used.
- No ECC source code or skill text was copied into product code.
- No product code, database, credentials, GitHub PR state, production configuration or deployment was changed by this review.

## Progress

- Previous checkpoint: 114/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 122/328.**
- **Remaining: 206/328.**
- Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, runtime activation and first-party implementation remain separate audit work.
