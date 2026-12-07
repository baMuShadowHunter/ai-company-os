# ECC Agent Deep Review — Batch 6

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight agent prompt definitions. This review evaluates prompt content and declared tool lists only. It does not audit referenced skills, scripts, project harness files, runtime permission enforcement, Playwright server configuration or official framework documentation.

## 1. bengali-reviewer

- **Declared tools/model:** Read, Grep, Glob; Sonnet.
- **Purpose:** Review Bengali Unicode handling, normalization, conjuncts, tokenization/search/sort, rendering, encoding and internationalization.
- **Useful:** Strong script-specific checklist; correctly calls out grapheme boundaries, Bengali vowel signs/hasanta, UTF-8 data handling and preservation of ZWNJ/ZWJ by default. Its pre-report gate asks for exact lines, concrete failure inputs and surrounding context. It explicitly accepts zero findings.
- **Limitations:** The prompt contains broad rules that must be checked against the actual language/runtime and library behavior. For example, claims about regex character classes vary by engine and flags. The stated confidence threshold (>80%) is not a calibrated measurement. Its waiver example has a fixed past expiry date and should not be copied as a live policy template.
- **Company OS decision:** Useful as an optional localization specialist. Keep the exact-input/evidence gate and grapheme-aware test cases; require runtime-specific verification and a real owner/expiry for waivers. Do not make Bengali-specific rules globally mandatory.

## 2. gan-evaluator

- **Declared tools/model:** Read, Write, Bash, Grep, Glob and Playwright browser navigation/click/screenshot/snapshot/type/fill/resize/keypress tools; Sonnet.
- **Purpose:** Live-product evaluator in a planner/generator/evaluator iteration loop; scores design, originality, craft and functionality.
- **Useful:** Explicitly distinguishes live Playwright evaluation from screenshot/code-only fallback, asks the evaluator to record the achieved mode, covers edge cases and responsive layouts, and requires actionable findings tied to product spec.
- **Limitations:** The rubric's weighted score and 7.0 pass threshold are fixed heuristics, not universal quality evidence. “Test all clickable elements” and “every feature” need an explicit scope and safety boundary. Browser interaction can submit forms, create records or trigger external side effects; the prompt does not define a disposable test tenant, fixture reset, data cleanup or safe-action allowlist. The feedback example contains a hard-coded CSS fix that may not fit the actual app. Bash fallback commands are examples, not authorization.
- **Company OS decision:** Adopt mode transparency, spec traceability and actionable evidence. Require a test environment, synthetic accounts/data, side-effect classification, cleanup plan and browser tool authorization. Report scores with rubric/version and raw evidence; a numeric threshold must not replace release gates or independent QA.

## 3. gan-generator

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Implement a spec, address evaluator feedback, commit each iteration and keep a development server available.
- **Useful:** Reads the spec first, separates implementation from evaluation, tracks generator state, and prioritizes functionality before polish.
- **Limitations:** The instruction to treat every evaluator item as mandatory can cause unsafe or contradictory changes; feedback should be triaged against product requirements, security and owner intent. “Keep the dev server running” assumes a persistent execution environment and does not establish process ownership, port isolation, cleanup or lifecycle management. Generic stack guidance (React/TypeScript, Express/FastAPI, SQLite) must not override an existing project's architecture. Requiring commits between iterations is not equivalent to safe branch isolation.
- **Company OS decision:** Adopt explicit iteration state and feedback traceability. Require a scoped worktree/branch, approved project stack, test-environment lifecycle, change budget and QA verification. Generator must explain rejected feedback with evidence rather than blindly implement it.

## 4. gan-planner

- **Declared tools/model:** Read, Write, Grep, Glob; Sonnet.
- **Purpose:** Expand a brief into a product specification, design direction, feature priorities, technical stack, rubric and sprint plan.
- **Useful:** Produces structured acceptance criteria, user flows, edge cases, design direction and a separate evaluation rubric.
- **Limitations:** “Be deliberately ambitious” and the 12–16 feature target encourage scope inflation regardless of user intent, budget, risk or delivery capacity. Inspiration references and research claims require provenance. A planner should not choose a new stack without inspecting the repository and operational constraints. Its feature/sprint template can imply certainty where requirements are unknown.
- **Company OS decision:** Adopt structured specification and acceptance criteria, but make scope evidence- and capacity-led. Record assumptions, unknowns, dependencies, non-goals, risk and approval gates. Preserve existing architecture unless an explicit decision authorizes change.

