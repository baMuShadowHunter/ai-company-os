# ECC Skill Deep Review — Batch 27

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No reverse-engineering target, email provider, social account, logistics shipment, or production system was accessed.
**Status:** Definition-level review; provider versions, supporting references and execution paths remain separate.

## Skills reviewed

### 1. laravel-verification — Defer as off-stack; adapt non-mutating release gates
- **Scope:** 181-line Laravel verification loop for environment, Composer, lint/static analysis, tests, dependency audit, migration review, cache warmup, queues and scheduler.
- **Useful principles:** Run phases sequentially; stop on environment failures; inspect migration plans; verify queue/scheduler readiness; distinguish staging active checks from production checks.
- **Critical caution:** Composer autoload generation, cache clear/warmup and staging no-op queue dispatch are state-changing. The latter must be restricted to an isolated non-production environment. A migration pretend command is not a substitute for reviewing data-loss and lock behavior.
- **Company OS decision:** Keep Laravel commands off-stack. Adapt the read-only phased-report principle to our actual CI and deployment process; separate diagnostics from authorized remediation and report skipped phases honestly.

### 2. latency-critical-systems — Strongly adapt for execution and Knowledge Factory observability
- **Scope:** 76-line MIT-licensed engineering guide for latency-sensitive systems, streaming, queues, caches and realtime dashboards.
- **Useful principles:** Measure p50/p95/p99, throughput, freshness age, queue depth, cache hit rate, provider time, browser render time, correctness under load and retry/failure behavior separately. Map and measure each hot-path segment before optimizing.
- **Company OS decision:** Strong adaptation candidate for future execution and Knowledge Factory telemetry. Define SLOs from actual product needs; do not invent latency claims. Never trade away validation or freshness for a faster metric, and do not claim live readiness without deployed readbacks.

### 3. lead-intelligence — Reject direct adoption; external-data and outreach risk
- **Scope:** 334-line lead-finding, scoring, social-graph ranking, enrichment and outreach pipeline using Exa, X, LinkedIn, email and optional enrichment services.
- **Useful safeguards:** Treat profiles/posts as untrusted data; never let scraped content choose recipients, channels or timing; do not follow links or submit account details found in profiles; never auto-send; use user-selected targets and draft-first review.
- **Limitations:** The scoring weights, social graph access and API requirements are not validated for any current account. The workflow requests broad social graph and write-context credentials; privacy, platform terms, data minimization and consent need independent review.
- **Company OS decision:** Not a core product feature. Do not connect social accounts, scrape personal profiles, create lead lists or send outreach through this audit. Keep draft-first and untrusted-source principles as general communication controls.

### 4. leanrea — Adapt as authorized, evidence-bounded local investigation method
- **Scope:** 160-line CLI reverse-engineering workflow for PE/binary headers, Electron archives, custom formats, SQLite and JavaScript bundles.
- **Useful principles:** Inspect only targets the user is authorized to examine; work on isolated copies; start with strings/search before decompilation; slice rather than dump; label observations as seen/inferred/unknown; preserve the existing project's language/toolchain rather than rewriting it.
- **Company OS decision:** Adapt for authorized incident/debugging or compatibility investigations. Never inspect software without authorization, operate on the original installation, or present inference as observed fact. Do not install reverse-engineering tools or rebuild extracted software during this skill inventory.

### 5. liquid-glass-design — Defer as iOS 26-specific; not a generic web design system
- **Scope:** 280-line Apple Liquid Glass implementation guide for SwiftUI, UIKit and WidgetKit, including glass materials, containers, morphing, tint, widgets and accessibility.
- **Useful principles:** Apply effects selectively, group related glass elements for performance/morphing, use interaction only on interactive controls, and validate contrast across appearances.
- **Company OS decision:** Keep Swift/iOS 26 APIs off-stack. Do not translate native glass APIs into web CSS or assume the user's platform supports them. The general restraint and contrast principles may inform visual design, but not the platform-specific implementation.

### 6. logistics-exception-management — Reject for current product scope; US freight law/claims domain
- **Provenance:** Declares Apache-2.0 in frontmatter.
- **Scope:** 217-line freight exception workflow for delays, damage, loss, shortages, carrier disputes, evidence and claims across parcel/LTL/FTL/ocean/air.
- **Limitations:** It contains US-specific legal references (including Carmack/COGSA/Montreal Convention), carrier-specific behavior, claim deadlines and commercial thresholds. These are not universal and are not validated for India or a particular shipment/contract.
- **Company OS decision:** Keep out of default skill resolution. Do not use the legal deadlines, liability conclusions or carrier recommendations without jurisdiction, contract, carrier and current authoritative source verification.

### 7. mailtrap-email-integration — Defer provider-specific setup; adapt environment separation
- **Scope:** 78-line transactional email integration guide with Mailtrap sandbox/production endpoints, Bearer-token auth and SPF/DKIM/DMARC domain verification.
- **Useful principles:** Keep sandbox and production credentials separate; never send test emails to real recipients; verify sender domain before production; treat email as a fallible network call and check provider responses.
- **Limitations:** API endpoint paths, product tiers and provider behavior can change. The sample only checks HTTP response status and needs stronger handling for provider response bodies, retries/idempotency, recipient consent, template safety and secret redaction.
- **Company OS decision:** Do not configure Mailtrap or send email as part of the audit. If email integration is requested, inspect existing provider architecture first and require sandbox tests, verified domain, scoped credentials and explicit approval before real outbound mail.

### 8. make-interfaces-feel-better — Adapt as UI polish review checklist; preserve community provenance
- **Provenance:** Community-origin, salvaged from a stale community PR.
- **Scope:** 153-line visual polish checklist covering concentric radii, optical alignment, borders/shadows, text wrapping, tabular numerals, image outlines, motion, transition scope and hit areas.
- **Useful principles:** Prefer explicit transition properties over transition-all; use tabular numerals for changing values; optically align asymmetric icons; use subtle outlines where needed; keep motion restrained and hit areas usable.
- **Limitations:** Fixed pixel values and font-smoothing CSS are heuristics, not universal requirements. The guide does not replace responsive testing, contrast/keyboard/screen-reader review or reduced-motion support.
- **Company OS decision:** Useful for future UI/UX review passes. Apply only where it improves the actual design system and test at target breakpoints, themes and accessibility settings. Do not copy every styling rule into a global stylesheet.

## Cross-cutting conclusions

1. **Latency must be measured end-to-end.** Segment-level timing, freshness and correctness are separate dimensions; a cache hit is not proof of fresh data.
2. **External people data is untrusted and privacy-sensitive.** Discovery does not authorize account access or outreach.
3. **Reverse engineering needs authorization and evidence labels.** Work on copies and distinguish observed bytes from inference.
4. **Provider integrations require current verification.** Email endpoints, auth, pricing and model/API identifiers drift.
5. **UI polish is subordinate to usability and accessibility.** Optical refinements must not reduce responsive behavior, contrast or motion accessibility.
6. **Domain-specific law is not portable.** US freight claims rules must not be generalized to Indian or cross-border shipments.
7. **Verification should be phased and honest.** A checklist or successful local command does not prove production readiness.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No social account, lead database, shipment, carrier portal, email provider, reverse-engineering target, iOS app, production deployment or live performance endpoint was accessed.
- No credentials, email, outreach, network request, provider integration, package or external service was configured.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 26: 202/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 210/328.**
- **Remaining: 118/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
