# ECC Agent Deep Review — Batch 7

**Reviewed:** 2026-12-07  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Scope:** Eight agent prompt definitions. This review covers prompts and declared tools only; no sanitization scan, build, test, clinical check or infrastructure change was executed.

## 1. healthcare-reviewer

- **Declared tools/model:** Read, Grep, Glob; Opus.
- **Purpose:** Review healthcare software for clinical decision-support accuracy, PHI exposure, clinical data integrity and healthcare integrations.
- **Useful:** Read-only tools; emphasizes uncertainty escalation, malformed-input handling, audit trails, concurrency and PHI exposure paths. Calls out clinical scoring standards and FHIR/HL7 integration.
- **Limitations:** The checklist is not a clinical validation protocol. “No false negatives” is an aspirational safety goal, not a blanket acceptance criterion. It does not define authoritative source/version control for drug interactions, dose rules, ICD/SNOMED mappings or reference ranges; nor does it establish regulatory compliance merely by checking RLS, logs and storage. Blanket audit requirements depend on policy and architecture.
- **Company OS decision:** Healthcare-specific only. Treat findings as technical review, never clinical certification or regulatory approval. Require authoritative clinical references/version, qualified clinical owner sign-off, traceable test vectors, privacy threat model, tenant/facility isolation tests and explicit residual-risk acceptance.

## 2. homelab-architect

- **Declared tools/model:** Read, Grep; Sonnet.
- **Purpose:** Plan home/small-lab networks from actual hardware, goals and operator experience.
- **Useful:** Read-only planning role, capability check before recommendations, staged reversible changes, management-access safety and rollback prerequisites.
- **Limitations:** Example IP ranges/topology fields must not be mistaken for the user's actual network. Focused skill references require separate availability and content review. Planning cannot establish live device configuration or guarantee recovery.
- **Company OS decision:** Good pattern for low-risk planning roles: read-only inventory, explicit unknowns, staged plan and recovery prerequisites. Keep topology facts sourced from user inventory; do not generate copy-paste configuration until platform and rollback access are verified.

## 3. java-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve Java/Maven/Gradle compilation and dependency issues, with Spring Boot/Quarkus detection.
- **Useful:** Minimal-change intent, framework detection, stop conditions and separate Maven/Gradle guidance.
- **Limitations:** It can mutate dependencies and project configuration; commands include wrapper/system build execution, dependency resolution, extension addition, dev mode and native builds. Initial build-file detection only prints the first successful file and can miss multi-module or dual-build layouts. Commands may access private repositories, execute build plugins or download dependencies. Framework detection by substring is not robust version/variant detection.
- **Company OS decision:** Build fixes require scoped execution approval. Inspect wrapper, build files, settings, modules, JDK and framework/plugin versions first. Prefer offline/locked diagnostics; dependency and extension changes need explicit diff review and network authorization. Do not start dev mode or native build by default.

## 4. java-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Spring Boot/Quarkus Java code, persistence, security, concurrency, testing and workflow state machines.
- **Useful:** Framework-aware checklist includes SQL/command injection, persistence boundaries, reactive/blocking behavior, idempotency, illegal transitions and compensation failure.
- **Limitations:** A reviewer has broad Bash capability; build/verification commands execute project-controlled plugins and code. Some rules are stack/version-dependent and style preferences can be misreported as defects without project context. Framework detection by build-file substring is only a heuristic.
- **Company OS decision:** Read-only review by default. Bind findings to exact diff, framework and dependency versions. Tests/builds require an isolated environment and explicit command authorization. Separate security/correctness blockers from maintainability suggestions.

## 5. kotlin-build-resolver

- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Sonnet.
- **Purpose:** Resolve Kotlin/Gradle build, compiler and dependency failures.
- **Useful:** Minimal fixes, root-cause emphasis, no warning suppression without approval, bounded retry count and stop conditions.
- **Limitations:** Commands execute Gradle plugins and project code. Refresh-dependencies, clean, deleting project cache and debug builds mutate caches or consume resources; dependency resolution can access network repositories. Using '|| echo not configured' can mask genuine task failures as missing configuration. Compiler flags may not apply across Kotlin Gradle plugin versions or multiplatform targets.
- **Company OS decision:** Adopt bounded diagnosis, not the command list as an unconditional script. Inspect Gradle wrapper, plugin, Kotlin/JDK and module configuration first. Separate diagnostics from cache deletion and dependency refresh; require approval for network/dependency changes.

