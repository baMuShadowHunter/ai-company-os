# ECC Skill Deep Review — Batch 32

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No Java/Quarkus, Rails, React Native app, dependency, container, database or production service was built, installed, run or modified.
**Status:** Definition-level review; referenced rules, executable assets, dependency versions and integration tests remain separate.

## Skills reviewed

### 1. quarkus-patterns — Defer as Java/Quarkus stack; adapt event and transaction boundaries
- **Provenance:** ECC-origin.
- **Scope:** 724-line Quarkus 3.x/Camel/Panache guide for service layering, event routing, file processing, REST, repositories, transactions, async work, caching, YAML profiles, health checks and Maven dependencies.
- **Useful principles:** Validate before persistence; separate REST/service/repository concerns; use DTOs and explicit exception mapping; scope transactions to use cases; keep profile configuration explicit; distinguish liveness from readiness; monitor async failures.
- **Critical limitations:** Examples combine Quarkus, Camel, RabbitMQ, Panache, S3 and Logback assumptions. Some samples publish asynchronously from within a transactional service; this creates a dual-write gap unless backed by a durable outbox/reconciliation strategy. Dev/test profiles use drop-and-create and must never leak into production. File route paths and log payloads need validation/redaction. Dependency versions and APIs require compatibility checks.
- **Company OS decision:** Keep Java/Quarkus/Camel off-stack. Adapt service boundaries, health semantics and durable event publication principles only to the existing Node/Postgres runtime. Do not treat async publish or logging an event as proof of durable delivery.

### 2. quarkus-security — Defer as framework-specific; adapt threat model, reject unsafe snippets
- **Provenance:** ECC-origin.
- **Scope:** 469-line Quarkus security guide for JWT/OIDC, roles, ownership checks, Bean Validation, parameterized Panache, BCrypt, CORS, Vault, rate limiting, headers, audit and dependency scanning.
- **Useful principles:** Authentication is not authorization; resource ownership needs an explicit check; validate DTOs; parameterize SQL; scope CORS; protect secrets; audit sensitive operations; test authorization paths.
- **Critical limitations:** The custom JWT example contains a validateToken stub that always returns true and is not production authentication. The in-memory per-process rate limiter is not distributed and can grow without bound by client key. Trusting forwarded addresses requires correctly configured trusted proxies. The legacy X-XSS-Protection header is obsolete and should not be treated as an effective modern XSS defense. Static role annotations alone do not prove tenant/resource authorization.
- **Company OS decision:** Do not copy Quarkus snippets. Adapt threat categories to Express, Supabase Auth/RLS, server-side tool authorization and browser controls. Treat the sample authentication stub as explicitly nonfunctional; never reuse it as validation.

### 3. quarkus-tdd — Defer as off-stack; adapt deterministic, layered QA
- **Provenance:** ECC-origin.
- **Scope:** 813-line Quarkus 3.x TDD guide covering JUnit 5, Mockito, REST Assured, Camel route tests, async tests, database integration, JaCoCo and coverage thresholds.
- **Useful principles:** RED/GREEN/REFACTOR; isolate unit tests; verify API validation and status codes; test real database semantics separately; test route message content/error paths; assert async success and failure; verify forbidden calls do not happen.
- **Limitations:** Fixed 80% line/70% branch thresholds are generic, not universal quality measures. Mocked services and in-memory/H2 tests cannot establish PostgreSQL RLS, locking, transaction isolation, RabbitMQ delivery or deployed health. Some sample tests wrap API calls in a transaction without proving external effects or cross-transaction visibility.
- **Company OS decision:** Keep JUnit/Mockito/REST Assured/JaCoCo off-stack. Transfer test-layer separation, negative assertions and deterministic async testing to the current TypeScript/Supabase stack; define risk-based gates per behavior, not one arbitrary percentage.

### 4. quarkus-verification — Defer as off-stack; adapt phased verification with non-mutating defaults
- **Provenance:** ECC-origin.
- **Scope:** Quarkus verification loop for Maven/Gradle build, static analysis, tests/coverage, dependency scan, ZAP, GraalVM native compile, load tests, health checks, container build/scan, config and docs.
- **Useful principles:** Separate build, static analysis, unit/integration tests, security scanning, deployment readiness and documentation evidence; stop on failures; report each phase; measure p50/p95/p99, throughput and error rate.
- **Critical limitations:** The workflow includes high-impact or externally stateful operations: Docker runs, native builds, load tests, container image builds, external scanner downloads, Sonar uploads, Codecov upload and network requests. It does not define target isolation or explicit authorization for these actions. Sample CI references floating action tags and require supply-chain pinning/current version validation. A successful build/test/scan cannot establish production readiness by itself.
- **Company OS decision:** Do not run Quarkus/Maven/Docker/ZAP/GraalVM commands. Adapt phased evidence reporting to existing CI; distinguish read-only checks from network, upload, build, deployment and load-test actions; pin third-party CI actions to reviewed immutable references.

