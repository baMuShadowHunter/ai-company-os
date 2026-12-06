# ECC Skill Deep Review — Batch 31

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No Perl tools, linter hooks, container builder, provider cache, ranking service, project or external account was installed, invoked or modified.
**Status:** Definition-level review; referenced executable code, tests, external project docs and runtime integration remain separate.

## Skills reviewed

### 1. perl-patterns — Defer as off-stack
- **Provenance:** ECC-origin.
- **Scope:** 506-line modern Perl 5.36+ conventions for signatures, Moo, context, regexes, file I/O, module layout, tooling and dependencies.
- **Useful principles:** Explicit argument contracts, named regex captures, safe three-argument file open, bounded module responsibilities, checked I/O, and choosing syntax based on actual runtime version.
- **Limitations:** Perl 5.36/5.38/5.40 features differ; Moo/CPAN and Carton are not current stack dependencies. The sample connection helper and regex/email examples are illustrative, not universal production implementations.
- **Company OS decision:** Keep Perl-specific patterns searchable only. No Perl runtime, CPAN dependencies or code changes. General safe-I/O and explicit-contract ideas may be used in language-appropriate reviews.

### 2. perl-security — Defer as off-stack; retain cross-language security categories
- **Provenance:** ECC-origin.
- **Scope:** 497-line Perl security guide covering taint mode, allowlist validation, ReDoS, path traversal/TOCTOU, process execution, DBI parameterization, XSS/CSRF, sessions, headers and dependency hygiene.
- **Useful principles:** Never interpolate untrusted data into shell or SQL; use argument-list process execution and parameterized queries; constrain file paths and atomic creation; encode output for its context; prevent regex denial of service; minimize/pin dependencies.
- **Limitations:** Perl taint mode, DBI, Mojolicious and perlcritic controls are language/framework-specific. The sample safe_path realpath check is not a complete defense against races after validation; filesystem operations still need safe directory/file-handle semantics. The email regex is not a full address validator.
- **Company OS decision:** Do not import Perl tooling. Translate relevant threat categories into existing Node/TypeScript, Supabase/Postgres, browser and tool-execution controls; require tests at actual trust boundaries.

### 3. perl-testing — Defer as off-stack; adapt behavior-first testing discipline
- **Provenance:** ECC-origin.
- **Scope:** 506-line Perl testing guide for Test2::V0, Test::More, prove, fixtures, mocking, coverage, TDD and SQLite integration.
- **Useful principles:** RED/GREEN/REFACTOR, isolated subtests, deterministic fixtures, mock external boundaries rather than the code under test, test failure paths and edge cases, and make coverage evidence actionable.
- **Limitations:** The generic 80% coverage target is not a universal release criterion. SQLite in-memory tests do not establish PostgreSQL semantics, queue behavior or production concurrency. Parallel test execution and module versions require environment-specific checks.
- **Company OS decision:** Keep Perl test tooling off-stack. Adapt test isolation, deterministic behavior and boundary testing to the current TypeScript/PostgreSQL stack; do not optimize for a single coverage percentage.

### 4. plankton-code-quality — Reject direct installation; selectively adapt measured quality gates
- **Provenance:** Community-origin.
- **Scope:** Write-time Claude Code PostToolUse/PreToolUse/Stop hooks that format, lint, delegate violations to Claude subprocesses, protect linter config and enforce package-manager rules; later additions include oxlint complexity ratcheting.
- **Useful principles:** Use existing project formatter/linter as source of truth; prevent a quality fix from weakening its own rules; route deterministic formatting separately from semantic refactoring; measure current complexity before establishing a global ratchet; re-run the same checks in CI.
- **Critical limitations:** Hook scripts and referenced Plankton repository were not inspected. Every file edit can trigger multiple tools and model subprocesses, with cost, latency, recursion, timeout and concurrency implications. Package-manager blocking can conflict with project tooling and approved workflows. Config guards and stop hooks are host-specific and can fail open. ECC and Plankton formatter hooks can conflict. A global complexity threshold still permits functions below the ceiling to grow.
- **Company OS decision:** Do not install Plankton or copy Claude hooks/config. Adapt only after inspecting our actual lint/format/test scripts, CI and tool authorization model. Prefer deterministic local checks; keep AI remediation optional, bounded, observable and non-recursive. Do not set thresholds without measuring the repository.

### 5. platform-factory — Defer; external build/runtime tool requires supply-chain and isolation review
- **Provenance:** Community-origin.
- **Scope:** Workflow for a third-party Go CLI that detects projects, freezes dependencies, builds deterministic OCI images, verifies digests/platforms, emits SBOM/provenance and runs containers or microVMs.
- **Useful principles:** Freeze dependencies before builds; verify image digests and evidence; inspect plugins before directory detection because plugin inspection invokes executable configuration; fail on ambiguous ecosystem detection; keep secrets out of build inputs; make publish/launch explicit outward-facing actions.
- **Critical limitations:** The external CLI, plugins, freeze lock, companion hook, container runtime and microVM implementation were not inspected. Directory detection may execute loaded plugin commands. A freeze lock and deterministic build do not prove hermeticity, runtime isolation, policy correctness or absence of malicious build scripts. Publish/launch may publish and start workloads together.
- **Company OS decision:** Do not install or run Platform Factory, load plugins, build images, publish, launch or execute workloads. It is not a substitute for our worker sandbox or execution authorization. Any future evaluation needs source/release provenance, plugin review, reproducible-build verification, sandbox threat modeling and explicit target/action approval.

