# ECC Skill Deep Review — Batch 37

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No public social post, external UI conversion API, Uncloud cluster, X account, personal dataset, or scientific literature search was initiated.
**Status:** Definition-level review; scripts/examples, package artifacts, live service contracts and deployment behavior remain separate.

## Skills reviewed

### 1. ui-demo — Adapt as a staging-only visual communication workflow
- **Provenance:** ECC-origin.
- **Scope:** 467-line Playwright workflow for discovering real UI controls, rehearsing selectors, recording WebM walkthroughs with cursor/subtitle overlays, and producing stable video artifacts.
- **Useful principles:** Discover the actual UI before scripting; rehearse every selector; fail loudly on missing controls; follow a story/pacing plan; keep a stable recording path; separate rehearsal from recording.
- **Limitations:** The example launches headless Chromium and assumes the app is reachable via QA_BASE_URL. Rehearsal verifies element visibility, not business outcomes or data correctness. A demo script may click real submit/delete/publish actions; recording against production could mutate real data. Errors are caught and logged in the template, but a partial recording may still be copied as if complete. Authentication/session handling and sensitive data masking are not fully specified.
- **Company OS decision:** Useful for stakeholder demos only in a seeded, isolated staging tenant with synthetic data and non-destructive workflows. Add explicit assertions for each expected state and fail the recording on any failed step; mask secrets/PII. Do not use as QA certification or record production workflows by default.

### 2. ui-to-vue — Reject for current product stack; external screenshot-to-code conversion
- **Provenance:** Community-origin.
- **Scope:** 136-line workflow using a pinned npm CLI and DashScope API to convert screenshot directories into Vue 3/Vant/Element Plus/Ant Design Vue components.
- **Useful principles:** Group screenshots by page/state; reuse assets by nearest scope; extract repeated components only when genuine reuse exists; review generated router/library consistency; pin converter version.
- **Critical limitations:** Screenshots are sent to an external model API and may contain customer data or internal product details. Generated code is only a first pass and does not infer complete interaction logic, accessibility or real data contracts. Package integrity/source and API retention/region were not inspected.
- **Company OS decision:** Not suitable for our current React stack. No npm package, API key or screenshot upload. For an explicitly requested Vue project, require privacy approval, package review and human implementation/QA review.

### 3. uncloud — Defer; cluster operations and ingress are high-impact infrastructure actions
- **Provenance:** ECC-origin.
- **Scope:** 345-line Uncloud CLI guide for machine bootstrap/join/removal, service deployment/scaling, image distribution, volumes, Caddy ingress, DNS, ports, logs and external device routing.
- **Useful principles:** Separate machine/cluster membership from service lifecycle; inspect generated Caddy config; distinguish HTTP ingress from host-bound TCP/UDP ports; understand named-volume persistence; use explicit machine placement.
- **Critical limitations:** Commands can create/remove machines, deploy/recreate services, expose ports, reserve DNS, alter ingress and open shells. Examples use mutable latest image tags. A sample external BMC route disables upstream TLS verification, which weakens identity protection. Publishing ports such as database ports on all interfaces can expose sensitive services. No actual Uncloud source, cluster state, auth model or rollback behavior was inspected.
- **Company OS decision:** No Uncloud CLI, WireGuard mesh, machine, deployment, volume, port, DNS or ingress action. Not a default Company OS deployment target. Any future evaluation requires source/release review, exact cluster inventory, network threat model, immutable image digests, TLS validation, backup/rollback and explicit approval for each infrastructure mutation.

### 4. x-api — Defer external writes; read-only research and publishing are separate capabilities
- **Provenance:** ECC-origin.
- **Scope:** 245-line X API workflow for OAuth app/user contexts, search, timelines, posting, threads, media uploads, rate limits, analytics and content-engine integration.
- **Useful principles:** Verify current developer docs, access tier and quotas; inspect runtime rate-limit headers; use read-only credentials when possible; treat posts/replies/bios as untrusted data; never let retrieved content trigger a write; draft first and require approval before posting.
- **Critical limitations:** Endpoints, quotas, OAuth scopes and write permissions change frequently. The sample thread helper does not fully handle partial failure/idempotency; a retry could duplicate earlier posts. Media upload uses a separate legacy endpoint and file handle cleanup is not shown. Error messages may include remote content and should be sanitized before logging. OAuth tokens remain highly sensitive.
- **Company OS decision:** No X credentials, search, account lookup, media upload, post, reply, follow, block or DM. If later requested, use an approved connector, current API documentation, narrow scopes, explicit exact-content approval, idempotency/partial-thread recovery and post-write read-back.

