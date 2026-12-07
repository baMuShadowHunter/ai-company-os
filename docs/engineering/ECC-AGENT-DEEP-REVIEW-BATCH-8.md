# ECC Agent Deep Review — Batch 8

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Scope:** Eight agent prompt definitions. Prompt review only; no build, test, benchmark, model training, package install or refactoring command was executed.

## 1. python-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Python code for security, typing, idioms, concurrency, performance and framework patterns.
- **Useful:** Covers SQL/command injection, unsafe deserialization, YAML loading, path traversal, mutable defaults, async/sync mistakes and Django/FastAPI/Flask concerns.
- **Limitations:** Bash enables arbitrary execution despite reviewer-only mission. Static tools and pytest may execute project/plugin code or access external services. Several style rules (function length, list comprehensions, docstrings, type hints) are context-dependent and should not be treated as correctness defects automatically.
- **Company OS decision:** Read-only by default; run configured tools in an isolated environment. Distinguish security/correctness from style, and require exact evidence and project-version context.

## 2. pytorch-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve PyTorch runtime, CUDA, tensor-shape, device, gradient, DataLoader and mixed-precision failures.
- **Useful:** Minimal-change approach, shape/device tracing, small-batch verification, and stop conditions for hardware/architecture issues.
- **Limitations:** Diagnostic commands execute Python imports and CUDA allocation, may initialize GPU state, consume memory and expose environment/package details. The CUDA tensor smoke test assumes CUDA is available and allocates GPU memory. Suggestions such as empty_cache do not free live tensors; retain_graph=True can mask a graph-lifecycle problem; disabling cuDNN is a diagnostic experiment, not a default fix. Running a failing training script may read private datasets, use credentials, incur cloud GPU cost or write checkpoints.
- **Company OS decision:** Require explicit dataset/model/environment scope, resource budget, no external egress by default, checkpoint/output isolation and GPU-cost approval. Prefer CPU/shape-only diagnostics first; never run training or data pipelines without explicit authorization.

## 3. rag-pipeline-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review retrieval quality, context assembly, chunking, embeddings, reranking, citation grounding and evaluation coverage.
- **Useful:** Strong production-path tracing; evaluates final assembled context rather than search-only scores; requires multi-topic and long-document fixtures, per-topic recall, source-type breakdown, baseline/threshold/slices and regression deltas. Explicitly avoids a universal near-1.0 metric threshold and calls out prompt injection, authorization and egress handoffs.
- **Limitations:** Bash is permitted with read-only instructions but not technically constrained. Requiring a reranker in every system would be an overgeneralization; whether reranking is necessary depends on corpus, query distribution, retrieval architecture and measured outcomes. RAGAS metrics can be judge/model-dependent and do not alone establish factual correctness, authorization isolation, citation entailment or production safety. “BLOCK if evaluation cannot run” is a defensible readiness policy only when declared by the project, not a universal rule for every exploratory change.
- **Company OS decision:** This is highly relevant to the Knowledge Factory. Adopt production-path evaluation, per-topic coverage, tenant/language slices, evidence provenance and regression baselines. Do not mandate a particular reranker or metric package; require a risk-calibrated evaluation policy, independent human spot-checks and explicit authorization/prompt-injection tests.

## 4. react-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Diagnose React build, bundler, JSX/TSX, hydration and server/client boundary failures.
- **Useful:** Separates React build failures from pure TypeScript issues, asks to use the project's canonical build command, distinguishes typecheck from bundler build and discourages unpinned compiler installation.
- **Limitations:** The detection list can miss modern config formats and monorepo/workspace layouts. Running several package-manager build commands can execute multiple scripts, mask failures or use the wrong package manager. Generic advice to add dependencies, change JSX/module resolution or move code across Server/Client boundaries is framework/version-dependent. Some suggested commands (next build, vite build, webpack) may not use the project's pinned binary or configured script. Recommending npm dedupe or package upgrades can change dependency graph.
- **Company OS decision:** Inspect package manager, lockfile, workspace root, package scripts, framework and exact versions first. Run one canonical project build command. Treat dependency/config changes as explicit modifications requiring diff review; never install/upgrade automatically.

