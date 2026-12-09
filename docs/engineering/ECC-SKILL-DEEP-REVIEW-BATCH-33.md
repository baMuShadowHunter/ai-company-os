# ECC Skill Deep Review — Batch 33

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No Redis instance, private project, skill installer, codebase scanner, returns system, payment/refund platform or agent harness was accessed or changed.
**Status:** Definition-level review; executable scripts, external repo contents, provider/runtime behavior and tests remain separate.

## Skills reviewed

### 1. redis-patterns — Strongly adapt architecture principles; do not add Redis without a measured need
- **Provenance:** ECC-origin.
- **Scope:** 405-line Redis guide for cache-aside/write-through, invalidation, sessions, fixed/sliding-window rate limits, distributed locks, Pub/Sub, Streams, TTL, pooling, cluster/sentinel and eviction.
- **Useful principles:** Distinguish cache from durable state; set explicit TTL and eviction policy; use atomic Lua/MULTI for multi-step invariants; use Streams/consumer groups instead of Pub/Sub when replay and delivery tracking matter; bound pools; keep raw data sizes controlled.
- **Critical limitations:** The sample Redlock recommendation is not a universal correctness guarantee. A lease can expire while a worker is still running; safe critical work needs fencing/generation tokens and idempotent writes. Stream example does not show pending-entry reclaim/claim after consumer failure, poison-message handling, deduplication or bounded retry. Catching all exceptions during consumer-group creation can hide unrelated failures. Tag invalidation has race/expiry edge cases. Cache key design must include tenant/user/content version where data is scoped.
- **Company OS decision:** Strong architectural reference for future caching/rate limiting/worker messaging, but no Redis dependency is justified by this review. Our current Postgres/Supabase model remains canonical. If a queue/cache is added, evaluate the existing execution model first; use durable claims, fencing, idempotency and recovery rather than treating a lock or cache as the source of truth.

### 2. repo-scan — Defer; bootstrap pointer is not the scanner implementation
- **Provenance:** Community-origin.
- **Scope:** 171-line installer pointer for an external cross-stack code asset scanner. It pins commit 2742664ebcad1450c208eda0ae45d3c17fad5dd8, clones the external repository, stages an archive, asks for explicit install confirmation, locks installation, backs up an existing target and replaces it.
- **Useful principles:** Pin source revision; stage before replacement; preserve a backup; use a lock to prevent concurrent installation; clearly distinguish installation from actually running the scan.
- **Critical limitations:** The scanner source and executable behavior were not inspected. The installer modifies the user's Claude skill directory and can replace an existing target. Its install prompt is not a substitute for independent code review. Its depth labels specify sample file counts, so "full" is the only mode that claims all files are read; reports still need validation and evidence.
- **Company OS decision:** Do not install repo-scan or run its external audit. If later evaluated, inspect the exact pinned tree, scripts, dependencies, archive extraction, path/symlink handling, report generation and data exfiltration behavior before installation. No scanner is required for this definition review.

### 3. returns-reverse-logistics — Reject for current product scope; domain claims require jurisdictional verification
- **Provenance:** ECC-origin; declares Apache-2.0.
- **Scope:** 234-line retail/e-commerce returns, inspection/grading, disposition economics, refund policy, fraud scoring, vendor recovery, warranty, escalation and customer communication workflow.
- **Useful principles:** Separate returns from warranty and recall workflows; require item inspection evidence; record condition/disposition; keep refund authority separate from fraud review; use documented escalation and vendor-contract evidence.
- **Critical limitations:** Many thresholds and benchmarks (return windows, fees, recovery percentages, fraud points, return-rate thresholds, claim windows and cost targets) are broad illustrative assumptions, not universal or verified for India, any specific retailer, contract or product category. Some recommendations risk unfairly profiling customers if return rate/address/new-account signals are treated as proof of fraud. Regulated goods, recalls, hazmat, consumer rights and tax treatment require jurisdiction- and category-specific authoritative review.
- **Company OS decision:** Not a current Company OS capability. Do not use its numeric thresholds or policy defaults to decide real refunds, accuse customers, deny claims or trigger account restrictions. Any future business workflow needs approved retailer policy, local law, contractual terms, explainable evidence and human review.

### 4. rules-distill — Strongly adapt as evidence-backed rule governance with explicit approval
- **Provenance:** ECC-origin.
- **Scope:** 266-line process to inventory skills/rules deterministically, cross-read thematic skill batches against complete rule text, merge candidates across batches and classify Append/Revise/New Section/New File/Already Covered/Too Specific.
- **Useful principles:** Promote only actionable cross-cutting principles supported by at least two skills; check the full existing rules to avoid duplicates; separate rules (what) from skills (how); retain evidence per candidate; merge across batches; require user approval before modifying rules.
- **Limitations:** Its example inventory sizes and monthly cadence are illustrative. The referenced scan scripts and subagent runtime were not inspected. LLM cross-reading can still miss context or overgeneralize; evidence references must be verified against exact source sections. The sample results.json records "applied" status but a real implementation must bind this to an actual reviewed commit/diff.
- **Company OS decision:** Strong adoption candidate for our AI Company OS governance and Knowledge Factory. Use deterministic collection plus analyst judgment, require source refs and duplicate checks, produce proposed diffs, and keep approval explicit. Do not silently rewrite canonical policies or use example results as proof that rules changed.

