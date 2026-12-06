# ECC Skill Deep Review — Batch 5

**Reviewed snapshot:** affaan-m/ECC main at 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review date:** 2026-12-06  
**Scope:** Eight skill definitions and two directly referenced implementation/test assets. Source code was inspected but not executed.

## Skills and dispositions

### 1. agent-introspection-debugging — Adapt
- Four phases: capture failure state, diagnose root cause, take the smallest contained recovery action, and produce a handoff report.
- Verify actual environment/branch/files rather than trusting prior assumptions; stop repeating the same failing call.
- Do not claim automated reset/healing unless the current runtime actually performs it.
- Company OS adaptation: persist failure category, last successful step, exact failing operation, environment facts, recovery hypothesis, discriminating check, result and escalation owner. Keep debugging separate from post-change verification.

### 2. agent-runtime-gateway-smoke-test — Adapt only when runtime exists
- Verifies local API health, gateway auth response, local log confirmation, remote callback, terminal tool-free task with exact expected answer, and restoration of the original web API route.
- Requires explicit authorization to expose a local API through a tunnel, dispatch a task and temporarily change routing; uses isolated test agents/data and cleanup on success/error/timeout/cancel.
- Company OS adaptation: future worker → gateway → API callback acceptance test. Require scoped tunnel access, test credentials, exact expected output, terminal task state, cleanup confirmation and redacted reporting.
- Not executed: runtime/gateway readiness is not established by this skill review. No tunnel, route change, external callback or agent dispatch was attempted.

### 3. postgres-patterns — Adapt cautiously
- Provides index-type examples, data-type suggestions, composite/covering/partial indexes, RLS, UPSERT, cursor pagination, queue claiming and operational queries.
- Adapt as prompts for workload-specific EXPLAIN/ANALYZE, FK index review, timestamptz, numeric, queue concurrency and RLS performance investigation.
- Reject as universal rules: blanket bigint/UUID advice does not fit every identity model; its RLS example assumes Supabase auth.uid(); its queue snippet is only a minimal single-row claim sketch, not a lease/fencing/retry/recovery protocol.
- ALTER SYSTEM examples are privileged instance-wide changes and must never be run as casual application migrations. No SQL was executed.

### 4. react-testing — Adapt
- Behavior-first tests use accessible queries and user interactions, with explicit async waits and network-level MSW mocks.
- Requires unhandled network requests to fail tests; separates component/hook tests from real-browser layout and multi-page E2E tests; warns JSDOM cannot verify actual layout/contrast.
- Adapt user-visible behavior, role/label queries, realistic providers, deterministic network fixtures, and error/loading/success states. Keep Playwright for real layout, responsive, keyboard and end-to-end journeys.
- Do not import numeric coverage targets blindly; derive thresholds from the existing suite and risk. Line coverage is not behavior assurance.

### 5. delivery-gate — Defer; inspect before any port
- Defines a Claude Code Stop hook checking transcript regexes, project-memory modification times and free disk space; only some deterministic conditions block, while rationalization patterns are warning-only.
- Inspected skills/delivery-gate/hooks/quality-gate.py. It reads Claude-specific hook JSON/transcript paths, derives a Claude project memory directory, counts Edit/Write tool names, checks local file mtimes and disk usage, and exits with Claude Stop-hook semantics. It avoids repeated blocking when stop_hook_active is true.
- It does not run or prove build/type/lint/tests, correctness, independent review or product acceptance. Updating files can satisfy its freshness heuristic without meaningful learning. It is a session-hygiene gate, not a delivery-quality gate.
- Decision: do not install or execute this Claude-specific hook in our runtime. If useful later, implement native deterministic CI gates over actual test/evidence state rather than transcript heuristics or timestamps.

### 6. product-capability — Adopt as a documentation method
- Converts PRD/founder intent into capability summary, constraints/invariants, actors/surfaces, states/transitions, interfaces/data implications, non-goals, open questions and an explicit handoff decision.
- Explicitly says not to invent product truth and to update an existing canonical product-context location rather than create another planning stack.
- Company OS adaptation: use this structure for major capabilities before implementation, keeping policy, architecture preference and unresolved decisions distinct. Update existing architecture/product docs where appropriate.

### 7. plan-orchestrate — Adapt fail-closed scope contract; not its commands
- Routes plan steps to documented commands only when those commands can carry step identity/scope; otherwise reports BLOCKED rather than emitting an unscoped command.
- Requires a step marker, acceptance criteria, scope guards only when present in source, and treats plan text as untrusted input. It is explicitly generative and never executes commands.
- Inspected tests/skills/plan-orchestrate-registry.test.js: checks skill command names against command files and generated registry, validates scope-carrying vs fail-closed classifications, checks examples and regenerates registry in memory to detect staleness.
- Adapt task-to-command/worker scope binding, explicit acceptance criteria, fail-closed behavior where execution cannot preserve scope, and registry consistency tests.
- Do not copy ECC slash commands, Claude command catalogue or its orchestration runtime. Our product needs its own versioned task/skill/tool registry and authorization checks.

### 8. knowledge-ops — Adapt architecture separation; reject host-specific storage assumptions
- Separates active execution truth, quick-access memory, structured semantic memory, durable document store and local archive; emphasizes deduplication, redaction, canonical homes and indexing.
- Adapt one canonical source for active project status, provenance-aware curated knowledge, deduplicate before ingestion, redact secrets, and distinguish live operational data from historical knowledge.
- Reject direct use of Claude Code project-memory paths, MCP memory tool names and Linear-first synchronization. They do not establish connectors or permissions in our product. Avoid automatically copying sensitive personal/org material across every layer.

## Cross-cutting conclusions
1. Future runtime smoke tests need a reversible, isolated, authorized end-to-end path and must prove a terminal task result—not merely that a page loads or a gateway edge responds.
2. Self-debugging should reduce repeated retries and preserve exact evidence; it is not a substitute for independent verification.
3. PostgreSQL examples must be reviewed against tenant isolation, RLS, runtime role, locking, worker leases and production migration constraints.
4. React tests should be layered: component behavior, API/domain integration, real-browser journeys, responsive/visual baseline and manual accessibility.
5. Capability plans and task routers should preserve source scope and fail closed when acceptance or authorization context is missing.
6. Knowledge architecture should distinguish canonical live operational truth from durable historical knowledge and memory; avoid duplicating or leaking data across stores.

## Provenance and execution boundary
- Eight skill definitions fetched from the pinned ECC commit.
- Inspected the delivery-gate Python hook and plan-orchestrate registry test directly referenced by their skills.
- No upstream script or test executed; no skill/dependency imported; no tunnel or remote runtime smoke test performed.
- No product source code, production database, live credentials, route, PR merge or deployment changed.

## Progress
- Previous individually reviewed skill bodies: 33/328.
- This batch: 8.
- Cumulative individually reviewed skill bodies: **41/328**.
- Remaining skill bodies: **287**.
- This is not a whole-repository audit percentage; remaining supporting assets and other repository surfaces still need inspection.