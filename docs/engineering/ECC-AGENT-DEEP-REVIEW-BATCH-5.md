# ECC Agent Deep Review — Batch 5

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Scope:** Eight agent prompt definitions. This is prompt review only; referenced skills, scripts, tools, hooks and runtime enforcement are not implied to be audited.

## 1. loop-operator
- **Declared tools/model:** Read, Grep, Glob, Bash, Edit; Sonnet.
- **Purpose:** Operate autonomous loops, track checkpoints, detect stalls/retry storms, pause/reduce scope, resume after verification.
- **Useful:** Explicit stop/escalation thresholds, rollback/eval prerequisites, retry-storm awareness and checkpoint discipline.
- **Limitations:** The prompt does not itself implement a durable loop scheduler, enforce pause/cancel, prove rollback exists, or impose a budget. Bash/Edit provide material execution capability despite the narrow mission.
- **Company OS decision:** Adopt the stop-condition and checkpoint concepts. Enforce budget, cancellation, retry ceilings, branch/worktree isolation and rollback through server-side execution policy and durable state, not prompt-only instructions.

## 2. marketing-agent
- **Declared tools/model:** Read, Grep, Glob, WebSearch, WebFetch; Sonnet.
- **Purpose:** Audience/competitor research, positioning, landing pages, email, social, video scripts, ads and calendar.
- **Useful:** Research before copy, lock positioning/angle, audience-specific channel adaptation, evidence-backed claims, CTA consistency and copy QA.
- **Limitations:** Fixed deliverable order and word/count targets are heuristics, not universal requirements. Competitor mapping and audience claims need source provenance; WebSearch/WebFetch do not prove market research is complete. Marketing output can create legal/compliance risk if claims, endorsements, urgency or comparative claims are not reviewed.
- **Company OS decision:** Useful as a marketing specialist role. Require cited evidence for factual claims, product-owner validation, brand/legal approval for regulated claims, and explicit publishing approval. Do not treat generated social copy as published.

## 3. mle-reviewer
- **Declared tools/model:** Read, Grep, Glob, Bash; Sonnet.
- **Purpose:** Production ML review spanning data contracts, leakage, reproducibility, evaluation, serving, monitoring and rollback.
- **Useful:** Strong review taxonomy; point-in-time correctness, slice metrics, calibration, reproducibility, model promotion gates and delayed-label monitoring.
- **Limitations:** Bash is an execution capability, not merely review. Prompt checklists cannot prove data lineage, metric validity or sandbox safety. Framework-specific suggested commands may be unavailable/stale. Must distinguish test execution from review-only work.
- **Company OS decision:** Adopt evidence categories for future model/LLM evaluation. Gate shell execution by task authorization; bind findings to exact diff, data/model versions, command and exit status; independent QA required for promotion.

## 4. network-architect
- **Declared tools/model:** Read, Grep; Sonnet.
- **Purpose:** Read-only enterprise/network design and focused skill routing.
- **Useful:** Clear boundary between architecture design and live configuration; explicit dependency on focused validation/troubleshooting skills.
- **Limitations:** Domain-specific and not a general Company OS manager. Tool list is appropriately narrow for planning, but referenced network skills require separate review.
- **Company OS decision:** Do not import as a core role. Preserve the general principle: architect plans, specialized operators validate, and state-changing configuration requires separate approval.

## 5. network-config-reviewer
- **Declared tools/model:** Read, Grep; Sonnet.
- **Purpose:** Read-only router/switch configuration review with severity and PASS/WARNING/BLOCK verdict.
- **Useful:** Evidence-backed findings, explicit destructive-change blockers, separation of blockers from improvements, rollback and maintenance-window requirements.
- **Limitations:** Cisco IOS/IOS-XE assumptions are platform-specific; static config review cannot establish live device state or whether an ACL/routing object is actually active. A PASS must not be interpreted as operational certification.
- **Company OS decision:** Not a general role. Reuse severity/evidence/verdict design only in domain-specific reviewers, with explicit residual-risk statements.

## 6. network-troubleshooter
- **Declared tools/model:** Read, Bash, Grep; Sonnet.
- **Purpose:** Read-only OSI-layer troubleshooting and evidence-backed root cause summary.
- **Useful:** Characterize impact/time/change, choose diagnostic layer, ask only useful questions, corroborate cause and separate remediation from diagnostics.
- **Limitations:** Bash can run state-changing commands despite prompt-only read-only language. Example command set is vendor/OS-specific and some commands can be expensive or expose sensitive network data. Prompt cannot enforce read-only behavior.
- **Company OS decision:** Domain-specific only. Tool policy must allowlist exact read-only commands and reject mutating operations; require explicit authorization for remediation.

## 7. opensource-forker
- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Haiku.
- **Purpose:** Copy internal projects to staging, remove secrets/internal references, generate env example, reset Git history and report changes.
- **Useful:** Separate staging copy, exclusion of obvious secret directories, fresh-history concept, detailed change report and follow-on independent sanitizer.
- **Critical limitations:** Regex-based secret extraction cannot guarantee detection; generic variable patterns can misclassify configuration; moving extracted values to .env.example can itself disclose secret material if the value is copied rather than replaced with a placeholder. Replacing internal references may break behavior. Git-history reset is destructive to the staged copy and must not affect the source. The workflow does not prove license/IP clearance or scan binaries/archives comprehensively.
- **Company OS decision:** Never run this as an autonomous one-step public-release action. Require isolated staging, source immutability, value-free placeholders, binary/history scanning, license/IP review, secret rotation where exposure is suspected, and independent human approval before publication.

## 8. opensource-packager
- **Declared tools/model:** Read, Write, Edit, Bash, Grep, Glob; Haiku.
- **Purpose:** Generate CLAUDE.md, setup.sh, README, LICENSE, contributing guidance and issue templates.
- **Useful:** Inspect actual repository before documenting commands; enhance existing docs; report unverifiable commands; include contributor workflow and setup prerequisites.
- **Limitations:** Generated setup scripts execute package-manager commands and may run migrations/build hooks. The sample script is a template, not a validated secure installer. License generation cannot determine ownership or grant rights. A claim of zero manual steps is aspirational, not verified.
- **Company OS decision:** Reuse documentation workflow, but never auto-select a license or execute generated setup scripts without owner approval and static review. Verify every command against repository scripts and CI.

## Cross-agent conclusions

1. A role's prompt mission is not a permission boundary; declared tools determine potential capabilities, and runtime authorization must be enforced separately.
2. Autonomous loops need durable budgets, cancellation, retry ceilings, checkpoints and rollback evidence.
3. Marketing and public-release workflows need evidence provenance and human publication approval.
4. Reviewers should be read-only by default; Bash access must be task-scoped and allowlisted where possible.
5. Secret stripping and regex scanning do not certify a repository as safe to publish. Preserve source, stage separately, and require independent sanitization.
6. Domain-specific network roles are not reusable company-wide managers, but their separation of design, validation and remediation is a useful pattern.

## Execution boundary

Eight agent prompt definitions were read from the pinned commit. No agent was executed, no shell command was run, no external account/network/device was accessed, no project was forked, no file was modified upstream, and no package or integration was installed. No agent prompt was copied into Company OS.
