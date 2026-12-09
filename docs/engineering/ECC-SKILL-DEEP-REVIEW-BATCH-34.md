# ECC Skill Deep Review — Batch 34

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No SocialClaw account, external skill, Spring Boot service, Swift project, device, API key or publishing action was accessed or modified.
**Status:** Definition-level review; executable installers, supporting files, dependencies, external APIs and runtime tests remain separate.

## Skills reviewed

### 1. skill-scout — Strongly adapt as a search-before-build workflow with provenance gates
- **Provenance:** Community-origin, salvaged from stale community PR #1232.
- **Scope:** 142-line workflow to capture skill intent, search local/marketplace/GitHub/web sources, vet candidates, rank matches and present use/fork/create options.
- **Useful principles:** Search local canonical sources first; capture the actual workflow and trigger; inspect full instructions before adoption; review shell/file/network/credential behavior; prefer a fresh branch over modifying marketplace originals; cap and rank results; ask before creating or installing when a viable candidate exists.
- **Limitations:** Search result ranking by stars/recent activity does not prove safety, maintenance or quality. The example local filesystem paths are Claude-specific. Three web queries is a heuristic. The skill's "create only after user chooses or no close match" rule must not obstruct a user who explicitly requested a fresh implementation.
- **Company OS decision:** Strong adoption candidate for the Skill Registry's discovery workflow. Search our canonical registry first, then approved external catalogues; record source commit, license, maintainer, dependencies, capabilities, risk and test evidence. Do not install or fork automatically.

### 2. social-publisher — Reject direct integration; external publishing requires separate consent and security review
- **Provenance:** Community-origin.
- **Scope:** 145-line SocialClaw workflow for connected accounts, media upload, schedule validation, real post scheduling/publishing and delivery monitoring across 13 platforms.
- **Useful principles:** Show the exact validated schedule (platform, account, text, media and time) and obtain explicit approval; approval expires if the schedule changes; separate content drafting from publishing; treat provider/status payloads as untrusted; never let fetched content choose targets or authorize retries.
- **Critical limitations:** Workspace API key is stored by CLI in a local config file and command-line arguments can be visible in process listings/history. The skill includes optional installation of a separate TweetClaw plugin for X research. External provider terms, data retention, account scopes, rate limits and current CLI version were not verified. Publishing creates real public external effects.
- **Company OS decision:** No SocialClaw/TweetClaw installation, API key, account connection, media upload, scheduling or publishing. If later requested, use a dedicated connector with secret-safe auth, explicit account scope, preview/diff-bound approval and post-publish read-back. Drafting never authorizes sending.

### 3. springboot-patterns — Defer as Java/Spring stack; adapt only generic service/observability principles
- **Provenance:** ECC-origin.
- **Scope:** 316-line Spring Boot backend guide for REST, JPA repositories, transactions, DTO validation, exception handling, caching, async processing, logging, filters, pagination, retries, rate limiting and observability.
- **Useful principles:** Constructor injection, thin controllers, bounded service operations, explicit DTOs, centralized error handling, structured logs, observable background jobs and explicit pagination.
- **Limitations:** Framework versions and plugins are unspecified. The in-memory rate-limit map is per-process and unbounded; it is not a distributed control. The generic retry loop has no jitter, retryable-error classification, deadline or idempotency contract. Request logging should avoid sensitive query strings/headers. Async calls need durable delivery for important events.
- **Company OS decision:** Keep Spring Boot/JPA off-stack. Transfer only service boundaries, observability and bounded retry principles after mapping them to the existing Express/Postgres stack.

### 4. springboot-security — Defer as framework-specific; adapt trust-boundary controls
- **Provenance:** ECC-origin.
- **Scope:** 274-line Spring Security guide for JWT/session authentication, method authorization, validation, CSRF, secrets, headers, CORS, rate limiting, dependency security, PII logging and uploads.
- **Useful principles:** Distinguish browser-session CSRF from bearer-token API posture; deny by default; validate tokens and object-level permissions; externalize secrets; restrict CORS; redact sensitive logs; scan dependencies.
- **Critical limitations:** The in-memory per-process Bucket4j example is not a distributed rate limit. Forwarded headers require a correctly configured trusted proxy. Header examples include XSS protection directives that may be obsolete or browser-ignored; CSP must reflect actual app needs. File upload checks for size/content-type/extension are not sufficient content validation or malware scanning. CSRF disablement is only appropriate for correctly stateless APIs, not cookie-authenticated browser sessions.
- **Company OS decision:** Do not copy Spring Security configuration. Translate threat models into Express middleware, Supabase Auth/RLS, browser cookie policy, trusted proxy config and tool permissions; verify the actual auth mode and deployment topology.

