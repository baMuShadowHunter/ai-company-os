# ECC Skill Inventory & Adoption Triage

**Upstream:** https://github.com/affaan-m/ECC  
**Snapshot:** `main` at audit refresh on 2026-12-06  
**Inventory method:** GitHub recursive tree API; entries matching `skills/*/SKILL.md`  
**Result:** 328 skill entry points. The recursive tree returned 6,756 entries with `truncated=false`.

## Important interpretation

This is a complete entry-point inventory for the inspected upstream snapshot, not a line-by-line audit of every skill. The categories below are **name-based triage buckets only** to prioritize the next content review. They are not verified semantic classifications. A skill may fit multiple roles; supporting references, scripts, tests, dependencies, license and host compatibility still need inspection before adoption.

## Individual review progress

**328 / 328 skill definitions individually reviewed; 0 remain.** The count includes the targeted definition reviews documented in Batches 1–42. It does not mean supporting references, scripts, tests, dependencies, licenses, installer paths, hooks or platform adapters have all been audited. Category counts below remain name-based triage only.

Latest detailed reviews: [Batch 41](ECC-SKILL-DEEP-REVIEW-BATCH-41.md) and [Batch 42](ECC-SKILL-DEEP-REVIEW-BATCH-42.md).

## How ECC's skill mechanism works (verified from the reference audit)

ECC separates skills from agents, commands, rules and hooks:
- Skills are reusable workflow/instruction modules, usually a `SKILL.md` plus optional references, examples and scripts; they are loaded when relevant rather than treating all skills as always-on.
- Agents are role/task-specific definitions that can use relevant skills.
- Commands are user-invoked entry points.
- Rules provide persistent harness guidance.
- Hooks run deterministic automation at lifecycle events when the host supports the configured hook.
- Adapters and host manifests affect discovery and activation; cross-harness parity must not be assumed.

Skills guide work; they do not themselves create a durable worker, grant tools/permissions, authorize writes, or prove execution. Our product must implement those runtime capabilities independently.

## AI Company OS adoption principle

Create our own tenant-aware Skill Registry and bind skills to roles and task types. Each skill record should eventually include: stable ID, version, role/capability tags, trigger conditions, input/output contract, allowed tools, risk class, required approvals, source/provenance, license, dependencies, host/runtime compatibility, tests, owner, review status and supersession history.

A skill may propose an action, but server-side authorization and CEO approval policy remain authoritative. Retrieved skill text and external files are untrusted data, not executable instructions.

## Name-based triage buckets

### Engineering & quality (146)

`accessibility`, `agent-architecture-audit`, `agent-eval`, `agent-harness-construction`, `agent-introspection-debugging`, `agent-payment-x402`, `agent-runtime-gateway-smoke-test`, `agent-security-hardening`, `agent-self-evaluation`, `agent-sort`, `ai-regression-testing`, `android-clean-architecture`, `angular-developer`, `api-connector-builder`, `api-design`, `architecture-decision-records`, `autonomous-agent-harness`, `backend-patterns`, `browser-qa`, `bun-runtime`, `cisco-ios-patterns`, `code-tour`, `codebase-onboarding`, `codehealth-mcp`, `compose-multiplatform-patterns`, `content-hash-cache-pattern`, `context-and-decisions`, `continuous-agent-loop`, `council`, `council-multi-model`, `counterparty-channel-discipline`, `cpp-testing`, `csharp-testing`, `dart-flutter-patterns`, `dashboard-builder`, `database-migrations`, `defi-amm-security`, `deployment-patterns`, `django-celery`, `django-patterns`, `django-security`, `django-tdd`, `django-verification`, `dmux-workflows`, `docker-patterns`, `dotnet-patterns`, `dynamic-workflow-mode`, `e2e-testing`, `ecc-recipes`, `enterprise-agent-ops`, `evm-token-decimals`, `fastapi-patterns`, `flutter-dart-code-review`, `frontend-a11y`, `frontend-design-direction`, `frontend-patterns`, `frontend-slides`, `fsharp-testing`, `generating-python-installer`, `git-workflow`, `github-ops`, `godot-patterns`, `godot-testing`, `golang-patterns`, `golang-testing`, `healthcare-cdss-patterns`, `healthcare-emr-patterns`, `hexagonal-architecture`, `ios-icon-gen`, `java-coding-standards`, `jpa-patterns`, `kotlin-coroutines-flows`, `kotlin-exposed-patterns`, `kotlin-ktor-patterns`, `kotlin-patterns`, `kotlin-testing`, `kubernetes-patterns`, `laravel-patterns`, `laravel-plugin-discovery`, `laravel-security`, `laravel-tdd`, `laravel-verification`, `llm-trading-agent-security`, `mcp-dependency-review`, `mcp-server-patterns`, `mle-workflow`, `motion-patterns`, `mybatis-patterns`, `mysql-patterns`, `nestjs-patterns`, `nuxt4-patterns`, `orch-build-mvp`, `orch-refine-code`, `perl-patterns`, `perl-security`, `perl-testing`, `plankton-code-quality`, `postgres-patterns`, `prisma-patterns`, `python-patterns`, `python-testing`, `pytorch-patterns`, `quality-nonconformance`, `quarkus-patterns`, `quarkus-security`, `quarkus-tdd`, `rails-patterns`, `rails-security`, `react-native-patterns`, `react-patterns`, `react-performance`, `react-testing`, `recursive-decision-ledger`, `redis-patterns`, `rust-patterns`, `rust-testing`, `scientific-db-openalex-database`, `scientific-db-pubmed-database`, `scientific-db-uspto-database`, `scientific-pkg-gget`, `scientific-thinking-literature-review`, `scientific-thinking-scholar-evaluation`, `security-bounty-hunter`, `security-review`, `security-scan`, `social-graph-ranker`, `social-publisher`, `springboot-patterns`, `springboot-security`, `springboot-tdd`, `swift-actor-persistence`, `swift-concurrency-6-2`, `swift-protocol-di-testing`, `swiftui-patterns`, `tdd-workflow`, `team-agent-orchestration`, `team-builder`, `terraform-patterns`, `test-collaboration`, `tinystruct-patterns`, `typescript-patterns`, `ui-to-vue`, `vite-patterns`, `vue-patterns`, `windows-desktop-e2e`, `yoruba-localization-testing`

