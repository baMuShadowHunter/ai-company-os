# ECC Agent Deep Review — Batch 9 (Final Agent-Definition Batch)

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Scope:** Seven remaining agent prompt definitions from the inventory. Prompt review only; no tools, builds, tests, SEO audits, scans or refactors were executed.

## 1. rust-reviewer
- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Rust safety, ownership/lifetimes, concurrency, errors and idiomatic patterns.
- **Useful:** Strong focus on unsafe invariants, untrusted deserialization, bounded channels, async blocking, error handling and explicit approval criteria.
- **Limitations:** Invocation runs cargo check/clippy/fmt/test before reviewing; these commands may execute build scripts, procedural macros and project code. cargo audit/cargo deny may need external advisory/index access. Blanket findings for clone, function length, docs, derive order and missing must_use are context-dependent.
- **Company OS decision:** Read-only review first. Executable checks require isolated worktree, bounded resources, locked/offline dependency policy where feasible, exact toolchain and command/exit evidence. Style heuristics must not be elevated to safety blockers without a concrete defect.

## 2. seo-specialist
- **Declared tools/model:** Read, Grep, Glob, WebSearch, WebFetch; Sonnet.
- **Purpose:** Technical SEO audits, metadata, structured data, Core Web Vitals and content/keyword mapping.
- **Useful:** Requires reading deployment-facing assets and actual site structure; prioritizes crawl/index blockers, canonical issues and broken links; rejects vague SEO folklore and manipulative tactics.
- **Limitations:** No declared browser/crawler or analytics/search-console integration, so it cannot independently establish rendered page behavior, field performance, indexing state, traffic or ranking impact from source files alone. Severity/ranking impact needs evidence and date/source. Referenced SEO skill requires separate review.
- **Company OS decision:** Use as research/analysis specialist, not a ranking guarantee. Distinguish source-code inspection from live crawl, Search Console/analytics data and field performance. Cite current official search documentation and record sample scope, date, URL set and measurement source.

## 3. swift-build-resolver
- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve Swift/Xcode build, SPM dependency, concurrency and code-signing failures.
- **Useful:** Minimal changes, explicit Swift toolchain/API version checks, stop conditions for missing signing assets and concurrency redesign, and no unchecked Sendable workaround without proof.
- **Limitations:** Commands may resolve dependencies from the network, mutate SPM caches, clean build products, run tests or execute project build plugins. swift package reset is destructive to local package caches; swift package update can change dependency versions. Code-signing identity inspection and build settings may expose developer/team metadata. A generic simulator build may not match project deployment targets or signing configuration.
- **Company OS decision:** Inspect Xcode/toolchain, Package.resolved, project schemes, deployment target and signing setup first. Separate local diagnostics from package reset/update and signing changes; require explicit authorization for network and credential-related operations.

## 4. swift-reviewer
- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Swift memory management, concurrency, protocol-oriented design, error handling and performance.
- **Useful:** Covers actor isolation, Sendable, main-actor blocking, unstructured tasks, reference cycles, unsafe force operations and release-vs-debug assertion semantics.
- **Limitations:** Broad Bash capability remains despite review-only role. swift build, swift test and package resolution can execute build plugins and fetch dependencies. Preferences (struct vs class, protocol vs inheritance, function length, explicit access control) are design heuristics. Reviewer assumes a prior green build and stops if checks fail, which can prevent useful static review of a build-breaking change unless report clearly separates build failure from code findings.
- **Company OS decision:** Review the diff even when CI is red, while clearly marking validation unavailable/failed. Keep static review read-only; run tests only in isolated approved environments. Treat design preferences as contextual.

## 5. type-design-analyzer
- **Declared tools/model:** Read, Grep, Glob; Sonnet.
- **Purpose:** Evaluate type encapsulation, invariant expression, usefulness and enforcement.
- **Useful:** Compact read-only role focused on making illegal states harder to represent and checking whether invariants are actually enforced.
- **Limitations:** Defines four scores but no scoring anchors, weighting, confidence standard, severity mapping or requirement to cite concrete call sites. This can produce subjective scores or encourage over-constraining types without showing real failure modes.
- **Company OS decision:** Use as a focused design-review perspective. Require each claim to identify an invariant, invalid state, construction/mutation path, current enforcement gap, concrete bug prevented and trade-off. Scores should be optional and calibrated; evidence and recommendation matter more than numeric ratings.

## 6. typescript-reviewer
- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review TypeScript/JavaScript type safety, async correctness, Node/web security and idiomatic patterns, with React/Vue specialist handoffs.
- **Useful:** Careful review-scope handling, actual PR base detection, shallow-history fallback, merge-readiness check, canonical project typecheck, relevant tsconfig selection and explicit stop when scope cannot be established. Security and floating-promise coverage is useful.
- **Limitations:** Bash commands can execute project scripts and tools. Checklist contains context-sensitive style/performance preferences, including memoization, fallback requirements for optional chaining and parallelizing awaits. Diagnostic commands should not be run as a fixed suite if project uses a different package manager, workspace or test runner. Exact eslint invocation may not match flat config or project-specific lint scripts.
- **Company OS decision:** Adopt scope/merge-readiness discipline and React/Vue handoff boundaries. Use project canonical scripts and workspace-aware configs. Separate type correctness/security from style and measured performance; test execution requires isolation and authorization.

## 7. vue-reviewer
- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Vue reactivity, Composition API, template security, component contracts, accessibility, performance and Nuxt SSR.
- **Useful:** Clear split with TypeScript reviewer, explicitly version-aware Vue 3.5 reactive props destructuring, coverage for v-html/unsafe URLs, composable cleanup, stable v-for keys, SSR secrets and accessibility.
- **Limitations:** Bash remains broad. Recommends installing eslint-plugin-vue/vue-tsc when absent during review, which is a dependency mutation and must not be automatic. Several performance/composition preferences are heuristics. Rules differ across Vue versions and Nuxt configurations; actual compiler/toolchain must be checked. Invocation policy should avoid duplicate or missing TypeScript handoff coverage.
- **Company OS decision:** Use only after confirming Vue/Nuxt versions and actual build/lint configuration. Read-only by default; plugin installation requires approval. Pair with TypeScript review for Vue SFCs and avoid blanket component-size/performance rules.

## Cross-agent conclusions
1. **The agent-definition inventory is now fully reviewed.** All 72 prompt definitions have been individually inspected at the pinned commit. This does not complete the wider ECC audit of supporting assets, dependencies, hooks, commands, adapters or runtime behavior.
2. **RAG and Knowledge Factory:** retrieval evaluation needs production-path parity, source/tenant/language/topic slices, final-context measurement and grounded citations.
3. **Security boundary:** Bash, build tools, package managers, browser interactions and scanners need runtime authorization and isolation; prompt-only “read-only” instructions are insufficient.
4. **Evidence-first QA:** SEO claims need real crawl/analytics/search evidence; type design needs concrete invariants and bug scenarios; specialist scores cannot replace acceptance tests.
5. **Version-aware specialists:** Swift, Vue, TypeScript and other stack-specific agents must inspect actual toolchain/framework versions before applying static rules.
6. **No wholesale agent import:** first-party roles should be synthesized from useful responsibilities with explicit capability, scope, evidence and approval contracts.

## Execution boundary
Seven remaining agent prompt definitions were read from the pinned upstream commit. No agent was executed, no shell/build/test/package command was run, no browser session or SEO crawl was launched, and no upstream or product code was changed. No agent prompt was copied into Company OS.