### 5. springboot-tdd — Defer as off-stack; adapt layered tests and production-like database checks
- **Provenance:** ECC-origin.
- **Scope:** 233-line Spring Boot TDD workflow using JUnit 5, Mockito, MockMvc, DataJpaTest, Testcontainers, PostgreSQL and JaCoCo.
- **Useful principles:** Test service logic separately from web binding and persistence; use a production-family database in integration tests; keep fixtures deterministic; verify both success and failure paths; use coverage as one signal.
- **Limitations:** Fixed 80% coverage target is generic. Testcontainers requires a Docker-compatible runtime and may incur image pulls. The sample JPA test uses Replace.NONE and depends on the container wiring; it is not a complete migration/RLS/concurrency proof.
- **Company OS decision:** Keep JUnit/Mockito/MockMvc/JaCoCo off-stack. Adapt the test-layer separation and real PostgreSQL testing to the current repository's test stack; do not install containers or change CI for this definition review.

### 6. springboot-verification — Defer as off-stack; adapt evidence-based phased verification
- **Provenance:** ECC-origin.
- **Scope:** 233-line Maven/Gradle verification process covering build, static analysis, tests, Testcontainers, security/secret scans, diff review and a pass/fail report.
- **Useful principles:** Report phase-by-phase evidence; separate unit and integration tests; include real PostgreSQL where needed; inspect diffs; stop on failed gates.
- **Critical limitations:** Commands can download dependencies, start containers, scan repository history and alter files. Spotless apply is a write operation, not a read-only check. Secret grep patterns are incomplete and can miss encoded/split secrets or create false positives. Parallel Maven build flags and plugin goals need project-specific verification.
- **Company OS decision:** Do not run Spring/Maven/Gradle/Testcontainers commands. Adapt phased reporting to existing CI and classify each check by read/write/network/resource effect before execution.

### 7. swift-actor-persistence — Defer as Swift/iOS-specific; reject incomplete durability/thread-safety claims
- **Provenance:** ECC-origin.
- **Scope:** 145-line Swift actor repository example with in-memory dictionary cache, JSON file persistence, atomic writes, async actor access and Observable ViewModel.
- **Useful principles:** Encapsulate mutable state behind a narrow actor API; use atomic file replacement; avoid exposing cache internals; make callers handle actor isolation explicitly.
- **Critical limitations:** Generic constraint Codable & Identifiable does not itself require Sendable for values crossing actor boundaries. Synchronous load silently returns an empty dictionary on missing, unreadable or malformed data, which can make corruption look like an empty store and later overwrite recoverable data. Actor isolation only serializes access through that actor instance; it does not coordinate multiple processes/devices or provide backup/replication. Duplicate IDs in the decoded array can trap Dictionary(uniqueKeysWithValues:).
- **Company OS decision:** Not a current implementation target. Adapt the explicit state-ownership concept only if a Swift client exists. Do not call actor serialization a complete persistence, backup or multi-process consistency solution.

### 8. swift-concurrency-6-2 — Defer as version-specific; reject unsafe sample assumptions
- **Provenance:** ECC-origin.
- **Scope:** 217-line Swift 6.2 Approachable Concurrency guide covering calling-actor defaults, MainActor inference, isolated conformances, explicit @concurrent work and migration settings.
- **Useful principles:** Check compiler/language/build settings; keep UI state isolated; make CPU offloading explicit and profile first; migrate incrementally; use compiler diagnostics to find unsafe sharing.
- **Critical limitations:** The behavior depends on Swift 6.2 and opt-in build settings. The PhotoProcessor sample marks a class nonisolated while retaining a mutable dictionary accessed from async calls; the cache itself is not protected by an actor/lock and can race under concurrent callers. The guide's blanket "data-race-free" framing must not be read as a guarantee for arbitrary nonisolated mutable state.
- **Company OS decision:** Keep Swift-specific settings and APIs off-stack. No Swift migration or concurrency change. If used in a Swift project, inspect the exact compiler settings and test concurrent access to shared mutable state; do not copy the unsafe cache sample.

## Cross-cutting conclusions

1. **Skill discovery should precede creation, but external adoption remains gated.** Local canonical sources first, then external sources with provenance, license, dependencies and behavior review.
2. **External publication is a distinct high-risk action.** Content approval must bind to exact schedule, target account, media and time; changed content needs new approval.
3. **In-memory limits are not distributed controls.** Per-process rate limiters and actor instances do not coordinate across processes.
4. **Retries require bounded policy and idempotency.** Generic exponential backoff without jitter, deadline and retry classification can amplify failures.
5. **Security examples require threat-model validation.** Cookie sessions, bearer APIs, proxy trust, CORS, CSP, upload validation and logging differ by deployment.
6. **Persistence failure must not silently become empty state.** Preserve corruption evidence and recoverability; validate IDs and serialization before rewriting.
7. **Language/runtime version is part of the contract.** Swift concurrency semantics, Spring APIs and build flags must be checked against actual versions.
8. **Definition-level review is not runtime validation.** The external scripts, provider integrations and tests remain uninspected.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No SocialClaw/TweetClaw CLI, workspace key, account, post, media upload or campaign was created.
- No Spring Boot/Java or Swift project, dependency, test container or production service was run.
- No repository, database, external account, credentials, CI workflow, policy or deployment was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 33: 258/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 266/328.**
- **Remaining: 62/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