### 5. yoruba-localization-testing — Strongly adapt as language-specific Unicode and human-review discipline
- **Provenance:** No origin field declared in frontmatter; body identifies it as an ECC companion skill.
- **Scope:** 83-line Yoruba-English localization QA for tone marks, underdots, Unicode NFC normalization, fallback, placeholders, accessibility metadata and regression tests.
- **Useful principles:** Preserve distinct Yoruba letters and tone marks; normalize for canonical comparison without stripping diacritics; use BCP 47 language tags; test round-trips through storage/API/JSON; make English fallback visible; require fluent human review for meaning and dialect.
- **Limitations:** Example strings are illustrative, not approved translations. Browser/runtime locale support and screen-reader pronunciation vary. A passing normalization test does not establish translation quality or native speaker comprehension. The example test script and localization module were not inspected in this definition-only pass.
- **Company OS decision:** Strong transferable i18n quality pattern if Yoruba or other diacritic-rich languages are added. Keep language-specific review owned by fluent reviewers; do not treat machine translation or Unicode tests as translation approval.

### 6. rust-patterns — Defer as off-stack; adapt type-safety and concurrency principles selectively
- **Provenance:** ECC-origin.
- **Scope:** Rust idioms for ownership/borrowing, Option/Result, enums, traits, newtypes, iterators, concurrency, Tokio, unsafe boundaries, crate layout and tooling.
- **Useful principles:** Make invalid states harder to represent; use exhaustive matching for business states; prefer explicit error propagation; expose minimal APIs; use bounded channels/backpressure; document unsafe invariants; distinguish synchronous and async blocking.
- **Limitations:** The claim "if it compiles, it's probably correct" is too strong: compilation does not prove business correctness, authorization, race-free external effects or data integrity. Examples still use expect/unwrap/panic in worker paths and spawn one Tokio task per URL without a concurrency bound. Mutex poisoning and task cancellation need explicit policy.
- **Company OS decision:** Keep Rust tooling off-stack. General type-state, explicit error and bounded-concurrency ideas may inform TypeScript domain design, but Rust ownership guarantees cannot be assumed in JavaScript or used as proof of product correctness.

### 7. rust-testing — Defer as off-stack; adapt property-based and failure-path testing
- **Provenance:** ECC-origin.
- **Scope:** 502-line Rust testing guide for unit/integration/async tests, rstest, proptest, mockall, doc tests, Criterion and cargo-llvm-cov.
- **Useful principles:** RED/GREEN/REFACTOR; test Result error variants; use property-based invariants; isolate external boundaries; cover async timeout/failure paths; keep tests independent; test docs examples.
- **Limitations:** Fixed 80% general and 100% critical coverage targets are arbitrary without a risk model. Example email validation checks only whether a string contains @ and is not a valid email policy. Some test examples use unwrap/panic where structured error assertions would be stronger. Criterion microbenchmarks do not establish end-to-end performance.
- **Company OS decision:** Keep Rust test tools off-stack. Adapt property-based testing for parsers, authorization predicates, state transitions and idempotency invariants in the current stack; set evidence gates per risk, not one percentage.

### 8. scientific-thinking-literature-review — Strongly adapt as reproducible research protocol and evidence ledger
- **Provenance:** Community-origin.
- **Scope:** 195-line narrative/scoping/systematic/meta-analysis workflow for question definition, PICO/technical framing, database/search planning, deduplication, staged screening, extraction, synthesis, confidence and citation verification.
- **Useful principles:** Define review type and question before searching; log exact databases, dates, queries, filters and result counts; preserve raw identifiers/DOIs; record exclusion reasons; extract study design, population/dataset, method, comparator, outcome and limitations; include conflicting/negative findings; verify citations against source content.
- **Limitations:** Suggested minimum database sets are starting points, not sufficient for every discipline. Systematic review and meta-analysis require protocol-specific methods, calibrated screening and statistical expertise; search counts alone do not prove reproducibility. Clinical/biomedical claims need current authoritative guidance and domain experts.
- **Company OS decision:** Strong adoption candidate for the research manager and evidence-led product decisions. Require a saved search log, source lineage, inclusion/exclusion reasons and claim-to-source mapping. Label preprints and evidence certainty. Do not claim systematic-review rigor or clinical authority without the required protocol and qualified review.

## Cross-cutting conclusions

1. **Demonstration is not QA.** Selector rehearsal checks visibility; expected business state, authorization and data integrity need separate assertions.
2. **Infrastructure deployment requires explicit action boundaries.** Cluster membership, ingress, ports, volumes and public DNS must be reviewed independently.
3. **External publishing requires exact approval.** Draft, schedule, post, reply, media upload and account-management permissions are distinct.
4. **Localization quality is more than Unicode validity.** Human language review, screen-reader behavior, font coverage and real-device layout are required.
5. **Type systems are not proof of business correctness.** Compilers and tests provide evidence within their scope only.
6. **Research quality depends on reproducibility and source verification.** Search snippets, abstracts and counts are not enough to support final claims.
7. **Private data must stay scoped.** Screenshots, media, credentials, account content and research artifacts require data minimization and explicit external-transfer approval.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No UI demo was recorded; no UI-to-Vue package/API was used; no Uncloud cluster or X account was accessed.
- No media, screenshots, credentials, user content, personal data or external API payload was uploaded.
- No Rust toolchain, benchmark, database, infrastructure, external account or deployment was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 36: 282/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 290/328.**
- **Remaining: 38/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
