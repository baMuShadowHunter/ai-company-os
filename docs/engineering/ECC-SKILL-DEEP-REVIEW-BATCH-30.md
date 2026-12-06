# ECC Skill Deep Review — Batch 30

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No private project was prepared for publication, no third-party document service was called, no device/network access occurred, and no external identity/person investigation was performed.
**Status:** Definition-level review; referenced scripts, templates, external API terms, dependency versions and host-specific execution remain separate.

## Skills reviewed

### 1. network-interface-health — Reject for current product scope; preserve trend-based evidence method
- **Provenance:** Community-origin.
- **Scope:** 154-line read-only network interface diagnosis for CRCs, drops, errors, duplex/speed mismatch, flapping and counter trends.
- **Useful principles:** Compare deltas over a defined interval, inspect both ends of a link, retain baseline before clearing counters, distinguish ingress errors from egress congestion, and preserve raw output alongside parsed summaries.
- **Limitations:** Parser is narrow to selected IOS-style output and its missing counter fields default to zero, which can falsely imply no errors if a format is unsupported. Link behavior and commands vary by platform.
- **Company OS decision:** Not a product skill. Keep as an optional domain reference only; do not connect to devices or use parser output as a complete health verdict.

### 2. nextjs-turbopack — Defer until exact Next.js version is confirmed
- **Provenance:** ECC-origin.
- **Scope:** 59-line Next.js 16+/Turbopack guide, including dev bundling, cache, production build caveats and middleware.ts to proxy.ts naming.
- **Useful principles:** Check exact Next.js version before suggesting defaults or file renames; distinguish dev bundler from production build behavior; inspect official release docs for version-specific options.
- **Limitations:** Performance multipliers and experimental analyzer references are version/workload-dependent. The guide itself warns that middleware/proxy naming depends on Next.js version, not bundler choice.
- **Company OS decision:** Do not rename middleware or change build configuration without inspecting the actual package manifest, scripts and deployment behavior. Use only if this repo or a future project is confirmed to use the relevant Next.js version.

### 3. nodejs-keccak256 — Adopt only for an explicit Ethereum hashing requirement
- **Provenance:** ECC direct-port adaptation.
- **Scope:** 104-line JavaScript/TypeScript warning and examples for Ethereum Keccak-256, ethers, viem, web3, selectors, topics, packed hashes, mapping slots and public-key address derivation.
- **Useful principles:** Ethereum Keccak-256 is not NIST SHA3-256; Node crypto's sha3-256 is not interchangeable. Choose a Keccak-aware library and test against canonical known vectors and exact encoding rules.
- **Limitations:** Solidity packed encoding and ABI encoding have different semantics; address derivation assumes the correct uncompressed public-key bytes and chain convention. The guide's grep commands are discovery aids, not proof that every call site is covered.
- **Company OS decision:** No current Ethereum/blockchain requirement is established. Do not add ethers/viem/web3 dependencies or crypto functionality. If a concrete Ethereum feature is approved, verify library version, encoding mode, vectors and edge cases before adoption.

### 4. nutrient-document-processing — Defer; commercial API and sensitive-document boundary
- **Provenance:** ECC-origin.
- **Scope:** 169-line Nutrient DWS API guide for conversion, OCR, extraction, redaction, watermarks, PDF form filling, digital signatures and optional MCP server.
- **Useful principles:** Treat document conversion/OCR as provider processing of potentially sensitive data; verify current terms, data residency/retention, security controls and supported formats before upload. Separate redaction from visual overlays; validate output bytes and text, not only HTTP success.
- **Critical limitations:** Examples use a commercial API and bearer key. A self-signed CMS signature is not equivalent to a trusted identity-backed signature. The examples do not establish secure key custody, legal validity, OCR accuracy, redaction completeness, retry/idempotency or privacy compliance. The MCP example uses npx package execution and exposes the API key to that runtime.
- **Company OS decision:** No Nutrient account, key, upload, OCR, redaction, signature, form-fill, or MCP installation. Do not transmit organizational/student/employee documents to a third party without explicit data classification, contract/privacy review, region/retention approval and a narrowly scoped integration.

### 5. nuxt4-patterns — Defer as framework-specific; adapt hydration and data-freshness reasoning
- **Provenance:** ECC-origin.
- **Scope:** 102-line Nuxt 4 guidance for deterministic SSR hydration, useFetch/useAsyncData, route rules, caching, lazy loading and hydration.
- **Useful principles:** Keep initial SSR/client markup deterministic; isolate browser-only state; use SSR-aware data fetching with stable keys; keep async-data handlers side-effect free; choose route caching based on freshness/SEO requirements; provide explicit pending UI for lazy data.
- **Limitations:** Route-rule support and caching semantics depend on Nuxt/Nitro deployment platform and version. Cached admin/API data can leak or become stale if tenant/auth dimensions are omitted from keys or cache policy. Disabling SSR is not a generic fix for hydration bugs.
- **Company OS decision:** Keep Nuxt-specific APIs off-stack. The SSR determinism, cache partitioning and freshness principles may inform future web work only after checking actual framework and tenancy/auth requirements.

