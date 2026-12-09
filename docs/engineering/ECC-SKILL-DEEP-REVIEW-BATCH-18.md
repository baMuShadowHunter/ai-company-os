# ECC Skill Deep Review — Batch 18

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No installation, scripts, integrations, billing actions, social actions or external services were executed.
**Status:** Definition-level review; referenced supporting assets and runtime enforcement remain separate.

## Skills reviewed

### 1. configure-ecc — Reject direct installation; adapt preview/confirm/verify workflow
- **Scope:** 207-line multi-harness setup and reconfiguration wizard. Routes Claude Code, Codex and Kimi through their distinct native lifecycle; inventories existing state; collects only supported choices; previews; confirms once; applies explicit flags; verifies actual installed state before showing success.
- **Useful principles:** Inventory before mutation; distinguish dry-run from apply; do not infer installation from UI labels; require explicit confirmation; preserve scope and hook distinctions across hosts; validate provider-reported values before passing them to commands; verify the resulting state independently.
- **Company OS decision:** Adapt this as a safe integration/connector setup pattern. Do not install ECC or run its setup commands in our product environment. Our own setup flows must be provider-specific, typed, previewable and independently verified; a successful command exit alone is not proof of correct configuration.

### 2. connections-optimizer — Reject default adoption; adapt review-first external communication controls
- **Scope:** X and LinkedIn graph analysis, prune/follow recommendations, warm-path discovery and channel-specific outreach drafts. It prefers review-first pruning and explicitly forbids automatic removal or message sending by default.
- **Useful principles:** Separate analysis from apply; preserve do-not-touch lists; explain each recommendation; treat 1st-degree relationships with more caution; prepare drafts rather than sending; select a communication channel based on context.
- **Company OS decision:** Not part of our core engineering runtime. Adapt the draft-before-send and per-action review principle to any future external communications workflow. Do not access or modify social accounts or send outreach without explicit account connection, scoped authorization and approval.

### 3. content-hash-cache-pattern — Adapt with stronger cache identity and isolation requirements
- **Scope:** SHA-256 content-addressed caching for expensive file extraction, chunked hashing, a separate cache service around pure processing functions, JSON serialization, and corruption-as-cache-miss behavior.
- **Useful principles:** Content identity survives file renames; content changes invalidate naturally; cache concerns should remain outside pure processing functions; corrupted cache entries should not crash the pipeline.
- **Company OS decision:** Useful for future Knowledge Factory document extraction and embedding pipelines, but the file hash alone is not a complete cache key. Include every output-affecting dimension: extractor/model/version, prompt/config, locale, tenant/security scope, normalization version and relevant metadata. Never share cached private content across tenants. Define retention, encryption, quotas, integrity checks, concurrency-safe writes, eviction and provenance. A cache hit must not imply source freshness or access authorization.

### 4. counterparty-channel-discipline — Strongly adapt as a runtime policy contract; do not mistake skill text for enforcement
- **Scope:** 171-line workflow for external/shared channels, audience classification, mention gating, participation consent, quiet/mute/defer behavior, output classification, trusted dispatcher grants, safe failure messages, communication autonomy and leakage prevention.
- **Critical principles:** Resolve destination identity from authenticated adapter facts and operator policy, not display names or model output. Mute before model/context/media work. Keep audience classification, participation consent and send permission separate. Re-check policy after formatting and before every send/edit/stream fragment. Unknown or malformed identities stay external-safe. Internal traces, secrets and filing notices are never counterparty content. Prices, contracts, legal matters, public posts, unverified claims and technical commitments remain draft-only; money movement, signing, credential entry, publishing and cross-counterparty disclosure are hard stops.
- **Important limitation:** The skill explicitly says it is a written workflow contract, not a second policy engine or executable transport guard. Its YAML example and prompt tests alone do not prove enforcement.
- **Company OS decision:** Strong candidate for our future messaging policy specification, enforced by one owning server-side runtime policy layer and tested at every delivery path. Preserve reason-coded responded/muted/deferred outcomes and transport evidence; suppression is not delivery. Do not build duplicate policy engines or enable messaging from this definition review.

