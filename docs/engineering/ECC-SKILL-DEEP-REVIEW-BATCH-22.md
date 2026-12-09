# ECC Skill Deep Review — Batch 22

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No installers, build scripts, game engines, healthcare logic, or external tools were executed.
**Status:** Definition-level review; supporting assets and runtime/dependency verification remain separate.

## Skills reviewed

### 1. generating-python-installer — Reject direct adoption; highly platform- and version-specific
- **Scope:** 821-line Chinese/English guide for advanced Windows Python packaging with Nuitka folder mode and Inno Setup, including DLL analysis, distribution slimming and installer metadata.
- **Useful principles:** Confirm build parameters and source artifact properties before packaging; test on clean target machines; preserve required runtime dependencies; inspect distribution contents rather than deleting files based on names alone.
- **Critical limitations:** It relies on a historical PySide2/Python 3.8 32-bit example and makes broad size/startup claims from that context. Its blanket 32-bit preference and module-exclusion lists are not safe universal rules. Removing modules, caches, metadata or DLLs can break runtime behavior; the sample batch/PowerShell scripts are destructive to output/build folders and need independent review.
- **Company OS decision:** Not relevant to the current web application. Do not copy scripts or packaging flags. Revisit only for an explicitly requested Windows Python desktop installer, with a fresh dependency graph, supported architecture, clean-machine tests and reversible build artifacts.

### 2. git-workflow — Adapt selectively; current repository policy and branch protection remain authoritative
- **Scope:** 717-line guide to GitHub Flow, trunk-based development, GitFlow, commit conventions, merge/rebase, PRs, conflict resolution and collaboration.
- **Useful principles:** Keep commits/PRs focused, use clear intent-bearing messages, require review and CI, preserve branch history where others may depend on it, and use force-with-lease only when rewriting a branch that is genuinely private to the operator.
- **Limitations:** The guide's strategy selection and PR size targets are generic. Its suggestion to deploy immediately after merge is not an authorization to deploy. Commands that switch to main or rewrite history can be unsafe in stacked-PR workflows or shared branches.
- **Company OS decision:** Adapt as a Git hygiene reference only. Always inspect actual branch, PR dependency chain, protection rules, upstream/base relationship and collaborators before rebasing, merging, force-pushing or deploying. Never infer merge approval from green CI alone.

### 3. godot-patterns — Defer as off-stack
- **Scope:** 225-line Godot 4 GDScript patterns for typing, scene/node ownership, signals, Resources, autoloads, input, process callbacks and lifecycle safety.
- **Useful principles:** Separate pure domain logic from framework nodes; define clear ownership; use signals to reduce parent/child coupling; validate object lifetime after async waits; avoid global mutable state.
- **Company OS decision:** Keep Godot-specific APIs searchable only. General separation-of-concerns and lifecycle principles may inform architecture reviews, but do not introduce Godot conventions into the web stack.

### 4. godot-testing — Defer as off-stack; adapt layered QA principle
- **Scope:** 226-line Godot testing guide covering pure logic, headless scene checks, gdUnit4, GUT, scene-runner tests and CI.
- **Useful principles:** Test pure rules cheaply, add scene/integration checks for wiring and signals, and reserve human playtesting for feel and balance. Be explicit about what headless input simulation cannot prove.
- **Company OS decision:** Keep Godot commands/addons off-stack. The layered evidence distinction transfers to our UI: unit/domain tests, integration tests, real-browser interaction, and human review answer different questions.

### 5. golang-patterns — Defer as off-stack
- **Scope:** 682-line Go guidance for simplicity, useful zero values, interfaces, error wrapping, concurrency, cancellation, graceful shutdown, package layout and dependency injection.
- **Useful principles:** Preserve error causes, use context cancellation, avoid goroutine leaks, keep interfaces small and defined by consumers, and avoid global mutable state.
- **Company OS decision:** Keep Go language conventions searchable only. The general concurrency and error-lifecycle principles can inform future worker architecture but must be translated into the actual runtime rather than copied as Go code patterns.