### 5. safety-guard — Reject as enforcement mechanism; advisory mode only
- **Provenance:** ECC-origin.
- **Scope:** 66-line advisory modes: Careful for destructive commands, Freeze for directory write scope, Guard for both.
- **Useful principles:** Declare a task-local write scope; identify destructive operations; explain consequences and safer alternatives; make scope changes explicit.
- **Critical boundary:** The skill explicitly states it is advisory: no command or hook ships with it, so it cannot block a tool call. Its instruction to "ask" is not a runtime permission check.
- **Company OS decision:** Do not treat it as a security control or report that writes are technically blocked. Translate the concept into server-side action authorization, filesystem/path allowlists and tool-level policy checks. User-facing warnings are supplementary only.

### 6. santa-method — Adapt as independent semantic QA, not an automatic ship gate
- **Provenance:** Authored attribution to Ronald Skelton / RapportScore.ai.
- **Scope:** 308-line dual-review method: generator produces output; two context-isolated reviewers use the same rubric; both must pass; flagged issues are fixed and independently re-reviewed; max iterations then escalate.
- **Useful principles:** Separate generation from review; define objective rubric criteria; preserve independent reviewer context; require evidence-backed pass/fail results; bound iterations; escalate unresolved issues; combine semantic review with deterministic build/test/security verification.
- **Critical limitations:** Two LLM reviewers can share correlated model/system blind spots; agreement is not proof of correctness. Sequential inline "context reset" is not equivalent to true process isolation. The batch sampling example returns a batch after a clean sample, which cannot prove every unsampled item is safe. Random sampling can miss rare but critical failures. Its cost estimates and effectiveness claims are unmeasured here.
- **Company OS decision:** Adapt as one layer in high-risk QA, with genuinely separate reviewer contexts, source-bound claims, objective criteria, deterministic tests and human approval where needed. Do not auto-publish/deploy solely because two agents say PASS. For safety-critical batches, sample-based QA is insufficient without risk-based coverage and independent evidence.

### 7. skill-comply — Strongly adapt for behavioral skill evaluation, after inspecting runner and sandbox
- **Provenance:** ECC-origin.
- **Scope:** 76-line measurement workflow that derives expected behavioral sequences from Markdown, generates supportive/neutral/competing prompts, runs Claude CLI scenarios, captures tool traces, classifies actions with an LLM, checks ordering and emits reports.
- **Useful principles:** Test whether a skill/rule changes behavior under prompt pressure; include multiple prompt strictness levels; capture actual tool timelines; check ordering deterministically; label timeouts and partial traces; distinguish dry-run scenario generation from executed tests.
- **Critical limitations:** The described per-user temp directory is fixture isolation, explicitly not a network/credential sandbox or an ECC sandbox tier. Stubbed GitHub CLI results cannot prove real PR/merge/hosted-check outcomes. LLM classification of traces is probabilistic and needs adjudication; CLI execution incurs cost and can run real tools unless the harness restricts them. The runner/scripts were not inspected or executed.
- **Company OS decision:** Strong candidate for our Skill Registry evaluation framework. Build a controlled test harness with no real credentials/network by default, allowlisted tools, immutable fixtures, trace evidence, deterministic ordering checks and human review of ambiguous classifications. Never treat a skill's compliance score as a security boundary.

### 8. skill-host-compat — Adapt as multi-host packaging gate; not a runtime quality/security test
- **Provenance:** ECC-origin.
- **Scope:** 103-line Codex/Cursor projection compatibility gate for frontmatter, host-specific substitutions in executable shell fences, canonical-to-projection sync and checklist warnings.
- **Useful principles:** Keep one canonical skill source; validate each host projection; strip host-specific metadata; distinguish missing projection from optional projection; use a separate cross-tree gate instead of relying on frontmatter-only validation.
- **Limitations:** The referenced validation script and CI workflow were not inspected. The rule set covers selected Claude variable substitutions and known frontmatter differences; it cannot prove general host portability, semantic equivalence, safe tool permissions or behavioral compatibility. Checklist line caps are warnings, not universal quality criteria.
- **Company OS decision:** Useful if our Skill Registry exports to multiple agent hosts. Keep canonical definitions and generated projections traceable, test actual host activation and tool contracts, and treat this gate as one static compatibility check only.

## Cross-cutting conclusions

1. **Redis locks are not durable execution ownership.** Critical worker actions need generation fencing, idempotency and durable state; leases alone cannot prevent stale workers from writing.
2. **Installer pointers are not audited implementations.** Inspect the pinned external repository and scripts before installation or trust.
3. **Policy defaults must be jurisdiction-specific.** Do not reuse returns/fraud numbers without approved policy and legal basis.
4. **Rules need evidence and approval.** Distill repeated principles into proposals; never silently mutate canonical governance.
5. **Advisory safeguards do not enforce permissions.** Only tool/runtime policy can actually block actions.
6. **Independent review reduces but does not eliminate correlated errors.** Dual-agent PASS is not a substitute for deterministic tests, evidence and human review.
7. **Behavioral skill tests need a real sandbox.** A temporary fixture directory is not network/credential isolation.
8. **Host compatibility is not runtime correctness.** Static metadata/substitution checks must be complemented by activation and behavior tests.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No Redis server, external repo-scan installer, returns/refunds system, customer account, payment processor, agent CLI, Claude hook or host-compat script was installed or executed.
- No repository was scanned, installed, published or modified.
- No external account, credential, production data, policy, refund, customer record or deployment was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 32: 250/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 258/328.**
- **Remaining: 70/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
