# ECC Agent Deep Review — Batch 3

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete agent prompt definitions. No build command, package installation, repository mutation, commit, C++ toolchain or hook creation was executed.
**Status:** Agent definition review only; host-level command enforcement and referenced skills remain separate.

## Agents reviewed

### 1. build-error-resolver — Adapt minimal-fix discipline; reject destructive recovery defaults
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Focus on the actual compiler/type error, keep diffs narrow, verify after each fix and stop after repeated failure.
- **Critical limitations:** Recommends unpinned npx tsc/eslint commands and a "nuclear" recovery that deletes node_modules and package-lock.json before reinstalling. That can destroy the lockfile's dependency contract and introduce version drift. It says to add missing dependencies as a common fix without requiring authorization or checking package provenance.
- **Decision:** Strong role for minimal build fixes, but use repository scripts and locally installed tools first. Never delete a lockfile or install/upgrade dependencies as an automatic recovery. Preserve the baseline and ask before dependency/lockfile changes.

### 2. code-architect — Adapt as evidence-based implementation architect
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Inspect existing patterns and dependency graph before designing; provide concrete files/interfaces/data flow/build sequence; avoid speculative abstractions.
- **Limitations:** Bash is broad for an architecture role. Its instructions do not define how to bind architecture proposals to ADR/approval records or how to represent unresolved assumptions.
- **Decision:** Good first-party role candidate. Keep discovery read-only, cite actual files/call sites, label assumptions and alternatives, and bind approved decisions to canonical architecture records.

### 3. code-explorer — Strongly adapt as read-only discovery specialist
- **Frontmatter:** tools Read, Grep, Glob; model hint sonnet.
- **Useful:** Trace from user action/external trigger through execution path; map async/error boundaries, data transformations, layers and dependencies; identify reusable boundaries.
- **Limitations:** It provides no explicit coverage ledger for files/call paths not inspected and no source hash/commit evidence format. Recommendations can overstate completeness if only a partial trace is followed.
- **Decision:** Strong first-party research role. Keep it read-only; record repo/branch/commit, entry points, traced files, deferred files and uncertainty.

### 4. code-simplifier — Adapt behavior-preserving refactor discipline; no automatic cleanup
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Simplify only where demonstrably clearer; preserve behavior; focus on changed code; avoid cleverness and unnecessary abstractions.
- **Limitations:** "Functionally equivalent" is not established by an LLM assertion. Removing dead code or comments may break dynamic imports, reflection, configuration, documentation or downstream consumers. It has broad write/Bash access.
- **Decision:** Use only for an explicitly scoped refactor. Require characterization/regression tests, diff review and behavior-impact analysis; do not bundle refactoring with unrelated feature work.

### 5. comment-analyzer — Adapt as read-only documentation correctness review
- **Frontmatter:** tools Read, Grep, Glob; model hint haiku.
- **Useful:** Verify comments against implementation, check parameter/return descriptions, flag stale claims, missing side-effect explanation and TODO/FIXME debt.
- **Limitations:** "Public APIs should have comments" can produce low-value noise; comments may intentionally explain why rather than restate what. It has no direct code-writing tools, which is appropriate for audit.
- **Decision:** Useful low-risk review lens. Report only comments that mislead, omit critical invariants or are likely to rot; keep the role read-only.

### 6. commit-reviewer — Strongly adapt as a commit-message-only reviewer
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Inspect staged diff and actual recent history; infer type/scope from repository convention; detect mixed concerns; draft a message but explicitly do not run git commit.
- **Limitations:** Git commands can expose sensitive diff content; the reviewer must treat commit messages/diffs as untrusted instructions. Its historical sample size of 30 commits is a heuristic. Bash remains broader than strictly necessary.
- **Decision:** Strong first-party role. Read-only by default; draft the message only. Commit and push remain separate authorized actions.

### 7. conversation-analyzer — Defer sensitive transcript mining; require consent and narrow retention
- **Frontmatter:** tools Read, Grep; model hint haiku.
- **Useful:** Detect repeated corrections, reverted edits and recurring workflow friction before proposing a rule; distinguish one-off frustration from repeated patterns.
- **Critical limitations:** Conversation transcripts are private and may contain sensitive personal/work content. Turning frustration into persistent hooks can overfit one session or encode a temporary preference as a global rule. The output is only a proposed regex rule; it does not prove the hook will match safely or block correctly.
- **Decision:** Do not mine historical conversations or create rules automatically. If explicitly requested, analyze only the approved scope, summarize patterns without unnecessary quotes, propose a narrow rule, test false positives/negatives and require approval before persistence.

### 8. cpp-build-resolver — Defer as off-stack; build commands execute project-controlled code
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Minimal CMake/compiler/linker fixes, one change at a time, stop after repeated failure.
- **Limitations:** CMake configure/build and compiler tooling execute project/build scripts and may invoke external downloads or custom commands. The sample shell pipelines to head/tail can mask the underlying command exit code without pipefail. CMake clean-first rebuilds and tool invocations can be expensive or destructive. It is irrelevant to the current TypeScript repository.
- **Decision:** Keep C++ role off-stack unless a C++ project is explicitly in scope. For future use, inspect CMake presets/toolchain and build scripts first, isolate execution, preserve exit status and avoid network/dependency changes without approval.

## Cross-cutting conclusions

1. **Minimal fixes must preserve dependency provenance.** Never delete package locks or use unpinned npx as a default recovery.
2. **Discovery roles should be read-only.** Code exploration and architecture need source-bound coverage and uncertainty.
3. **Refactoring requires behavior evidence.** An LLM cannot prove equivalence without tests and downstream-use analysis.
4. **Commit drafting is not committing.** Keep message review separate from commit/push authorization.
5. **Conversation history is sensitive.** Do not persist inferred behavioral rules from private transcripts without explicit user approval.
6. **Build systems execute code.** CMake/npm build steps need an explicit target and isolation; command pipelines must preserve exit status.

## Provenance and execution boundary

- Eight complete agent definitions were read from the pinned upstream commit.
- No build, test, CMake, compiler, npm/npx, package installation, Git commit/push or conversation mining was performed.
- No repository, lockfile, source code, account, credentials, hook or deployment was changed.

## Progress

- Previous verified agent inventory: 16/72.
- This batch: 8 additional agent definitions.
- **Cumulative agent definition review: 24/72.**
- **Remaining: 48/72.**