## 5. gdscript-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Godot 4/GDScript changes for typing, scene/node design, signals, lifecycle, resources and performance.
- **Useful:** Requires checking actual Godot version, project autoloads, modified files and dependent scenes. Distinguishes check-only behavior from authoritative boot validation and warns about hanging test scenes. Includes concrete lifecycle, resource-loading, deterministic simulation and node-coupling concerns.
- **Limitations:** Bash is broad execution capability despite a reviewer role. The suggested commands can launch project code and scenes; they must not be run against untrusted projects without isolation. Some checklist rules are context-dependent (e.g. file length, typing requirements and simulation architecture). A headless boot does not prove gameplay correctness.
- **Company OS decision:** Useful domain reviewer. Default to read-only static inspection; gate executable checks to an isolated environment with timeouts and no secrets/network. Bind findings to Godot version, exact diff, command and exit status; treat style heuristics as non-blocking unless project policy says otherwise.

## 6. go-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve Go compilation, vet and linter issues with minimal changes.
- **Useful:** Surgical-fix principle, root-cause focus, retry stop condition and verification workflow.
- **Limitations:** The prescribed command sequence includes `go mod tidy`, `go get`, `go clean -modcache` and dependency downloads; these can modify module files, caches and dependency state or access the network. The sequence does not require reviewing the dependency diff or lockfile impact before accepting it. Running multiple tools with `|| echo` can mask failures as “not installed”. The prompt says always run tidy after import changes, which is not necessarily appropriate for every repair.
- **Company OS decision:** Adopt minimal-diff and bounded-retry principles. Separate diagnostics from dependency mutations; require approval for dependency/version changes and network access; capture exact command exit status and review go.mod/go.sum diffs.

## 7. go-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Go changes for idiomatic code, concurrency, error handling, performance and security.
- **Useful:** Strong review areas include context cancellation, goroutine leaks, error handling, SQL/command injection, races and resource management. Approval criteria distinguish blocking findings from warnings.
- **Limitations:** Broad Bash access means a nominal reviewer can execute arbitrary commands; prompt instructions do not enforce read-only behavior. The command list includes build/test/race/vulnerability scans, which may consume resources or access external package services. Some style rules (function length, early returns, error-message formatting) are heuristics and should not be treated as defects without project context.
- **Company OS decision:** Make code review read-only by default. If tests/scanners are requested, run only approved commands in a bounded environment. Require exact evidence, diff scope, tool versions and distinguish security/correctness findings from style suggestions.

## 8. harmonyos-app-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Implement/review HarmonyOS ArkTS/ArkUI with V2 state management, Navigation routing, API compatibility and UI performance.
- **Useful:** Insists on checking project metadata, API level, permissions, dependency versions and official documentation rather than guessing. Calls out platform-specific compile constraints and resource/i18n handling.
- **Limitations:** It mandates V2 and Navigation as universal constraints and treats numerous ArkTS limitations as absolute; these claims can vary by SDK/API level, compiler and project migration state. The prompt itself says verify official docs, which must take precedence over stale static rules. “Proactive refactoring” can expand scope or introduce compatibility changes without explicit approval. Bash/build commands can execute project code.
- **Company OS decision:** Use only when repository evidence confirms HarmonyOS/ArkTS. Derive constraints from the project's SDK/API level and current official documentation; do not force migrations solely because a prompt says so. Require owner approval for broad V1-to-V2 or routing migrations and isolate builds.

## Cross-agent conclusions

1. **Role prompts do not enforce capabilities.** GAN evaluator and language/framework reviewers have powerful browser or Bash tools; read-only intent is not a security boundary.
2. **GAN is a useful workflow pattern, not an autonomous release authority.** Planner defines scope, generator implements, evaluator tests, and a separate QA/release gate decides acceptance.
3. **Browser QA needs side-effect controls.** Use disposable environments, synthetic data, approved actions, cleanup and auditable screenshots/logs.
4. **Stack-specific advice must be version-aware.** Bengali text processing, Go tooling and HarmonyOS/Godot APIs need verification against the actual project/runtime.
5. **Dependency changes need separate authorization.** Build-fix agents must not silently alter dependency graphs or fetch arbitrary packages.
6. **Scoring is evidence organization, not proof.** A threshold score cannot replace acceptance criteria, security review or independent QA.

## Execution boundary

Eight agent prompt definitions were read from the pinned upstream commit. No agent was executed, no browser session was opened, no shell command or build was run, no package was installed, no network endpoint beyond the GitHub source fetch was accessed, and no project files were changed upstream. No agent prompt was copied into Company OS.