### 5. cpp-testing — Defer as off-stack; adapt general test principles
- **Scope:** C++17/20 GoogleTest/GoogleMock, CMake/CTest, fixtures, deterministic tests, coverage, ASan/UBSan/TSan, fuzzing and flaky-test prevention.
- **Useful principles:** RED/GREEN/REFACTOR, isolated tests, dependency injection, fakes for stateful behavior, bounded waits instead of sleeps, deterministic fixtures, and sanitizers for memory/race defects.
- **Company OS decision:** Keep searchable for a future C++ subsystem. Do not add CMake, GoogleTest or sanitizer flags to the current JavaScript/TypeScript project. General testing principles may inform our engineering QA policy but must be implemented with the actual stack.

### 6. csharp-testing — Defer as off-stack; adapt general test principles
- **Scope:** .NET/xUnit, FluentAssertions, NSubstitute/Moq, WebApplicationFactory, Testcontainers, data builders, cancellation tokens, test organization and coverage.
- **Useful principles:** Arrange/Act/Assert, behavior-focused assertions, parameterized edge cases, integration tests against realistic infrastructure, explicit cancellation, and deterministic isolation.
- **Company OS decision:** Keep searchable for a future .NET service. Do not introduce .NET packages or commands into the current project. Be careful not to assume EF in-memory providers prove real PostgreSQL behavior; integration evidence must match the production dependency semantics.

### 7. customer-billing-ops — Defer as finance/support domain; require human-approved billing actions
- **Scope:** Customer subscription and invoice investigation, duplicate subscriptions, churn triage, billing portal recovery, refunds, cancellations and customer follow-up.
- **Useful principles:** Classify the issue before action; distinguish duplicate purchase from deliberate team seats; restore self-service first; separate customer remediation from product backlog work; minimize PII and never expose secrets/card details.
- **Company OS decision:** Not a core capability for the current AI Company OS build. If billing operations are ever added, use a dedicated connected billing provider, read-first investigation, exact customer/charge matching, explicit approval for refunds/cancellations, idempotent action records and audit trails. No customer billing action is authorized by this skill.

### 8. dart-flutter-patterns — Defer as off-stack
- **Scope:** 565-line Dart/Flutter patterns covering null safety, immutable/sealed state, async composition, widget architecture, BLoC/Riverpod/Provider, GoRouter auth guards, Dio networking, error handling and tests.
- **Useful principles:** Model loading/success/error states explicitly; guard UI context after asynchronous gaps; isolate rebuilds; use reactive auth state; prevent unbounded token-refresh retries; test with fakes and deterministic fixtures.
- **Company OS decision:** Keep searchable for a future Flutter client. Do not apply Flutter, Dart or package-specific assumptions to the current React/Node application. Validate API/package versions and security behavior against the actual target project before use.

## Cross-cutting conclusions

1. **Integration setup needs a verified lifecycle.** Inventory → preview → explicit confirmation → apply → independent state verification; different hosts must not be treated as interchangeable.
2. **External communication is a privileged side effect.** Audience trust, participation consent, content class and delivery authorization are separate checks, enforced at the transport boundary.
3. **Knowledge Factory caching must be tenant- and version-aware.** Content hash alone is insufficient when extraction settings, model versions, access scope or normalization change.
4. **Analysis and action must remain distinct.** Social pruning, outreach, billing refunds and cancellations require explicit per-action authority; drafts and recommendations are not execution.
5. **Testing guidance is stack-specific.** Preserve transferable principles while keeping C++, .NET and Flutter tooling out of the current stack.
6. **Unknown and skipped checks remain visible.** A command exit, policy prompt test, cache hit or muted message is not proof of correct setup, delivery, freshness or authorization.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No ECC installer, social network connector, messaging transport, cache implementation, billing provider, C++/.NET/Flutter package, hook or external integration was installed or executed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, customer account, social account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 17: 130/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 138/328.**
- **Remaining: 190/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
