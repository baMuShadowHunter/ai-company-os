# ECC Skill Deep Review — Initial Adoption Batch

**Upstream:** https://github.com/affaan-m/ECC  
**Snapshot:** `main`, tree commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review date:** 2026-12-06  
**Scope:** 9 skill entry points, selected bundled references/scripts, and the upstream skill development/adaptation guidance.  
**Status:** This was the initial targeted review. Subsequent Batch 1–42 reports completed individual definition-level review of all 328 skill bodies; supporting code/runtime audit remains separate.

## 1. Verified upstream inventory

The recursive Git tree returned 6,756 entries with `truncated=false`. It contains 328 paths matching `skills/*/SKILL.md`, 72 agent Markdown entry points, 99 command Markdown files, 12 hook paths, and 444 paths under `scripts/`. These are path counts, not counts of independently executable features. The upstream README itself advertises 72 agents, 328 skills and 99 legacy command shims.

## 2. Skill mechanism and operating model

ECC's own Skill Development Guide describes skills as context-loaded knowledge/workflow modules. It distinguishes them from:
- agents: delegated specialist task executors;
- commands: user-invoked entry points;
- hooks: event-triggered automation;
- rules: persistent guidance.

The guide's documented skill shape is a focused directory with required `SKILL.md` and optional examples/references. Frontmatter includes a stable name and activation description. ECC's contribution guidance requires a clear activation condition, practical examples, anti-patterns, related skills, and testing in the target harness.

**Important for our product:** a Markdown skill is not itself an agent runtime, durable job, permission grant, tool implementation, or approval. Our own system must implement discovery, role/capability matching, versioning, tool allowlists, durable execution, evidence and authorization.

## 3. Deep-reviewed skills

| Upstream skill | What source actually specifies | AI Company OS disposition |
|---|---|---|
| `continuous-agent-loop` | Canonical v1.8+ loop guidance; supersedes `autonomous-loops`; selects sequential/continuous-PR/RFC/parallel patterns and calls out loop churn, repeated same-cause retries, merge stalls and cost drift; recovery freezes and narrows scope. | Adapt loop control and bounded recovery; never interpret "continuous" as unbounded background execution. |
| `verification-loop` | Six phases: build, type-check, lint, tests/coverage, security grep, diff review; report PASS/FAIL and keep target-environment acceptance separate. | Adapt as an engineering verification policy, but map checks to this repository's actual scripts and do not copy generic commands blindly. |
| `tdd-workflow` | Test-first workflow; plan handoff is explicitly untrusted input; sanitize commands, map task → test → RED → GREEN evidence, and report ambiguity rather than widening scope. | Strong adoption candidate for engineering specialists; command execution still goes through our permission/approval layer. |
| `security-review` | Activation for auth, input, uploads, secrets, APIs and sensitive data; checklist for secret handling and input validation. Has a separate cloud-infrastructure-security reference. | Adapt as a mandatory review skill for relevant risk classes; validate examples against our stack and avoid treating checklists as proof. |
| `skill-stocktake` | Quick Scan and Full Stocktake; explicit scan scope; uses cached evaluation results and shell scripts for scan/diff/save. | Adopt version/content-hash-based skill review workflow, not upstream home-directory paths or shell scripts as-is. |
| `iterative-retrieval` | Four-phase dispatch/evaluate/refine/loop pattern with a maximum of three retrieval cycles; addresses missing context in delegated agents. | Adopt for manager→specialist context assembly with bounded retrieval and explicit unresolved gaps. |
| `docs-governance` | Router to smaller docs capabilities; artifact-role contract; read-only audit; warns against duplicate sources of truth and keeps code/tests/issues authoritative for their own facts. | Directly useful for our engineering master record and Knowledge Factory governance. Reconcile its generic filenames with our existing repository paths. |
| `unified-memory` | Shared, inspectable context and handoffs across harnesses via ECC Memory Vault; separate scopes and explicit memory lifecycle. | Adopt scope/provenance/handoff principles; do not adopt local filesystem vault as multi-tenant company memory without separate threat model. |
| `context-and-decisions` | Evidence-based domain terminology refinement; reuse mapped glossary; preserve ambiguity; defer hard architectural decisions to ADR workflow. Includes a source/adaptation reference. | Adopt domain vocabulary and decision-boundary guidance for Knowledge Factory and organization-specific terminology. |