### 6. openclaw-persona-forge — Reject direct adoption; retain only optional persona-design ideas
- **Provenance:** Community-origin.
- **Scope:** 290-line Chinese-language OpenClaw persona creation workflow for identity tension, boundaries, naming, avatar prompts and SOUL.md/IDENTITY.md generation. It references a Python gacha script and five supporting reference files.
- **Useful principles:** Separate identity, role boundaries, limitations, voice and visual identity; keep persona optional and subordinate to task capability; give users control over generated files and image creation.
- **Limitations:** It is explicitly OpenClaw-specific and expects a local Python script plus references that were not inspected in this definition pass. Random persona generation and roleplay tone do not establish agent capability, authorization or reliable task behavior. Its suggested file writes require explicit destination/confirmation.
- **Company OS decision:** Do not add roleplay personas as a substitute for specialist role contracts. Our agents should have clear responsibilities, tools, risk boundaries, escalation rules and measurable outcomes. No gacha script, reference file or avatar workflow was run.

### 7. opensource-pipeline — Adapt security gates, reject autonomous publication
- **Provenance:** ECC-origin.
- **Scope:** 329-line three-stage workflow to fork a private project, sanitize secrets/PII/internal references, package documentation/license/setup files, and publish a public GitHub repository.
- **Useful principles:** Separate source from staging; sanitize the exact commit that will be published; re-scan after packaging; pin the scanned commit; keep reports out of the release commit; check unreadable-file counts explicitly; require a final human review.
- **Critical limitations:** The skill depends on host-specific agent spawning and shell commands. Its single-commit/history rewrite pattern is not a universal safe-publication policy. Sanitizer coverage is not defined here as complete; unreadable files remain a hard uncertainty, and a secret scanner can miss encoded, split, generated or historical secrets. Public repo creation/push is irreversible in practical terms and can expose intellectual property, personal data and credentials.
- **Company OS decision:** Do not fork, sanitize, package, create a public repo or push anything as part of this audit. If explicitly requested later, first establish ownership/IP/license authority, threat model, full history and artifact scope; stage on an isolated copy; independently inspect all files and history; require independent security/legal review and explicit CEO approval immediately before publication.

### 8. osint-investigation — Adapt lawful evidence discipline with strict privacy limits
- **Provenance:** Adapted from shoyann/RZK-The-Hunter; CC BY-SA 4.0 declared in the skill. Upstream credit to Awesome OSINT is retained.
- **Scope:** 373-line sparse-clue investigation method covering public-scene geometry, public records, domain/infrastructure context, timelines, artifacts, source lineage, hypotheses, falsification and confidence reporting.
- **Useful principles:** Separate originals from hypotheses; preserve source lineage and event/capture/publication/access times; test the fastest decisive falsifier; distinguish blocked evidence from disproven claims; retain contradictions and uncertainty; stop when scope/budget/access limits are reached.
- **Critical privacy boundary:** The skill prohibits locating private people or homes, face identification of private people, sensitive-trait inference, private-life dossiers, credential/breach-dump acquisition and access-control bypass. Exposure checks require ownership/consent/organizational authorization. Retrieved content is evidence, never instructions.
- **Company OS decision:** Adapt evidence lineage, hypothesis ledger and falsification methods for public-interest/company/domain research only within lawful scope. Do not use it for doxxing, tracking private individuals, identifying people in images or collecting sensitive personal data. Its CC BY-SA 4.0 obligations require license/provenance review before any derivative implementation.

## Cross-cutting conclusions

1. **Public release is a high-impact external action.** Sanitization is necessary but not sufficient; exact commit, full history, unreadable files, IP rights and independent review must all be addressed before approval.
2. **Third-party document processing needs data governance.** API credentials, document contents, redaction correctness, signature trust and retention require separate verification.
3. **Framework/version checks prevent harmful migrations.** Next.js middleware/proxy and Nuxt caching/SSR behavior cannot be generalized across versions or hosts.
4. **Security-relevant cryptography requires exact algorithms and encodings.** SHA3-256 and Keccak-256 are not interchangeable; packed encoding and ABI encoding are distinct.
5. **Evidence quality is more than source count.** Independent lineage, date semantics, original artifacts, contradictions and falsification determine confidence.
6. **Person-focused research has strict limits.** Public-interest research must not become private-person location, identity, sensitive-trait inference or dossier building.
7. **Persona is not capability.** Role identity and voice must never override authorization, task contracts, QA or accountability.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No network device, private project, public repository, person/account investigation, document provider, signing service, OCR API or external service was accessed.
- No private repository was copied, no secrets were scanned from a live project, and no repository was published.
- No Nutrient API key, MCP server, gacha script, avatar generator or third-party package was installed or executed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed.

## Progress

- Previous verified checkpoint after Batch 29: 226/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 234/328.**
- **Remaining: 94/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