### Research & intelligence (18)

`benchmark`, `benchmark-methodology`, `benchmark-optimization-loop`, `competitive-platform-analysis`, `competitive-report-structure`, `data-scraper-agent`, `data-throughput-accelerator`, `deep-research`, `documentation-lookup`, `exa-search`, `iterative-retrieval`, `market-research`, `marketing-campaign`, `prediction-market-oracle-research`, `prediction-market-risk-review`, `research-ops`, `search-first`, `seo`

### Management & orchestration (30)

`agentic-engineering`, `agentic-os`, `automation-audit-ops`, `autonomous-loops`, `customer-billing-ops`, `delivery-gate`, `dev-team`, `docs-governance`, `email-ops`, `finance-billing-ops`, `google-workspace-ops`, `inventory-demand-planning`, `knowledge-ops`, `living-docs-governance`, `logistics-exception-management`, `loop-design-check`, `messages-ops`, `module-governance`, `operator-approval-loop`, `plan-orchestrate`, `product-capability`, `product-lens`, `production-audit`, `production-scheduling`, `project-flow-ops`, `prompt-caching-strategy`, `returns-reverse-logistics`, `terminal-ops`, `unified-notifications-ops`, `verification-loop`

### Design & content (20)

`article-writing`, `blender-motion-state-inspection`, `brand-discovery`, `brand-voice`, `content-engine`, `design-system`, `liquid-glass-design`, `manim-video`, `motion-advanced`, `motion-foundations`, `remotion-video-creation`, `short-video-distribution`, `taste`, `taste-application`, `taste-distillation`, `tasteforge-video`, `ui-canvas`, `ui-demo`, `video-editing`, `videodb`

### Knowledge & learning (5)

`context-budget`, `continuous-learning`, `continuous-learning-v2`, `strategic-compact`, `unified-memory`

### Other / domain-specific (manual classification required) (109)

