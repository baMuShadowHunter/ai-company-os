# ECC Skill Deep Review — Batch 41

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No paid x402 call, wallet, blockchain settlement, bounty target, security scanner, social account, publishing action or production repository was accessed or changed.
**Status:** Definition-level review; referenced rules, scripts, CLI packages, model/API versions and runtime enforcement remain separate.

## Skills reviewed

### 1. ralphinho-rfc-pipeline — Strongly adapt as DAG-based multi-agent work decomposition, with durable execution controls
- **Provenance:** ECC-origin; inspired by humanplane RFC decomposition patterns.
- **Scope:** 69-line RFC-to-execution-DAG workflow with independent units, dependencies, acceptance tests, risk, rollback, per-unit validation, merge queue and final integration verification.
- **Useful principles:** Every unit needs scope, dependency edges, acceptance tests, risk and rollback; never merge with unresolved dependency failures; rebase/revalidate in queue order; re-run integration tests after each merge; snapshot stalled work before narrowing/retrying.
- **Limitations:** The definition does not specify durable claims, fencing, atomic queue ownership, idempotent delegation, cancellation propagation or crash recovery. A DAG and merge queue in Markdown are not an execution engine. Rebase/merge may conflict or invalidate previous unit evidence.
- **Company OS decision:** Strong architecture candidate for multi-agent project execution. Attach units to canonical work items and durable execution attempts; add generation fencing, ownership, idempotency, retry/cancel/recovery and evidence per unit. Final integration QA remains independent of unit-level green checks.

### 2. recursive-decision-ledger — Strongly adapt as append-only decision evidence; reject recursive certainty
- **Provenance:** ECC-origin; MIT declared.
- **Scope:** 82-line bounded repeated-rollout ledger recording prior winner/watchlist, fresh evidence, search space, trial count, model families, candidates, marks, coherence and promotion gates.
- **Useful principles:** Preserve append-only history; timestamp fresh evidence; record trial count and effective count; distinguish accept/watch/reject/replay; downgrade on stale data or failed replay; never equate repeated prompting with proof.
- **Limitations:** Rollout counts and coherence marks are not calibrated confidence. Repeated runs with the same model/data can reproduce correlated errors. JSONL append-only does not by itself guarantee integrity, concurrent writer safety or tamper evidence. Candidate promotion requires a real evaluator and human approval for high-impact actions.
- **Company OS decision:** Useful for experiment/evaluation and decision provenance. Store immutable evidence and explicit promotion criteria; do not create recursive loops that claim certainty, bypass review or authorize deployment/spend.

### 3. regex-vs-llm-structured-text — Strongly adapt as hybrid extraction architecture, reject unsupported accuracy claims
- **Provenance:** ECC-origin.
- **Scope:** 222-line regex-first extraction pipeline with text cleanup, heuristic confidence flags, LLM validation for edge cases and cost/quality reporting.
- **Useful principles:** Use deterministic parsing for stable repeated structure; preserve raw source; flag ambiguous fields; send only unresolved spans for model review; keep transformations immutable; test malformed inputs and encodings.
- **Critical limitations:** The 95–98% success and 95% cost-saving figures are not independently substantiated by this definition. The confidence score is a hand-authored heuristic, not calibrated probability. A low score can be falsely reassuring; an LLM can hallucinate missing values. The example sends the entire original document to the LLM for each low-confidence item, increasing cost and data exposure. Duplicate item IDs can cause multiple records to share one confidence flag. The example model identifier and pricing may be stale.
- **Company OS decision:** Strong candidate for document/question ingestion. Calibrate confidence against a labeled evaluation set; preserve source spans; validate schema and cross-field constraints; send only minimum necessary context; require human review for high-impact extracted data. Do not advertise 95% accuracy without measured evidence.

### 4. remotion-video-creation — Defer as a rule index; supporting rule files must be audited before adoption
- **Provenance:** No origin field declared.
- **Scope:** 44-line index for 29 Remotion rule files covering 3D, animations, assets, audio, captions, charts, compositions, metadata, transitions and timing.
- **Useful principles:** Route a video task to focused domain rules rather than one monolithic guide; preserve a discoverable rule taxonomy.
- **Limitations:** This definition contains almost no implementation guidance. The 29 referenced rule files were not read in this pass; their dependency, license, version, code and media handling cannot be assessed from the index alone.
- **Company OS decision:** Do not import the index as if all 29 rules were audited. If video generation becomes a real product need, inspect each relevant rule and asset, verify Remotion version/licensing, and test actual render output/accessibility.