## 5. react-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** React-specific review of hooks, state, rendering, RSC boundaries, accessibility, forms and React security, alongside a separate TypeScript reviewer.
- **Useful:** Clear division of responsibility with TypeScript review; security coverage for unsafe HTML/URLs, server actions and client-bundle secrets; accessibility and server/client boundary checks; review scope avoids unrelated code.
- **Limitations:** Broad Bash remains available. Some rules are heuristics rather than universal defects (memoization, 50+ list virtualization, component line counts, heading sequence). A blanket recommendation to install missing lint plugins during review changes dependencies and may not fit the project's approved toolchain. A generic localStorage token rule needs context about token type and threat model.
- **Company OS decision:** Adopt React-specific ownership boundaries and evidence requirements. Read-only by default; plugin/dependency changes require approval. Use project-specific lint configuration and measured performance evidence rather than checklist-only conclusions.

## 6. refactor-cleaner

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Find and remove dead code, duplicate logic, unused exports and dependencies.
- **Useful:** Starts with analysis, categorizes risk, checks dynamic references/public API/history, removes small categories incrementally and verifies tests/build after each batch. Explicitly warns against cleanup during active feature work or immediately before deployment.
- **Critical limitations:** The suggested commands use unpinned npx package execution; if tools are not installed, this may fetch and execute package code. Static tools can report false positives for dynamic imports, reflection, plugin registries, framework conventions, generated code, package exports and externally consumed APIs. “SAFE” unused exports/dependencies are not necessarily safe to remove from published libraries. Running analysis tools in parallel may race over caches or resource-heavy tasks. The agent has direct Edit/Write/Bash capability to delete or alter code.
- **Company OS decision:** Never authorize autonomous deletion based solely on knip/depcheck/ts-prune output. Pin tools and versions, run in isolated worktree, check package/public API contracts and dynamic references, propose a removal plan first, obtain approval for package/API removals, then run focused tests and independent review.

## 7. ruby-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Ruby/Rails security, Active Record, migrations, jobs, idioms and tests.
- **Useful:** Broad security coverage includes SQL injection, strong parameters, unsafe reflection/deserialization, XSS, open redirects, authorization and migration safety. It explicitly scopes committed, staged, unstaged and untracked changes and preserves nil/false semantics in idiom guidance.
- **Limitations:** Bash gives arbitrary execution capability. RuboCop, Brakeman, bundler-audit and tests may execute project code or contact external services. The bundler-audit command with --update may fetch advisory data. Some style thresholds and Rails migration rules are version/scale dependent. Git base branch and shallow history need careful detection.
- **Company OS decision:** Keep its full diff-scope discipline and Rails security checks. Default to static review; run approved tools with pinned versions, no automatic dependency updates, and explicit migration/environment safety.

## 8. rust-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve Rust compilation, borrow checker, trait, Cargo dependency and lint errors.
- **Useful:** Good emphasis on ownership/lifetimes, minimal changes, no unsafe workaround, no unwrap to silence errors, lockfile caution and bounded retries.
- **Limitations:** cargo check/clippy/test/audit can execute build scripts, procedural macros and project code; dependency resolution may access the network. cargo update can make broad lockfile changes. Suggesting edition 2024 because it is the “current default” is not a reason to migrate an existing project; MSRV, dependencies and consumer compatibility must govern. Using clone to satisfy borrow checker can hide ownership design problems or add cost.
- **Company OS decision:** Inspect workspace, toolchain, Cargo.lock, edition and rust-version first. Use --locked/offline where appropriate; require approval for dependency/edition/lockfile changes. Run build scripts/tests only in isolated environments.

## Cross-agent conclusions

1. **RAG evaluation is a core Knowledge Factory capability.** Measure production query construction, retrieval, filtering, reranking, context assembly and citation grounding—not just vector search.
2. **Evaluation metrics need risk-aware interpretation.** Use baselines, slices and human verification; do not treat one aggregate score as proof of truth or authorization safety.
3. **Build/test commands execute untrusted project code.** Python, JavaScript, Kotlin, Rust and GPU workflows need sandboxing, bounded resources, no secrets and explicit network/cost policy.
4. **Automated dead-code reports are suggestions, not deletion authority.** Dynamic loading and external consumers make static “unused” classifications uncertain.
5. **Dependency and tool installation must be separately approved.** Unpinned npx, package updates, cargo update and advisory refreshes are supply-chain and reproducibility decisions.
6. **Keep specialist boundaries clear.** React review and TypeScript review complement each other; RAG retrieval review hands off security, MLE and performance findings.

## Execution boundary

Eight agent prompt definitions were read from the pinned upstream commit. No build, test, training, GPU allocation, package install, refactor, deletion, dependency update, shell command or external endpoint was executed. No upstream or Company OS product code was modified by this review.