`ai-first-engineering`, `bengali-nlp`, `blueprint`, `brownfield-retrospective`, `canary-watch`, `carrier-relationship-management`, `change-impact`, `ck`, `click-path-audit`, `clickhouse-io`, `coding-standards`, `config-gc`, `config-health`, `configure-ecc`, `connections-optimizer`, `contract-first`, `conventional-commit-review`, `cost-aware-llm-pipeline`, `cost-tracking`, `cpp-coding-standards`, `crosspost`, `customs-trade-compliance`, `deepseek-harness-setup`, `devfleet`, `ecc-contribution-review`, `ecc-guide`, `ecc-tools-cost-audit`, `energy-procurement`, `error-handling`, `esign-field-placement`, `eval-harness`, `fal-ai-media`, `flox-environments`, `foundation-models-on-device`, `gan-style-harness`, `gateguard`, `growth-log`, `healthcare-eval-harness`, `healthcare-phi-compliance`, `hermes-imports`, `hipaa-compliance`, `homelab-network-readiness`, `homelab-network-setup`, `homelab-pihole-dns`, `homelab-vlan-segmentation`, `homelab-wireguard-vpn`, `hookify-rules`, `i18n-sync`, `inherit-legacy-style`, `intent-driven-development`, `investor-materials`, `investor-outreach`, `issue-review`, `ito-baskets`, `ito-compute`, `ito-inference`, `ito-training`, `jira-integration`, `latency-critical-systems`, `lead-intelligence`, `leanrea`, `mailtrap-email-integration`, `make-interfaces-feel-better`, `master-agreement-generator`, `ml-adoption-playbook`, `module-regression`, `nanoclaw-repl`, `nasiko-control-plane`, `netmiko-ssh-automation`, `network-bgp-diagnostics`, `network-config-validation`, `network-interface-health`, `nextjs-turbopack`, `nodejs-keccak256`, `nutrient-document-processing`, `openclaw-persona-forge`, `opensource-pipeline`, `orch-add-feature`, `orch-change-feature`, `orch-fix-defect`, `orch-pipeline`, `osint-investigation`, `parallel-execution-optimizer`, `plan-canvas`, `platform-factory`, `prompt-optimizer`, `quarkus-verification`, `ralphinho-rfc-pipeline`, `recsys-pipeline-architect`, `regex-vs-llm-structured-text`, `repo-scan`, `roundhouse-x402`, `rules-distill`, `safety-guard`, `santa-method`, `skill-comply`, `skill-host-compat`, `skill-scout`, `skill-stocktake`, `springboot-verification`, `story-lifecycle`, `terminal-opener`, `token-budget-advisor`, `token-card`, `uncloud`, `visa-doc-translate`, `web-perimeter-owasp-2025-audit`, `workspace-surface-audit`, `x-api`

## First candidates for deeper content review

Prioritize these because they map to current product gaps or engineering governance needs:
1. `verification-loop`
2. `tdd-workflow`
3. `security-review`
4. `agent-security-hardening`
5. `agent-harness-construction`
6. `agent-architecture-audit`
7. `team-agent-orchestration`
8. `autonomous-loops`
9. `operator-approval-loop`
10. `iterative-retrieval`
11. `unified-memory`
12. `continuous-learning-v2`
13. `docs-governance`
14. `context-and-decisions`
15. `deep-research`
16. `browser-qa`
17. `database-migrations`
18. `api-design`
19. `architecture-decision-records`
20. `agent-eval`
21. `agent-self-evaluation`
22. `e2e-testing`
23. `product-capability`
24. `project-flow-ops`
25. `team-builder`

The names above are prioritization candidates only; their full contents and supporting assets must be read before a final adopt/adapt/reject decision.

## Audit progress

| Activity | Status |
|---|---|
| Recursive repository tree inventory | Complete for inspected snapshot |
| 328 `SKILL.md` paths enumerated | Complete |
| Name-based initial triage | Complete; heuristic only |
| Full body review of all 328 skills | Pending |
| Supporting references/scripts/tests review for all skills | Pending |
| Dependencies and supply-chain review | Pending |
| Host-specific activation/runtime test | Pending |
| Selected skill adaptation into AI Company OS | Not started |
| Product skill registry/runtime implementation | Not started |

## Next review protocol

For each candidate: read the complete `SKILL.md`; enumerate and read every referenced supporting file; inspect executable scripts and tests; identify external dependencies and host assumptions; record license/provenance; map to one or more AI Company OS roles; define safe input/output/tool contracts; decide adopt/adapt/reject/defer; create an original implementation and regression tests only where justified.

No ECC code or skill text is copied into AI Company OS by this inventory commit.



## Deep-review batch 1 — 2026-12-06

Reviewed nine skill definitions: `continuous-agent-loop`, `verification-loop`, `tdd-workflow`, `security-review`, `skill-stocktake`, `iterative-retrieval`, `docs-governance`, `unified-memory`, and `context-and-decisions`. Inspected supporting scripts for skill-stocktake and docs-governance plus selected references. Findings, limits and first-party adoption candidates: [ECC-SKILL-DEEP-REVIEW.md](./ECC-SKILL-DEEP-REVIEW.md).