### 6. prompt-caching-strategy — Strongly adapt as provider-aware cost and tenant-isolation discipline
- **Provenance:** Community-origin.
- **Scope:** Prompt-prefix organization, provider-specific cache requirements, normalized usage counters, cost comparison and measurement workflow for OpenAI, Claude and Gemini.
- **Useful principles:** Keep stable approved instructions before dynamic context; cache only content authorized for the user/workspace; partition application cache references by user/workspace/provider/model/content revision; invalidate on permission or content changes; measure cached reads, writes, ordinary input, output, storage, latency and cost separately.
- **Limitations:** Provider model eligibility, minimum prefix, TTL, token counters and prices change. Example rates are hypothetical, not current quotes. Cache keys are not authorization gates; provider cache behavior does not replace access control. Offline arithmetic does not establish live hit rate or savings.
- **Company OS decision:** Strong adoption candidate for future Gemini/LLM runtime and Knowledge Factory. First identify exact provider endpoint/model/version and current billing counters; implement tenant-safe authorization before lookup; instrument actual usage. No prompt cache or provider traffic was changed by this review.

### 7. prompt-optimizer — Reject as a default execution workflow; optional advisory utility only
- **Provenance:** Community-origin.
- **Scope:** 388-line prompt analysis workflow that detects project stack, classifies intent/scope, matches ECC components, identifies missing context and outputs full/quick prompts. It explicitly prohibits task execution and says to return an optimized prompt only.
- **Useful principles:** Detect actual repository stack before recommending tools; distinguish prompt-writing requests from direct execution requests; include acceptance criteria, verification and scope boundaries; avoid asking users to repeat facts already discoverable from the project.
- **Critical limitations:** Its model table uses hard-coded labels such as Sonnet 5/Opus 5 and its component/command catalog is ECC/harness-specific and can drift. Its generic scope thresholds and 3-question rule are heuristics. Some example security/acceptance requirements are prescriptive without project-specific evidence.
- **Company OS decision:** Do not allow this advisory-only skill to intercept direct execution requests or tell the user to re-ask. Adapt repository detection and acceptance-criteria discipline; resolve available capabilities from the live registry, not a hard-coded catalog. No prompt generation or execution was performed by this audit.

### 8. recsys-pipeline-architect — Adapt cautiously for task/notification prioritization and retrieval ranking
- **Provenance:** Community-origin; declares MIT for its independent implementation and attributes the six-stage pattern to xAI's open-sourced For You algorithm (Apache 2.0).
- **Scope:** 116-line recommendation/ranking design framework: Source → Hydrator → Filter → Scorer → Selector → SideEffect, with trade-offs for multi-action scoring, candidate isolation, online/offline execution and scaffolding.
- **Useful principles:** Separate candidate retrieval, hydration, eligibility filtering, scoring, selection and post-response effects; surface objective trade-offs; filter cheaply before expensive scoring; distinguish user/context-specific eligibility from global rules.
- **Critical limitations:** The recommended 100–300ms latency target is a design example, not a measured guarantee. Fire-and-forget side effects can be lost; for Company OS audit, billing, approvals, task state and Knowledge Factory ingestion, durable outbox/queue delivery is required rather than untracked promises. Personalization needs consent, tenant boundaries, fairness/safety constraints and explainability. Upstream references/examples/tests were not independently inspected.
- **Company OS decision:** Adapt the pipeline decomposition for task prioritization, notification triage and retrieval ranking only after defining objective, eligibility policy, fairness and evaluation metrics. Do not adopt its scaffold or install dependencies without inspecting exact upstream assets and tests. Durable side effects must use an idempotent outbox/queue, never best-effort fire-and-forget.

## Cross-cutting conclusions

1. Tooling must be measured and repository-specific. Do not add formatter, hook, package-manager or complexity policy without inspecting current scripts and CI.
2. Security principles transfer; framework implementations do not. Translate shell, SQL, path, XSS, CSRF and dependency risks into the actual runtime rather than importing Perl controls.
3. Provider caching is a data-isolation problem as well as a cost optimization. Authorize before cache access and invalidate on permissions/content revision changes.
4. Prompt optimization must not block execution. Advisory workflows are only for explicit prompt-refinement requests.
5. Ranking is policy-governed. Eligibility, safety and authorization precede relevance; ranking scores cannot override policy.
6. Critical side effects need durable delivery. Audit records, approvals, task updates and ingestion events cannot depend on untracked fire-and-forget promises.
7. External build tools are not sandboxes by declaration. Inspect plugins, build scripts, runtime boundaries and actual enforcement before trusting isolation claims.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No Perl interpreter/modules, Plankton hooks, formatter/linter configuration, Platform Factory CLI, OCI runtime, microVM, provider cache, model API or recommendation service was installed or invoked.
- No repository was published, no image was built, and no workload was launched.
- No credentials, external accounts, production data, source code or configuration were changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 30: 234/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 242/328.**
- **Remaining: 86/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
