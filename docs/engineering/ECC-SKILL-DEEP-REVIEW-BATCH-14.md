# ECC Skill Deep Review — Batch 14

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned upstream ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight additional complete `SKILL.md` definitions. No external package, payment service, MCP server, script or runtime was installed or executed.  
**Status:** Definition-level review; supporting references and implementation audits remain separate.

## Skills reviewed

### 1. `agent-payment-x402` — Reject direct adoption; retain selected control-plane principles
- **Provenance:** Frontmatter marks this skill `origin: community`; do not represent it as ECC-authored.
- **Scope:** 593-line workflow covering x402 payment clients and sellers, Base/EVM, Solana and X Layer, MCP integration, per-task/session budgets, allowlisted assets/recipients/origins, explicit user confirmation, and seller-side replay claims.
- **Useful principles:** The orchestrator owns spending policy; the agent cannot raise its own limit. Validate the server-supplied payment challenge (network, asset, recipient and amount), bind approval to exact origins and limits, reject unexpected redirects, fail closed when policy/claim infrastructure is unavailable, and reconcile uncertain paid operations rather than blindly retrying.
- **Important boundary:** This is not an authorization system we can transplant. Wallet custody, signing keys, facilitator trust, chain-specific settlement, token decimals, transaction finality, replay protection, accounting, refunds and operational monitoring require a dedicated financial threat model and independent implementation review.
- **Company OS decision:** No autonomous wallet, payment tool or payment skill should be enabled by this review. If paid external services are ever introduced, begin with a server-side budget and explicit CEO/user approval boundary, use a dedicated payment service, and require idempotent/reconcilable execution. Keep finance actions human-approved.
- **Review limitation:** Source examples and protocol/package versions are not independently validated against live vendor documentation. The skill itself warns that versions and facilitator coverage change. No payment was attempted.

### 2. `agent-sort` — Adapt
- Uses evidence from the actual repository (source files, package manifests, framework configs, CI, tests and integrations) to separate always-loaded DAILY guidance from searchable LIBRARY guidance.
- Requires an evidence row for each classification and distinguishes retaining a skill from loading it on every task.
- Its suggested install paths and parallel-agent workflow are harness-specific examples, not portable runtime instructions.
- **Company OS decision:** Adapt as a future skill-catalog curation policy: default to selective retrieval, record why a skill was selected, and avoid loading unrelated frameworks into every manager/specialist context. Do not create a second install system or claim parallel reviewers ran when they did not.

### 3. `ai-first-engineering` — Adopt principles
- Emphasizes planning quality, evaluation coverage and system-behaviour review over typing speed and anecdotal confidence.
- Calls for explicit boundaries, stable contracts, typed interfaces and deterministic tests; review should focus on regressions, security assumptions, data integrity, failure handling and rollout safety.
- **Company OS decision:** Use as an engineering governance principle. Every agent-produced change needs acceptance criteria and regression evidence appropriate to its risk. This short skill is guidance, not a substitute for concrete test plans or independent review.

### 4. `android-clean-architecture` — Defer as off-stack
- Covers Kotlin/Android/KMP layering, domain/use-case/repository separation, DTO/entity mapping, Room/SQLDelight, Ktor, DI, structured concurrency and convention plugins.
- **Company OS decision:** Keep searchable for a future Android/KMP codebase. Do not load or apply its Kotlin/Android assumptions to the current JavaScript/React/Node application.

### 5. `angular-developer` — Defer as off-stack
- Provides Angular-specific guidance across version-aware CLI usage, components, signals, forms, dependency injection, routing, accessibility, styling, testing and Angular MCP.
- Correctly stresses checking the target Angular version before using version-dependent APIs.
- **Company OS decision:** Keep in the searchable library only. Do not apply Angular signals, Signal Forms, CLI commands or Angular MCP assumptions to our current React application. Its instruction to always run `ng build` only applies inside an actual Angular project.

### 6. `api-connector-builder` — Strongly adapt
- Starts from at least two existing in-repository connectors and maps their layout, abstraction boundaries, auth/config, retries, pagination, registry wiring and test conventions.
- Requires the integration to be complete across config/schema, transport, mapping, entry point, registration, tests and documentation—not merely an HTTP client.
- Frontmatter says `origin: ECC direct-port adaptation`; this is provenance metadata, not a license grant.
- **Company OS decision:** Adopt the repo-first connector workflow for future GitHub, Supabase, Gemini and other provider integrations. Before implementation, inspect the existing integration pattern and authorization model. A connector schema must never be treated as permission to perform writes; enforce tenant identity, scope and approvals at the server-side action boundary. Record license/provenance before reusing any source text or code.

### 7. `article-writing` — Adapt
- Prioritizes concrete evidence and examples before explanation, a clear audience/purpose, a disciplined outline, and a final quality pass for unsupported claims and generic filler.
- Reuses an existing brand-voice profile rather than creating competing voice analyses.
- **Company OS decision:** Useful for CEO reports, product documentation and external articles. Keep factual claims tied to supplied/retrieved evidence, distinguish opinion from proof, and do not invent customers, metrics, credentials or outcomes.

### 8. `benchmark-methodology` — Adapt selectively
- Defines nine evidence-anchored competitor dimensions, consistent 1–5 rubrics, comparable profile cards, source links/screenshots, calibration across the competitor set, and explicit controls for self-reported claims, aesthetic affinity, recency and survivorship bias.
- It explicitly avoids a single composite score and requires the client's strategic-tension axes to be reported separately.
- Declares MIT license in frontmatter. Its scoring model is tailored to studio/agency positioning and should not be treated as a universal company/product benchmark.
- **Company OS decision:** Adapt the evidence, calibration and bias-control principles for competitive intelligence. Define product-specific dimensions and weights only after the decision question and competitor set are scoped. Do not copy its agency-specific dimensions or invent scores without source evidence.

## Cross-cutting conclusions

1. **Capability discovery should be evidence-driven.** The skill resolver should use repository/product facts and task context, not broad always-on prompts.
2. **Connectors must follow existing architecture.** Inspect existing providers, identity/authentication, error semantics, retries, pagination, registry and tests before adding a new integration.
3. **Skill guidance never grants authority.** Payment, email, GitHub writes, deployments and other side effects remain controlled by server-side authorization and explicit approval policies.
4. **Generated code needs stronger behavioural proof.** Acceptance criteria, regression tests, failure-path coverage and independent review matter more than style-only review.
5. **Off-stack skills remain searchable, not active by default.** Android and Angular guidance must not leak into the current React/Node stack.
6. **Research and communication need evidence discipline.** Competitor scores and written claims require sources, calibration and explicit uncertainty.
7. **Community and adaptation provenance must be retained.** In particular, `agent-payment-x402` is community-origin and `api-connector-builder` describes itself as a direct-port adaptation; neither origin label alone establishes permission to redistribute code.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No supporting scripts, dependencies, MCP servers, wallet SDKs, containers or payment infrastructure were installed or executed.
- No ECC source code or skill text was copied into product code.
- No product code, database, credentials, GitHub PR state, production configuration or deployment was changed by this review.

## Progress

- Previous checkpoint: 98/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 106/328.**
- **Remaining: 222/328.**
- This count is definition review only. Supporting references/scripts/tests, dependency and license verification, hooks, agents, commands, platform adapters, activation/runtime tests and first-party adoption remain separate work.