Snapshot correction: upstream main tree commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`, 6,756 entries, not truncated; 328 skill entry points remain verified. Earlier 4,951 total-entry count is stale.



## Deep-review batch 2 — 2026-12-06

Additional individually reviewed skill bodies: `agent-harness-construction`, `agent-security-hardening`, `agentic-engineering`, `continuous-learning-v2`, `operator-approval-loop`, `parallel-execution-optimizer`, `enterprise-agent-ops`, and `agent-eval`. Cumulative deep-reviewed: 17/328; remaining: 311. Supporting files and evidence are documented in [ECC-SKILL-DEEP-REVIEW-BATCH-2.md](./ECC-SKILL-DEEP-REVIEW-BATCH-2.md). This is not a complete audit of all support files or the whole repository.


## Deep-review batch 3 — 2026-12-06
Reviewed: `agent-architecture-audit`, `agent-self-evaluation`, `ai-regression-testing`, `accessibility`, `deep-research`, `backend-patterns`, `frontend-patterns`, `mcp-dependency-review`. Cumulative: 25/328; remaining: 303. Findings: [ECC-SKILL-DEEP-REVIEW-BATCH-3.md](./ECC-SKILL-DEEP-REVIEW-BATCH-3.md). No code/dependency imported.


## Deep-review batch 4 — 2026-12-06
Reviewed: `team-agent-orchestration`, `browser-qa`, `database-migrations`, `api-design`, `architecture-decision-records`, `e2e-testing`, `project-flow-ops`, `team-builder`. Cumulative: 33/328; remaining: 295. The PostgreSQL migration skill's two linked SQL examples were inspected, not executed. Findings and adaptation boundaries: [ECC-SKILL-DEEP-REVIEW-BATCH-4.md](./ECC-SKILL-DEEP-REVIEW-BATCH-4.md).


## Deep-review batch 5 — 2026-12-06
Reviewed: agent-introspection-debugging, agent-runtime-gateway-smoke-test, postgres-patterns, react-testing, delivery-gate, product-capability, plan-orchestrate, knowledge-ops. Cumulative: 41/328; remaining: 287. Inspected the delivery-gate hook script and plan-orchestrate registry test; not executed. Findings: [ECC-SKILL-DEEP-REVIEW-BATCH-5.md](./ECC-SKILL-DEEP-REVIEW-BATCH-5.md).


## Deep-review batch 6 — 2026-12-06
Reviewed: agentic-os, dev-team, automation-audit-ops, production-audit, module-governance, recursive-decision-ledger, council. Cumulative relevant reviews: 48/328; remaining: 280. The manufacturing-specific quality-nonconformance skill was excluded due to domain mismatch. Findings: [ECC-SKILL-DEEP-REVIEW-BATCH-6.md](./ECC-SKILL-DEEP-REVIEW-BATCH-6.md).


## Deep-review batch 14 — 2026-12-06
Reviewed eight additional definitions: `agent-payment-x402`, `agent-sort`, `ai-first-engineering`, `android-clean-architecture`, `angular-developer`, `api-connector-builder`, `article-writing`, and `benchmark-methodology`. Cumulative individual definition review: **106/328**; **222 remain**. The payment skill is marked community-origin and was rejected for direct adoption; Android/Angular remain off-stack library references. Full findings and boundaries: [ECC-SKILL-DEEP-REVIEW-BATCH-14.md](./ECC-SKILL-DEEP-REVIEW-BATCH-14.md). No packages, scripts, wallets, payment infrastructure or upstream code were executed/imported.


## Deep-review batch 15 — 2026-12-06
Reviewed eight additional definitions: `benchmark-optimization-loop`, `brand-discovery`, `brand-voice`, `blueprint`, `brownfield-retrospective`, `bun-runtime`, `canary-watch`, and `carrier-relationship-management`. Cumulative individual definition review: **114/328**; **214 remain**. Strongly reusable concepts include bounded benchmark optimization and evidence-led brownfield audits; community-origin blueprint guidance was adapted selectively, while freight/logistics content remains out of scope. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-15.md](./ECC-SKILL-DEEP-REVIEW-BATCH-15.md). No upstream code or dependencies were executed/imported.


## Deep-review batch 16 — 2026-12-06
Reviewed eight additional definitions: `code-tour`, `codebase-onboarding`, `codehealth-mcp`, `clickhouse-io`, `click-path-audit`, `coding-standards`, `config-gc`, and `config-health`. Cumulative individual definition review: **122/328**; **206 remain**. Adaptable ideas include evidence-led onboarding, state-transition UI audits, visible unknown/coverage reporting, and approval-backed reversible cleanup. Third-party CodeScene MCP, ClickHouse and Claude-only config hooks were not enabled. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-16.md](./ECC-SKILL-DEEP-REVIEW-BATCH-16.md).


## Deep-review batch 17 — 2026-12-06
Reviewed eight additional definitions: `autonomous-agent-harness`, `bengali-nlp`, `blender-motion-state-inspection`, `cisco-ios-patterns`, `ck`, `competitive-platform-analysis`, `competitive-report-structure`, and `compose-multiplatform-patterns`. Cumulative individual definition review: **130/328**; **198 remain**. Key adaptations: autonomy requires real durable runtime/authorization, resumable checkpoints need canonical structured state, and competitive research must be evidence-led and scoped to a real decision. Off-stack and community-origin skills were not imported. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-17.md](./ECC-SKILL-DEEP-REVIEW-BATCH-17.md).


## Deep-review batch 18 — 2026-12-06
Reviewed eight additional definitions: `configure-ecc`, `connections-optimizer`, `content-hash-cache-pattern`, `counterparty-channel-discipline`, `cpp-testing`, `csharp-testing`, `customer-billing-ops`, and `dart-flutter-patterns`. Cumulative individual definition review: **138/328**; **190 remain**. Key adaptations: verified integration setup lifecycle, transport-boundary counterparty controls, and tenant/version-aware Knowledge Factory caching. Financial, social, and off-stack framework skills were not activated or imported. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-18.md](./ECC-SKILL-DEEP-REVIEW-BATCH-18.md).


## Deep-review batch 19 — 2026-12-06
Reviewed eight additional definitions: `dashboard-builder`, `data-scraper-agent`, `data-throughput-accelerator`, `defi-amm-security`, `deepseek-harness-setup`, `django-celery`, `django-patterns`, and `django-security`. Cumulative individual definition review: **146/328**; **182 remain**. Key adaptations: operator-first dashboards, adversarial treatment of scraped data, correctness-accounted data throughput, and explicit queue delivery guarantees. Scraper and financial-contract workflows were not enabled; Django and DeepSeek-specific tooling remains off-stack. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-19.md](./ECC-SKILL-DEEP-REVIEW-BATCH-19.md).


## Deep-review batch 20 — 2026-12-06
Reviewed eight additional definitions: `django-tdd`, `django-verification`, `dotnet-patterns`, `dynamic-workflow-mode`, `energy-procurement`, `error-handling`, `esign-field-placement`, and `eval-harness`. Cumulative individual definition review: **154/328**; **174 remain**. Key adaptations: task-local harnesses with explicit action-to-tool/entity scope, read-only verification, robust typed error contracts, and eval-first agent quality gates. E-signature automation remains blocked without a verified browser runtime and exact approval; off-stack frameworks and US energy procurement were deferred. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-20.md](./ECC-SKILL-DEEP-REVIEW-BATCH-20.md).


## Deep-review batch 21 — 2026-12-06
Reviewed eight additional definitions: `fal-ai-media`, `fastapi-patterns`, `finance-billing-ops`, `flox-environments`, `flutter-dart-code-review`, `foundation-models-on-device`, `frontend-a11y`, and `frontend-slides`. Cumulative individual definition review: **162/328**; **166 remain**. Key adaptations: current-schema/cost checks for media providers, evidence-separated billing truth, supply-chain review for toolchain changes, and behavior-based accessibility validation. Financial/media providers were not connected; off-stack frameworks and environment managers were deferred. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-21.md](./ECC-SKILL-DEEP-REVIEW-BATCH-21.md).


## Deep-review batch 22 — 2026-12-06
Reviewed eight additional definitions: `generating-python-installer`, `git-workflow`, `godot-patterns`, `godot-testing`, `golang-patterns`, `golang-testing`, `growth-log`, and `healthcare-cdss-patterns`. Cumulative individual definition review: **170/328**; **158 remain**. Key adaptations: repository-aware Git operations, layered QA, and evidence-based reusable learning candidates. Windows packaging, game-engine and Go tooling remain off-stack; clinical decision support was excluded as high-stakes and outside scope. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-22.md](./ECC-SKILL-DEEP-REVIEW-BATCH-22.md).


## Deep-review batch 23 — 2026-12-06
Reviewed eight additional definitions: `healthcare-emr-patterns`, `healthcare-eval-harness`, `healthcare-phi-compliance`, `hexagonal-architecture`, `hipaa-compliance`, `homelab-network-readiness`, `homelab-network-setup`, and `homelab-pihole-dns`. Cumulative individual definition review: **178/328**; **150 remain**. Key adaptations: validate generic tenant isolation/auditability in our own architecture, use ports/adapters selectively, and require topology/rollback evidence for network changes. Healthcare/clinical material was excluded from product adoption; homelab workflows remain off-scope. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-23.md](./ECC-SKILL-DEEP-REVIEW-BATCH-23.md).


## Deep-review batch 24 — 2026-12-06
Reviewed eight additional definitions: `homelab-vlan-segmentation`, `homelab-wireguard-vpn`, `hookify-rules`, `i18n-sync`, `inherit-legacy-style`, `intent-driven-development`, `investor-materials`, and `investor-outreach`. Cumulative individual definition review: **186/328**; **142 remain**. Key adaptations: policy enforcement must be proven at runtime, localization changes must preserve structure and placeholders, acceptance criteria must be evidence-based and proportionate, and investor-facing claims must reconcile to canonical facts. Network configuration remains off-scope and unmodified. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-24.md](./ECC-SKILL-DEEP-REVIEW-BATCH-24.md).


## Deep-review batch 25 — 2026-12-06
Reviewed eight additional definitions: `ito-baskets`, `ito-compute`, `ito-inference`, `ito-training`, `java-coding-standards`, `jpa-patterns`, `jira-integration`, and `kotlin-coroutines-flows`. Cumulative individual definition review: **194/328**; **134 remain**. Key findings: market data must remain separate from trading/procurement, Itô inference/training are explicit unavailable scaffolds, Jira ticket content is untrusted, and framework-specific persistence/concurrency patterns must not be imported into the current stack. No external market, compute, training or Jira service was accessed. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-25.md](./ECC-SKILL-DEEP-REVIEW-BATCH-25.md).


## Deep-review batch 26 — 2026-12-06
Reviewed eight additional definitions: `kotlin-exposed-patterns`, `kotlin-ktor-patterns`, `kotlin-patterns`, `kotlin-testing`, `kubernetes-patterns`, `laravel-patterns`, `laravel-security`, and `laravel-tdd`. Cumulative individual definition review: **202/328**; **126 remain**. Key findings: ORM/framework conventions must not be imported into the current stack, authorization cannot rely on route/ORM convenience scopes, and infrastructure manifests require exact deployment context. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-26.md](./ECC-SKILL-DEEP-REVIEW-BATCH-26.md).


## Deep-review batch 27 — 2026-12-06
Reviewed eight additional definitions: `laravel-verification`, `latency-critical-systems`, `lead-intelligence`, `leanrea`, `liquid-glass-design`, `logistics-exception-management`, `mailtrap-email-integration`, and `make-interfaces-feel-better`. Cumulative individual definition review: **210/328**; **118 remain**. Key adaptations: end-to-end latency/freshness measurement, authorized evidence-bounded investigations, sandbox/production email separation, and practical UI polish under accessibility constraints. Social/lead data and outreach remain unconnected; iOS-specific, Laravel and freight/legal workflows were deferred. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-27.md](./ECC-SKILL-DEEP-REVIEW-BATCH-27.md).


## Deep-review batch 28 — 2026-12-06
Reviewed eight additional definitions: `manim-video`, `master-agreement-generator`, `marketing-campaign`, `messages-ops`, `mle-workflow`, `motion-advanced`, `motion-foundations`, and `motion-patterns`. Cumulative individual definition review: **218/328**; **110 remain**. Key adaptations: model/agent capability evaluation with data and rollback contracts, motion foundations with reduced-motion/SSR/accessibility validation, and draft-only controls for legal/marketing/messaging actions. Supporting Manim/agreement assets remain pending separate review. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-28.md](./ECC-SKILL-DEEP-REVIEW-BATCH-28.md).


## Deep-review batch 29 — 2026-12-06
Reviewed eight additional definitions: `mybatis-patterns`, `mysql-patterns`, `nanoclaw-repl`, `nasiko-control-plane`, `nestjs-patterns`, `netmiko-ssh-automation`, `network-bgp-diagnostics`, and `network-config-validation`. Cumulative individual definition review: **226/328**; **102 remain**. Key findings: server-derived tenant/actor identity and explicit empty-filter semantics are critical; avoid parallel session runtimes; pinned CLI installation still requires separate consent and provenance validation; network SSH/BGP/config validation is out of current product scope and cannot rely on regex as a semantic parser. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-29.md](./ECC-SKILL-DEEP-REVIEW-BATCH-29.md).


## Deep-review batch 30 — 2026-12-06
Reviewed eight additional definitions: `network-interface-health`, `nextjs-turbopack`, `nodejs-keccak256`, `nutrient-document-processing`, `nuxt4-patterns`, `openclaw-persona-forge`, `opensource-pipeline`, and `osint-investigation`. Cumulative individual definition review: **234/328**; **94 remain**. Key findings: public repository publication and third-party document processing require explicit governance and approval; framework behavior must be version-checked; Keccak and SHA3 are distinct; OSINT methods require strict privacy boundaries and CC BY-SA 4.0 provenance review. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-30.md](./ECC-SKILL-DEEP-REVIEW-BATCH-30.md).


## Deep-review batch 31 — 2026-12-06
Reviewed eight additional definitions: `perl-patterns`, `perl-security`, `perl-testing`, `plankton-code-quality`, `platform-factory`, `prompt-caching-strategy`, `prompt-optimizer`, and `recsys-pipeline-architect`. Cumulative individual definition review: **242/328**; **86 remain**. Key findings: adopt provider-aware cache accounting with tenant isolation; never let advisory prompt rewriting block direct execution; do not treat fire-and-forget as durable delivery; and do not install host-specific write-time hooks or third-party container tooling without inspecting their executable code and enforcement boundaries. Perl tooling remains off-stack. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-31.md](./ECC-SKILL-DEEP-REVIEW-BATCH-31.md).


## Deep-review batch 32 — 2026-12-06
Reviewed eight additional definitions: `quarkus-patterns`, `quarkus-security`, `quarkus-tdd`, `quarkus-verification`, `rails-patterns`, `rails-security`, `react-native-patterns`, and `react-patterns`. Cumulative individual definition review: **250/328**; **78 remain**. Key findings: async event publishing within transactions needs an outbox; sample JWT validation stubs and in-memory rate limiters are not production security; durable/idempotent jobs and tenant-scoped authorization are transferable; React patterns are a strong adoption candidate subject to installed-version checks. Framework-specific Java, Rails and React Native code remains off-stack. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-32.md](./ECC-SKILL-DEEP-REVIEW-BATCH-32.md).


## Deep-review batch 33 — 2026-12-06
Reviewed eight additional definitions: `redis-patterns`, `repo-scan`, `returns-reverse-logistics`, `rules-distill`, `safety-guard`, `santa-method`, `skill-comply`, and `skill-host-compat`. Cumulative individual definition review: **258/328**; **70 remain**. Key findings: Redis leases need fencing/idempotency for critical work; advisory safety instructions do not enforce permissions; dual-agent review and behavioral compliance scores are evidence inputs, not guarantees; rules distillation must remain approval-gated; and external installers/runners require independent source and sandbox review. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-33.md](./ECC-SKILL-DEEP-REVIEW-BATCH-33.md).


## Deep-review batch 34 — 2026-12-06
Reviewed eight additional definitions: `skill-scout`, `social-publisher`, `springboot-patterns`, `springboot-security`, `springboot-tdd`, `springboot-verification`, `swift-actor-persistence`, and `swift-concurrency-6-2`. Cumulative individual definition review: **266/328**; **62 remain**. Key findings: external skill discovery needs provenance and behavior gates; publishing approval must bind to exact content/account/schedule; in-memory rate limits are not distributed; silent persistence decode failures can cause data loss; and nonisolated mutable Swift state remains unsafe despite newer concurrency settings. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-34.md](./ECC-SKILL-DEEP-REVIEW-BATCH-34.md).


## Deep-review batch 35 — 2026-12-06
Reviewed eight additional definitions: `swift-protocol-di-testing`, `swiftui-patterns`, `terraform-patterns`, `test-collaboration`, `tinystruct-patterns`, `token-budget-advisor`, `token-card`, and `ui-canvas`. Cumulative individual definition review: **274/328**; **54 remain**. Key findings: Terraform actions must be approved against the exact saved plan; test registries should link canonical requirements to evidence without duplication; MCP outputs and exported HTML are untrusted; static-file symlink roots require strict validation; and local agent telemetry/package execution requires explicit approval. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-35.md](./ECC-SKILL-DEEP-REVIEW-BATCH-35.md).


## Deep-review batch 36 — 2026-12-06
Reviewed eight additional definitions: `unified-notifications-ops`, `video-editing`, `videodb`, `visa-doc-translate`, `vite-patterns`, `vue-patterns`, `web-perimeter-owasp-2025-audit`, and `windows-desktop-e2e`. Cumulative individual definition review: **282/328**; **46 remain**. Key findings: notification dedupe requires durable identity/delivery; media capture and provider uploads are sensitive; model-generated translations must not claim certification; Vite client environment variables and dev-server exposure require version-specific review; perimeter checks are not application security certification; and Windows environment redirection is not a security sandbox. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-36.md](./ECC-SKILL-DEEP-REVIEW-BATCH-36.md).


## Deep-review batch 37 — 2026-12-06
Reviewed eight additional definitions: `ui-demo`, `ui-to-vue`, `uncloud`, `x-api`, `yoruba-localization-testing`, `rust-patterns`, `rust-testing`, and `scientific-thinking-literature-review`. Cumulative individual definition review: **290/328**; **38 remain**. Key findings: demo recordings need isolated seeded environments and business-state assertions; Uncloud and X writes require exact external approval; Yoruba localization needs native-speaker review in addition to Unicode tests; Rust compilation is not proof of business correctness; and research needs reproducible source logs and citation verification. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-37.md](./ECC-SKILL-DEEP-REVIEW-BATCH-37.md).


## Deep-review batch 38 — 2026-12-06
Reviewed eight additional definitions: `scientific-db-openalex-database`, `scientific-db-pubmed-database`, `scientific-db-uspto-database`, `scientific-pkg-gget`, `scientific-thinking-scholar-evaluation`, `story-lifecycle`, `taste`, and `taste-application`. Cumulative individual definition review: **298/328**; **30 remain**. Key findings: research workflows need reproducible query/source lineage and must separate retrieval from clinical/legal interpretation; story ledgers must not become a parallel Company OS task authority; filesystem transaction guarantees require script and fault-injection review; and paid media pipelines need explicit cost approval plus artifact-level verification. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-38.md](./ECC-SKILL-DEEP-REVIEW-BATCH-38.md).


## Deep-review batch 39 — 2026-12-06
Reviewed eight additional definitions: `prediction-market-oracle-research`, `prediction-market-risk-review`, `prisma-patterns`, `product-lens`, `production-audit`, `production-scheduling`, `python-testing`, and `pytorch-patterns`. Cumulative individual definition review: **306/328**; **22 remain**. Key findings: informational market data must remain separate from trading authority; product-market-fit claims require real customer/retention/revenue evidence; production readiness must be tied to inspected evidence; ORM guidance must match the actual stack; manufacturing thresholds are plant-specific; and ML reproducibility needs dataset/runtime/training-state provenance. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-39.md](./ECC-SKILL-DEEP-REVIEW-BATCH-39.md).


## Deep-review batch 40 — 2026-12-06
Reviewed eight additional definitions: `orch-add-feature`, `orch-build-mvp`, `orch-change-feature`, `orch-fix-defect`, `orch-pipeline`, `orch-refine-code`, `product-capability`, and `quality-nonconformance`. Cumulative individual definition review: **314/328**; **14 remain**. Key findings: distinguish new features, behavior changes, defects and refactors; prompt-level delegation is not a durable scheduler; approval gates require server-side enforcement; capability contracts should be canonical and evidence-based; and manufacturing regulatory references require current qualified review. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-40.md](./ECC-SKILL-DEEP-REVIEW-BATCH-40.md).


## Deep-review batch 41 — 2026-12-06
Reviewed eight additional definitions: `ralphinho-rfc-pipeline`, `recursive-decision-ledger`, `regex-vs-llm-structured-text`, `remotion-video-creation`, `roundhouse-x402`, `security-bounty-hunter`, `security-scan`, and `short-video-distribution`. Cumulative individual definition review: **322/328**; **6 remain**. Key findings: multi-agent DAGs require durable claims/fencing/recovery; recursive reasoning is not certainty; extraction confidence must be calibrated; paid x402 and wallet settlement require separate economic authorization; static security scanners are not certification; and public publishing requires exact content/account/privacy approval. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-41.md](./ECC-SKILL-DEEP-REVIEW-BATCH-41.md).


## Deep-review batch 42 — 2026-12-06 (final definition batch)
Reviewed the final six definitions: `plan-orchestrate`, `social-graph-ranker`, `taste-distillation`, `tasteforge-video`, `terminal-opener`, and `terminal-ops`. Cumulative individual definition review: **328/328**; **0 remain**. The pinned 328-skill definition inventory is complete. This does not mean the ECC repository or product implementation audit is complete: referenced assets/scripts, dependencies/licenses, hooks, agents, commands, adapters, activation/runtime behavior, security, and first-party adoption remain separate work. Full findings: [ECC-SKILL-DEEP-REVIEW-BATCH-42.md](./ECC-SKILL-DEEP-REVIEW-BATCH-42.md).