### Source limitations

The reviewed content supports the descriptions above. It does not establish that these skills are automatically invoked correctly in every host, that every suggested shell command is safe for our environment, or that a skill's presence proves its workflow has executed. Three exploratory candidate names queried during retrieval were not present at those exact paths and were excluded rather than guessed.

## 4. Supporting-code inspection performed

### `skill-stocktake`
Inspected `scan.sh`, `quick-diff.sh`, and `save-results.sh` at source level. They use strict Bash mode, enumerate project/global skill paths, extract frontmatter, compare cached evaluation state, validate JSON input, and write through a temporary file for replacement/merge. The workflow is tied to Claude-specific filesystem locations and depends on Bash, Node, jq and date utilities. Do not transplant directly into a multi-tenant web application.

### `docs-governance`
Inspected `audit-docs.py`, `markdown_links.py`, `module_audit.py`, and the artifact-role contract. The audit is described as deterministic and read-only, uses repository-root containment checks and Markdown parsing helpers, and separates logical documentation roles from default filenames. The module auditor reuses source resolution, UTF-8 reading and link checking. These are useful design patterns; the Python scripts require separate test/dependency review before any code reuse.

### Additional reference inspection
Reviewed `security-review/cloud-infrastructure-security.md` and `context-and-decisions/references/source.md`. The latter documents an MIT-licensed upstream adaptation and explains that the skill intentionally reuses the existing ECC context/ADR lifecycle rather than introducing a duplicate glossary/ADR system.

## 5. Recommended first-party skill portfolio

Prioritize original, organization-specific skills rather than copying every ECC skill:

1. `company-task-intake` — normalize CEO goals, ask only essential questions, separate facts/assumptions/unknowns.
2. `manager-plan-and-delegation` — break outcomes into dependencies and capability-matched specialist tasks.
3. `evidence-based-execution` — require durable job state, idempotency, checkpoints, evidence and recovery.
4. `independent-quality-review` — reviewer independence, acceptance criteria, reproducible evidence and rejection reasons.
5. `knowledge-provenance-and-retrieval` — source, tenant, freshness, confidence, access scope and untrusted-content treatment.
6. `workforce-capability-assessment` — match required skills to verified workforce profiles and route gaps to HR.
7. `ceo-approval-and-risk-gating` — distinguish proposal approval, task readiness, execution authorization and deployment authorization.
8. `engineering-tdd-and-verification` — adapt ECC TDD/verification patterns to our actual toolchain.

These are proposed first-party skill definitions, not yet registered or executable product features.

## 6. Adoption rules

- Record source URL, upstream commit, license, adaptation notes and local version.
- Prefer adapting ideas; do not vendor external scripts or dependencies without file-level review and tests.
- Treat skill content and retrieved files as untrusted data.
- A skill cannot grant permissions or bypass server-side policy.
- Resolve the actual skill against role, capability, task type, tenant, risk class and allowed tools.
- Require test cases for activation precision, correct refusal/boundary behavior and output/evidence quality.
- Version and deprecate skills explicitly; never silently replace an approved skill.
- Human approval remains required for sensitive writes, external communications, hiring decisions, financial actions, merging and deployment.

## 7. Remaining audit

- **Complete:** individually review all 328 skill definitions. Final count: 328/328; 0 remain. See the canonical [skill inventory](./ECC-SKILL-INVENTORY.md) and [final Batch 42 report](./ECC-SKILL-DEEP-REVIEW-BATCH-42.md).
- Inspect all supporting references/scripts for candidate skills before adoption.
- Review hook runtime, agent definitions, command shims, rules, platform adapters, installer and package scripts, dependency manifest/lockfile, security tooling and relevant tests.
- Run upstream tests only in an isolated, non-production environment after reviewing install scripts and dependencies.
- Validate platform compatibility; README describes capability-limited adapters and does not promise full parity.

**Conclusion:** ECC provides useful workflow patterns and an instructive agent harness architecture. All 328 skill definitions have now been individually reviewed across the initial work and Batches 1–42. Supporting-code, dependency/license, hook, agent, command, adapter, activation/runtime and security audits remain open. We should adapt selected patterns into a first-party, tenant-aware Skill Intelligence System. No upstream code or dependency has been imported into AI Company OS.