## 6. kotlin-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review Kotlin/Android/KMP architecture, coroutine/Flow safety, Compose, security and build practices.
- **Useful:** Read-only intent, structured concurrency and cancellation awareness, Android exported-component/WebView/storage checks, and explicit escalation for critical security issues.
- **Limitations:** Bash remains an unrestricted execution capability. Guidance around stateIn/WhileSubscribed, Compose side effects, stable lambda examples, domain boundaries and version catalogs is context-sensitive. Requiring domain to avoid Ktor or Room may suit some projects, not all.
- **Company OS decision:** Use as a Kotlin specialist with project-specific architecture constraints. Default to static review; allow tests only in an isolated, approved environment. Treat performance idioms as evidence-based findings, not blanket rules.

## 7. opensource-sanitizer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Second-stage read-only audit of an open-source fork for secrets, PII, internal references, dangerous files, configuration and Git history; generates a report and unreadable-file manifest.
- **Useful:** Independent second-stage review, scans history as well as working tree, avoids printing full secret values, treats incomplete binary classification as unknown, and documents important exclusions/limitations.
- **Critical limitations:**
  - Regex-based scans cannot prove absence of secrets. The prompt acknowledges printable base64/LFS payloads, unknown binary formats, symlink targets, zero-byte files and excluded directories/history cases that are not fully covered.
  - Step 7 excludes .git, node_modules and __pycache__ at any depth, symlink-reachable content and zero-byte files; Git history reports removed binary content only as a binary difference. A zero unreadable-file count is explicitly not proof of a clean repository.
  - Patterns can both miss credentials and flag legitimate public contact addresses, documented private IP examples, source maps or keys that are not secrets. Existence-only dangerous-file rules can reject intentional artifacts without understanding release policy.
  - The template says a PASS can clear a project for open-source release, while documented exclusions mean this scan cannot certify release safety. A human opening binary files is not a complete substitute for format-aware scanning, malware analysis or license/IP review.
  - The workflow asks for shell operations such as git log, find, file, dd and grep. Project paths, file names and repository contents are untrusted; execution needs a sandbox and safe argument handling. “Read-only” means source files are not edited, not that no filesystem writes occur: reports and manifests are generated.
- **Company OS decision:** Do not use this agent as release authorization or security certification. At most, use it as one evidence-producing scan stage. Require dedicated secret scanners, history-aware scanning, binary/archive and LFS scanning, symlink/submodule review, dependency/license/SBOM checks, provenance, independent human review and secret rotation where exposure is suspected. A PASS must be scoped to exact commit/tree, scanner versions and coverage; unresolved gaps must force INCONCLUSIVE/BLOCK, never PASS.

## 8. php-reviewer

- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Review PHP/Laravel code for security, typing, ORM usage, performance and maintainability.
- **Useful:** Covers mass assignment, raw SQL, command injection, deserialization, XSS, file upload validation, authorization and queue idempotency.
- **Limitations:** Broad Bash access contradicts a pure reviewer posture. PHPStan/Psalm/Pint/PHPUnit/composer audit commands execute project tools or may access external package advisories. Preferences such as final, readonly, strict_types, method length and a fixed requirement that all tools pass depend on PHP version, framework, project conventions and test setup.
- **Company OS decision:** Read-only by default; run only configured, version-compatible tools in an isolated environment. Do not treat formatting/static-analysis failures as security blockers unless project release policy defines them that way.

## Cross-agent conclusions

1. **High-stakes domain review requires external domain authority.** A healthcare code reviewer can identify technical risks but cannot certify clinical correctness or regulatory compliance.
2. **Sanitization is not a single-agent PASS/FAIL gate.** Regex scans and unreadable-file tallies are useful signals, but cannot prove a repository is safe to publish.
3. **Build agents need stronger execution boundaries.** Maven/Gradle commands may execute plugins, download dependencies, mutate caches and run arbitrary project code.
4. **Reviewer roles should be read-only by default.** Bash access must be task-scoped and independently authorized.
5. **Project/version context is mandatory.** Java, Kotlin, PHP and platform-specific checklists must be evaluated against actual runtime, framework and build-tool versions.
6. **Evidence must be scoped.** A review or scan verdict applies only to the exact commit, files, tools and checks actually inspected.

## Execution boundary

Eight agent prompt definitions were read from the pinned upstream commit. No agent was executed, no sanitization scan was run, no build/test/package command was executed, no shell operation or browser session was launched, and no upstream project was modified. No agent prompt was copied into Company OS.