### 6. golang-testing — Defer as off-stack; adapt deterministic test principles
- **Scope:** 722-line Go test guide for table-driven tests, subtests, fixtures, parallel tests, benchmarks, fuzzing, coverage and TDD.
- **Useful principles:** Cover edge cases with tables, use isolated temp directories and cleanup, seed randomness, avoid wall-clock assumptions, and benchmark with setup excluded from timed work.
- **Limitations:** Parallel subtests need genuinely isolated state; golden-file update flags are mutating and must not run accidentally in CI; an in-memory SQLite fixture is not proof of production database semantics.
- **Company OS decision:** Keep Go tooling off-stack. Transfer deterministic fixture, cleanup, concurrency and benchmark methodology to the existing test stack only where appropriate.

### 7. growth-log — Adapt as evidence-based organizational learning, not forced journaling
- **Scope:** 129-line method for extracting reusable lessons from complex work, failures, debugging, rollbacks and non-obvious decisions. Requires root cause, transferable rule and recognizable signal; merge duplicates rather than create diary entries.
- **Useful principles:** Capture the mechanism rather than the event; distinguish symptom from root cause; write a concrete “next time” action and a signal that triggers it; search for duplicates before adding a new lesson.
- **Company OS decision:** Adapt into the Knowledge Factory learning-candidate workflow. Lessons should retain source task/evidence, owner, confidence and review status. Do not create an entry for every commit or force learning artifacts for trivial changes. A new lesson is a candidate until reviewed; it must not silently modify approved skills or policies.

### 8. healthcare-cdss-patterns — Reject for current product scope; high-stakes clinical domain
- **Provenance:** Frontmatter attributes this contribution to Health1 Super Speciality Hospitals and a named clinician, not ECC-authored first-party content.
- **Scope:** 247-line clinical decision support workflow for drug interactions, dose validation, NEWS2/qSOFA scoring, alert severity and EMR integration.
- **High-stakes boundary:** The skill describes patient-safety-critical logic with zero tolerance for false negatives, but its examples are not a validated clinical knowledge base. Clinical rules, drug interaction pairs, dosing limits, score tables, local standards, patient populations and override behavior require authoritative clinical sources and qualified validation.
- **Company OS decision:** Not applicable to the current AI Company OS product. Do not use its example medication rules, doses or scores to advise patients or implement a clinical system. Revisit only with a defined regulated healthcare scope, qualified clinical governance, authoritative versioned sources and formal validation.

## Cross-cutting conclusions

1. **Build artifacts need target-environment proof.** A successful compile or smaller installer is not proof that the packaged application runs on clean supported machines.
2. **Git actions are context-sensitive.** Inspect stacked dependencies, shared branches and protection before history rewrites, merges or deploys.
3. **Lifecycle and concurrency matter across runtimes.** Cancellation, object lifetime, goroutine/worker cleanup and isolated tests are transferable engineering concerns.
4. **QA evidence is layered.** Pure logic, integration wiring, browser interaction and human experience checks are not substitutes for each other.
5. **Learning should compound without becoming noise.** Record reusable, evidence-backed patterns and merge duplicates; do not force diary entries or auto-promote unreviewed lessons.
6. **High-stakes domain material requires qualified validation.** A skill's presence does not establish clinical correctness or authority.
7. **Off-stack skills remain searchable.** Windows Python packaging, Godot and Go tooling must not alter the current Node/React stack.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No Python installer, Nuitka, Inno Setup, Godot engine/addon, Go toolchain, healthcare system or clinical data was executed or accessed.
- No ECC source code or skill text was copied into product code.
- No Git history rewrite, merge, deployment, product source change, database change or production configuration change was performed by this review.

## Progress

- Previous verified checkpoint after Batch 21: 162/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 170/328.**
- **Remaining: 158/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