### 5. rails-patterns — Defer as framework-specific; adapt idempotent jobs and service outcomes
- **Provenance:** Community-origin.
- **Scope:** 476-line Rails 7.1+/8 guide for skinny controllers, service/form/query objects, ActiveRecord, jobs, ViewComponent, Hotwire, N+1 prevention, callbacks and the Solid stack.
- **Useful principles:** Keep controllers thin; return explicit result objects; use transactions for multi-record writes; pass IDs to jobs; make jobs idempotent with explicit retry/discard behavior; avoid hidden side effects in callbacks; prevent N+1 queries; use concerns only for genuinely shared behavior.
- **Limitations:** Rails-specific directory conventions and thresholds (e.g. controller/model line/method counts) are heuristics. The service example catches notification failures but a durable outbox is stronger than best-effort enqueue. The job example relies on both a unique database idempotency key and provider-side idempotency to cover retry windows; without provider support, external duplicate effects remain possible.
- **Company OS decision:** Keep Rails/ActiveRecord/Hotwire off-stack. Adapt explicit result contracts, durable jobs, idempotency, transactional boundaries and avoidance of hidden callbacks to our existing execution architecture.

### 6. rails-security — Defer as framework-specific; strong security review reference
- **Provenance:** Community-origin.
- **Scope:** 525-line Rails security guide covering production config, sessions, account recovery, object authorization, strong parameters, SQLi, XSS, CSRF, uploads, webhooks, CORS, secrets, untrusted job boundaries and dependency scanning.
- **Useful principles:** Rotate sessions on login/privilege changes; scope record lookups to authorized owners; keep role/tenant identifiers out of request-controlled permit lists; allowlist dynamic SQL identifiers; preserve CSRF except narrowly authenticated webhooks; validate uploaded bytes rather than trusting MIME metadata; authorize every file download; verify webhook signatures in constant time; re-scope job IDs inside workers.
- **Critical limitations:** Rails APIs and Active Storage behavior are version-specific. The sample upload magic-byte check supports only a narrow set of formats and is not malware scanning or complete format validation. Signed storage URLs are bearer capabilities; their lifetime and exposure need explicit handling. Webhook examples still require payload schema validation, event idempotency and durable processing. The example CSP must be adapted to the app's actual assets.
- **Company OS decision:** Do not import Rails code. Strongly adapt object/tenant authorization, secure upload handling, webhook idempotency, job re-authorization and secret hygiene as review prompts for the real Node/Supabase stack.

### 7. react-native-patterns — Defer as mobile-specific; adapt state separation and secure client boundaries
- **Provenance:** ECC-origin.
- **Scope:** 327-line React Native/Expo guide for Expo Router, validated route params, server/client/form state, TanStack Query, Zod, virtualized lists, styling, native APIs and secure storage.
- **Useful principles:** Keep route files thin; validate deep links and external payloads; separate server cache from local UI state; use loading/error/empty states; virtualize long lists; store tokens in platform secure storage; clean up native subscriptions; check native dependency compatibility with the New Architecture.
- **Limitations:** Assumes managed Expo, Expo Router and current SDK/New Architecture behavior. SecureStore reduces local token exposure but does not make client authorization trustworthy. The sample location hook requests device location, a sensitive permission requiring a clear product purpose and consent. Cache keys must include user/tenant identity and be cleared on logout/account change.
- **Company OS decision:** Not a current mobile implementation target. Adapt server/client state separation and route validation only if a React Native app is introduced. Do not add native dependencies or request device permissions as part of the Company OS web product.

### 8. react-patterns — Strongly adapt as a React/TypeScript engineering baseline, with version checks
- **Provenance:** ECC-origin.
- **Scope:** 343-line React 18/19 guidance for pure rendering, side-effect boundaries, hooks, state location, Server/Client Components, Suspense, forms/actions, data fetching, composition, performance and accessibility.
- **Useful principles:** Derive state during render rather than synchronizing it through effects; keep side effects outside render; follow top-level hook rules and cleanup; default to local state; choose server/client state ownership deliberately; use semantic HTML and keyboard/focus support; profile before memoizing; virtualize long lists.
- **Limitations:** React Server Components, server actions and useOptimistic are version/framework-dependent; server-only operations must never leak into client bundles. The example one-off fire-and-forget fetch is not appropriate for durable or auditable Company OS actions. The fixed ~50-item virtualization threshold is a heuristic, not a universal cutoff.
- **Company OS decision:** Strong adoption candidate for frontend quality standards. Confirm installed React version and framework first; preserve existing component conventions. Use React 18/19 features only where supported. All consequential writes require server authorization, idempotency and read-back evidence—not client-side optimism alone.

## Cross-cutting conclusions

1. Authorization is resource- and tenant-specific. Authentication, roles, route guards and client state do not replace server-side ownership and tenant checks.
2. Async event delivery must be durable. A transaction plus an async publish call is not atomic; use an outbox/queue with idempotency and reconciliation for critical events.
3. Verification phases must distinguish action risk. Static analysis and tests differ from network scans, load tests, external uploads, image builds and deployment.
4. Client UI is not a security boundary. Optimistic UI, secure local storage and validated route params do not grant server-side permission.
5. Version-specific APIs need repository evidence. Quarkus, Rails, React and Expo examples cannot be applied without inspecting actual package/runtime versions.
6. Coverage thresholds are signals, not proof. Measure critical branches, authorization, concurrency, failure recovery and real database behavior.
7. Accessibility and lifecycle behavior belong in implementation tests. Keyboard/focus, native permission, subscriptions, reduced-motion and loading/error/empty states are functional requirements.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No Java/Quarkus, Ruby/Rails or React Native project was built or modified.
- No Maven/Gradle/Ruby/Expo dependencies were installed.
- No database, RabbitMQ, S3, device location, container, ZAP target, load-test target or production endpoint was accessed.
- No CI workflow, security configuration, authentication, deployment or external service was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 31: 242/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 250/328.**
- **Remaining: 78/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