### 5. roundhouse-x402 — Reject direct adoption; high-risk external payment, wallet and paid-data integration
- **Provenance:** Community-origin; explicitly discloses author affiliation with Roundhouse.
- **Scope:** 215-line x402/ ERC-8004 service discovery, agent/wallet identity, REST/SQL/MCP data access, helper CLI and optional Base mainnet facilitator.
- **Useful principles:** Distinguish free catalog reads, authenticated API reads, paid SQL, facilitator verification and settlement; pin MCP bridge versions; keep API keys and private keys out of prompts/config; set max spend; reconcile ambiguous settlement before retry; treat catalog/SQL/MCP output as untrusted.
- **Critical limitations:** The skill is vendor-affiliated. API endpoints, network support, facilitator signer, prices, CLI and mcp-remote versions can change. Paid SQL and x402 calls create costs; facilitator settlement is an on-chain external action. A repeated request is not necessarily idempotent. Environment variables and a CLI max amount are not a complete server-side budget/authorization boundary.
- **Company OS decision:** No Roundhouse account, API key, wallet, MCP, CLI, paid query, facilitator, USDC transfer or settlement. Do not install the provider or call its endpoints. Any future payment integration requires independent vendor/source review, wallet threat model, chain/network validation, strict budget enforcement and explicit approval for each economic action.

### 6. security-bounty-hunter — Adapt for authorized source-level triage; active testing needs explicit scope
- **Provenance:** ECC direct-port adaptation.
- **Scope:** 101-line workflow prioritizing remotely reachable, user-controlled vulnerability paths, real sinks, impact, minimal proof of concept and bounty scope.
- **Useful principles:** Read program scope and disclosure rules first; trace real entrypoints to meaningful sinks; distinguish reachable exploit paths from local-only patterns; verify duplicates and affected versions; report reproducible evidence.
- **Critical limitations:** A bounty-oriented filter can deprioritize defense-in-depth weaknesses that still matter to the product. Semgrep is triage, not proof. A proof of concept may cross into unauthorized access or data modification if target/scope is unclear.
- **Company OS decision:** Adapt for authorized source review and responsible disclosure. Do not probe external systems or exploit live targets without explicit authorization and documented scope. Keep internal security defects in our own issue workflow even if they are unlikely to qualify for a bounty.

### 7. security-scan — Reject automatic npx execution and auto-fix; advisory static scan only after supply-chain review
- **Provenance:** ECC-origin.
- **Scope:** 167-line Claude configuration scanner workflow using AgentShield to inspect CLAUDE.md, settings, MCP servers, hooks and agents; includes npx install, auto-fix, model-assisted scan and GitHub Action examples.
- **Useful principles:** Review tool permissions, hardcoded secrets, hook interpolation, MCP command execution and agent tool access; keep scan outputs in CI; treat static findings as triage evidence.
- **Critical limitations:** The skill recommends unpinned npx execution and global installation; auto-fix writes configuration; model-assisted analysis sends data to an external provider. A grade/score cannot establish that the configuration is secure. The scanner implementation, package provenance, rule coverage and false-positive/negative rates were not inspected.
- **Company OS decision:** Do not install/run AgentShield or apply auto-fixes. For our own config, prefer local source review and existing CI; evaluate a scanner only after pinned artifact/source review, data-flow review, isolated execution and independent validation.

### 8. short-video-distribution — Adapt exact-content approval and read-back; defer platform integration
- **Provenance:** ECC-origin.
- **Scope:** 137-line TikTok/YouTube Shorts/Instagram Reels distribution workflow for media inspection, per-platform captions, privacy/disclosure, exact approval, OAuth/API/MCP/manual upload and post-publish verification.
- **Useful principles:** Separate editing from publishing; inspect actual media metadata; write platform-native captions; never default privacy to public; ask about disclosures; bind approval to exact file, captions, accounts, privacy and schedule; read back real post links/status.
- **Limitations:** Platform limits, API access, disclosure requirements and privacy options change. The skill's sample platform caps need current official verification. The workflow itself does not prove OAuth scopes, scheduler safety or provider behavior. Polling windows and processing semantics vary.
- **Company OS decision:** No account, media upload, schedule or post. If requested, use an already approved connector or official API; verify current docs; never use browser login/passwords; require explicit approval for exact content/account/privacy/time and verify actual returned post URLs.

## Cross-cutting conclusions

1. **DAG orchestration needs durable runtime semantics.** Dependencies and merge queues must be backed by atomic claims, fencing, idempotency, cancellation and recovery.
2. **Repeated reasoning is not certainty.** Preserve trial evidence and promotion gates; do not use recursive confidence as authorization.
3. **Hybrid extraction needs calibrated confidence.** Keep source spans, evaluate on labeled data and minimize the content sent to LLM validators.
4. **Indexes are not audits.** A rule catalogue is only as trustworthy as the referenced files that were actually reviewed.
5. **Economic actions are separate permissions.** Paid SQL, x402 settlement, wallet signing and public publishing need distinct authorization and evidence.
6. **Static security scans are triage, not certification.** Pin and inspect scanner packages before running them against private configuration.
7. **External security testing must be authorized.** Bounty eligibility does not grant permission to test a target.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No x402 endpoint, paid SQL service, wallet, blockchain, USDC transfer, Roundhouse MCP/CLI, bounty target, external scanner or social platform was accessed.
- No package, API key, private key, OAuth token or account was installed/configured.
- No security test, public post, paid action, repository mutation or deployment was performed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 40: 314/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 322/328.**
- **Remaining: 6/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
