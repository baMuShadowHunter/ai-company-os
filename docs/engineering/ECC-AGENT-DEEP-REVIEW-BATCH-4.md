# ECC Agent Deep Review — Batch 4

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete language/framework-specific agent prompt definitions. No C++/C#/Dart/Django/FastAPI/Flutter/F# build, test, migration, dependency install or deployment was run.
**Status:** Agent definition review only; referenced language skills and toolchains remain separate.

## Agents reviewed

### 1. cpp-reviewer — Defer as off-stack; adapt memory/concurrency threat categories
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Review changed C++ files for memory safety, ownership, concurrency, injection and build evidence; separate severity levels.
- **Limitations:** "Always replace raw new/delete" is a useful heuristic but not proof of a defect; RAII context matters. It runs clang-tidy/cppcheck and CMake build commands that execute project-controlled build logic. The pipeline to head can hide the build's exit code unless pipefail/status is preserved.
- **Decision:** Keep off-stack. If C++ is explicitly in scope, run pinned local tools in an isolated build environment and preserve exact exit codes.

### 2. csharp-reviewer — Defer as off-stack; adapt async/security checks selectively
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Nullable reference types, parameterized data access, disposal, async/cancellation, response DTO exposure and migration safety.
- **Limitations:** Some rules are overly prescriptive: ConfigureAwait(false) is not universally required in modern application code; methods over 50 lines or LINQ in hot paths are not automatically defects. A Path.GetFullPath plus naive string-prefix check can still confuse sibling paths unless containment is checked with path-relative semantics and separators. dotnet build/test/format commands execute project targets and may write artifacts.
- **Decision:** Keep off-stack. If .NET is introduced, adapt security and async checks to the actual framework/runtime and verify path containment with platform-aware tests.

### 3. dart-build-resolver — Defer as Flutter-specific; guard destructive generation and dependency changes
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Minimal fixes, repeated analyzer verification, stop after repeated failure and escalate platform/version conflicts.
- **Limitations:** Recommends pub get, build_runner with delete-conflicting-outputs, dependency_overrides, deletion of generated files and platform builds. These can change lockfiles, generated sources, dependencies and local build state. iOS signing/IPA and Android build paths depend on host/platform credentials. The null-safety example recommends bang/defaults as alternatives without domain semantics.
- **Decision:** Keep off-stack. Never run build_runner deletion or change dependencies automatically; inspect generated-file ownership and preserve lockfiles. Require explicit target platform and environment.

### 4. django-build-resolver — Defer as Django-specific; migrations and collectstatic are mutations
- **Frontmatter:** tools Read, Write, Edit, Bash, Grep, Glob; model hint sonnet.
- **Useful:** Diagnose import/config/dependency errors, inspect migration graph, use minimal diffs and verify after each change.
- **Limitations:** Commands such as migrate, makemigrations, collectstatic, pip/Poetry install and database checks can write files, change dependencies or mutate a connected database. The agent does not require a disposable DB or distinguish migration generation from migration application in every case. Dependency overrides and broad reinstall advice can create version drift.
- **Decision:** Keep off-stack. Require exact environment/database target, inspect migration SQL and backup/rollback before applying. Never run migrations or collectstatic against production as an automatic build fix.

### 5. django-reviewer — Defer as Django-specific; correct several overbroad checklist claims
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Review Django ORM/query behavior, transaction scope, migrations, serializer fields, permissions, pagination, task idempotency and security boundaries.
- **Critical limitations:** The checklist claims bulk_create without update_conflicts causes silent data loss; ordinary bulk_create does not silently upsert by default and typically raises on conflicts unless conflict options change behavior. It says every multi-step write sequence must use atomic(), which is too broad without a shared invariant. It groups upload extension/size validation with path traversal, which are distinct controls. Fixed "10,000 concurrent users" language is not evidence.
- **Decision:** Keep off-stack. Reuse only context-verified ORM, migration, authorization and task-idempotency checks if Django is used. Do not import its false-positive rules into general QA.

### 6. fastapi-reviewer — Defer as FastAPI-specific; good scoped review contract
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Focused scope/out-of-scope, Pydantic schema boundaries, async DB/HTTP usage, dependency overrides, auth, CORS and OpenAPI response models. It asks for tests checked and residual risk.
- **Limitations:** It recommends running pytest/ruff/mypy/uv checks without first proving they are installed or safely scoped. CORS with wildcard origins plus credentials is a concrete configuration issue, but CORS is still not authorization. It does not deeply cover tenant/object authorization or background job idempotency.
- **Decision:** Keep off-stack. Adapt its explicit scope/out-of-scope and residual-risk report format for any future FastAPI service; use installed, pinned tooling only.

### 7. flutter-reviewer — Defer as Flutter-specific; adapt architecture-aware review
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Detect chosen state management/routing/DI before reviewing; avoid enforcing a different architecture; review accessibility, native permissions, lifecycle, rebuilds and platform-specific security.
- **Limitations:** Its >80% confidence threshold is self-assessed, not calibrated. It suggests running Flutter analysis/build/test commands, which may download packages or build platform artifacts. A security handoff is a prompt instruction, not an enforced workflow transition.
- **Decision:** Keep off-stack. The architecture-detection-before-judgment pattern is transferable; any security handoff must be a real task/approval state, not just text.

### 8. fsharp-reviewer — Defer as F#/.NET-specific; adapt type-safety checks without style absolutism
- **Frontmatter:** tools Read, Grep, Glob, Bash; model hint sonnet.
- **Useful:** Exhaustive union matching, Result/Option boundaries, smart constructors, disposal, async correctness and migration checks.
- **Limitations:** It treats Seq in hot paths as inherently recomputed and recommends materialization; lazy sequences are not necessarily recomputed unless enumerated repeatedly, and materialization can increase memory. Fixed function/nesting line thresholds are heuristics. dotnet build/test/fantomas may execute build targets or write files.
- **Decision:** Keep off-stack. If F# is in scope, profile actual enumeration and allocation behavior before changing lazy sequences; preserve explicit error types and domain invariants.

## Cross-cutting conclusions

1. **Build commands are executable project code.** CMake, MSBuild, Flutter, Django and package-manager commands require an explicit target and isolated environment.
2. **Migration operations are not ordinary diagnostics.** Generate/review migration artifacts separately from applying them to a database.
3. **Language checklists can encode false positives.** Rules such as mandatory ConfigureAwait, atomic on every write sequence, or materialize every Seq need context.
4. **Dependency and generated-file changes require approval.** Do not use overrides, deletion flags or reinstall commands as automatic recovery.
5. **Path containment must be semantic.** A string-prefix check is not sufficient to prove a path remains inside a root.
6. **Toolchain absence is not permission to install.** Check package manifests and local tool versions before suggesting npx/pub/pip/dotnet installs.

## Execution boundary

- Eight complete agent definitions were read from the pinned upstream commit.
- No C++/C#/Dart/Django/FastAPI/Flutter/F# project, build, test, migration, package manager or external service was run.
- No dependency, lockfile, database, generated source, repository, credential or deployment was changed.

## Progress

- Previous verified agent inventory: 24/72.
- This batch: 8 additional agent definitions.
- **Cumulative agent definition review: 32/72.**
- **Remaining: 40/72.**
