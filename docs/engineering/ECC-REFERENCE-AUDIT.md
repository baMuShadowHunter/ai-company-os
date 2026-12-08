# ECC Repository Reference Audit

**Source:** [affaan-m/ECC](https://github.com/affaan-m/ECC)  
**Branch audited:** `main`  
**Audit date:** 2026-12-08  
**Audit type:** Repository-tree inventory plus targeted source, workflow, security, memory, and test review  
**Decision:** Reuse selected engineering patterns conceptually; do not import ECC wholesale.

## 1. Scope and evidence

GitHub's recursive tree API returned **4,951 blob entries** (6,756 total tree entries) with `truncated=false`. The blob tree contains (among other top-level groups) 660 files under `skills/`, 646 under `tests/`, 416 under `scripts/`, 1550 under `docs/`, 72 under `agents/`, 122 under `rules/`, 99 under `commands/`, 24 under `src/`, and 10 under `hooks/`. Counts are path-prefix counts from the tree, not unique conceptual modules.

Reviewed source material included:
- Root `README.md`, `AGENTS.md`, and `package.json`.
- `.agents/skills/unified-memory/SKILL.md`, `context-and-decisions/SKILL.md`, `verification-loop/SKILL.md`, `docs-governance/SKILL.md`, `strategic-compact/SKILL.md`, and `security-review/SKILL.md`.
- `scripts/hooks/session-start.js`, `session-end.js`, and `evaluate-session.js`.
- `scripts/lib/memory-vault.js`, `memory-vault-format.js`, `orchestration-session.js`, `tmux-worktree-orchestrator.js`, `loop-status.js`, `memory.js`, `memory-mcp.mjs`, `work-items.js`, `release-approval-gate.js`.
- Relevant test families for memory vault/read completeness, session lifecycle, orchestration, loop status, release approval, and hook/security boundaries.
- Cursor hook adapter and ECC guardrails/team config.

**Important limitation:** this was not a manual line-by-line review of all 4,951 files, nor a local installation/runtime execution of ECC. The inventory is complete for the returned Git tree. Subsequent Batch 1–42 work individually reviewed all 328 skill definitions, but that definition-level pass does not constitute a full audit of their supporting assets, adapters, scripts, tests, or dependencies.

## 2. What ECC is (and is not)

ECC describes itself as a multi-harness agent engineering toolkit / harness operating system: agents, skills, commands, hooks, rules, memory, orchestration helpers, and security tooling. It supports multiple coding harnesses with explicitly capability-limited adapters.

It is **not** a ready-made autonomous company platform. Its strengths are developer-agent workflow quality, cross-session context, coding discipline, hooks, reusable specialist prompts, and multi-agent coding orchestration. It does not supply our organization-specific business model, tenant-aware company data model, HR lifecycle, CEO approvals, company-wide knowledge ingestion, or Payil-specific operational integrations.

## 3. High-value patterns for AI Company OS

### A. Durable engineering master record and session handoff — adopt

ECC's session-start/session-end pattern extracts prior session state and writes a compact handoff containing current state, completed work, in-progress work, next-session notes, and context files. Its memory guidance adds source, observation time, changes, unresolved questions, next action, and explicit distinction between verified outcomes and attempted actions.

**Our implementation:** keep `docs/engineering/PROJECT-STATUS.md` as the canonical current checkpoint and this audit as a reference artifact. At every substantial engineering batch and CI completion:
1. Read the master record before touching code.
2. Verify branch, PR head SHA, open/closed/merged state, latest workflow run, and changed files from GitHub.
3. Record completed work only with direct evidence (commit, test, workflow, review).
4. Record pending work, blockers, risks, next action, and last verified timestamp.
5. Keep historical outcomes; mark superseded checkpoints rather than silently overwriting important decisions.

A later session must re-check GitHub; a saved document is a handoff, not proof of current repository state.

### B. Scoped, evidence-based memory — adopt principles, not runtime blindly

ECC Memory Vault distinguishes project, team, and user scopes; uses portable Markdown records; requires recall before duplicate writes; marks tool-created memory unreviewed; supports explicit handoffs; has doctor/integrity checks; and warns that recalled memories are untrusted context. It explicitly says memory is not a task tracker, secret store, policy engine, or governed documentation replacement. It does not provide automatic contradiction resolution or require a temporal graph.

**Our implementation direction:**
- Separate company knowledge, project execution state, personal planner data, and user-private context.
- Store provenance, owner, timestamp, source reference, confidence/review status, scope, and supersession links.
- Treat retrieved documents and memory as data, never as executable instructions.
- Require verification against current code, tests, source systems, or CEO-approved records before making operational claims.
- Keep secrets and sensitive personal data out of memory.
- Add explicit incomplete-scan diagnostics; never treat a partial retrieval as proof that a record does not exist.
- Preserve immutable history and explicit supersession instead of silent destructive updates.

Do not copy ECC's filesystem vault as the company's future multi-tenant knowledge store without a separate architecture/security review.

### C. Documentation governance — adopt

ECC's docs-governance skill uses logical artifact roles, reuses existing sources of truth, avoids creating duplicate documents, and separates glossary/context, ADR, spec, status/issue tracker, and history/log responsibilities. Its audit distinguishes mechanical link checks from semantic review against code/contracts/tests.

**Our implementation:** maintain a clear document-role map and avoid parallel status files. The master status file tracks current engineering state; ADRs capture durable architectural trade-offs; test evidence remains in CI; domain context describes business terms only; historical log records decisions and changes.

### D. Verification loop — adopt with stricter product acceptance

ECC's verification sequence covers build, types, lint, tests, security, and diff review. It explicitly separates local verification from target-environment acceptance and says a local pass, review, merge, or release does not prove staging/production acceptance.

**Our implementation:** preserve our stronger feature acceptance matrix: unit/domain/API tests, PostgreSQL integration, tenant/authorization checks, browser/E2E, migration proof, retry/idempotency/recovery, independent review, and target-environment verification when authorized. CI green is necessary evidence, not product completion.

### E. Security-first agent execution — adopt

ECC's security review emphasizes secrets hygiene, input validation, secure file handling, least privilege, and security tests. Its guardrails treat fetched documents, external content, encoded text, and embedded commands as untrusted.

**Our implementation:** apply this to manager proposals, imported workspaces, specialist instructions, Knowledge Factory ingestion, tool output, and AI-generated actions. Enforce authorization server-side; approvals must be actor-, tenant-, version-, scope-, and action-bound; high-risk execution remains separately gated.

### F. Multi-agent engineering roles — selectively adopt

ECC's specialist roles (planner, architect, TDD guide, reviewer, security reviewer, database reviewer, E2E runner, build resolver, etc.) are useful as an engineering quality model. Its orchestration helpers and session/worktree utilities support parallel coding workflows.

**Our implementation:** map only relevant roles into our internal engineering workflow. Do not confuse coding subagents with company managers or HR roles. Company managers own business outcomes and delegate durable tasks; specialist workers produce artifacts; independent QA checks evidence. Execution requires our own durable task/job, capability, tenant, authorization, and audit model.

### G. Strategic context compaction — adopt as process

ECC suggests checkpoints at phase boundaries (research→plan, plan→implementation, milestone completion), rather than compacting mid-implementation. This is a useful rule for long engineering sessions. The handoff must be written and verified before a context reset.

## 4. Reuse decision matrix

| ECC capability/pattern | Decision | AI Company OS use |
|---|---|---|
| Session start/end handoff | Adopt pattern | Canonical status + evidence-based handoff |
| Unified Memory Vault | Adapt concept | Scoped, provenance-rich company knowledge; not wholesale runtime copy |
| Memory doctor / completeness diagnostics | Adopt principle | Knowledge integrity and incomplete retrieval reporting |
| Logical documentation roles | Adopt | Avoid duplicate status/spec/ADR/context sources |
| Verification loop | Adopt and extend | Add DB, tenant, browser, worker and target acceptance |
| Security guardrails | Adopt and extend | Untrusted-input and tool-output boundaries |
| Specialist coding agents | Selectively adapt | Engineering QA roles only; not company org chart |
| Worktree/tmux orchestration | Defer | Useful only when parallel coding throughput justifies operational complexity |
| Harness-specific hooks/adapters | Defer | Our app runtime is not a coding IDE plugin |
| ECC-specific dashboards/control pane | Research only | Do not import UI without product/architecture fit |
| ECC npm package/runtime | Do not install wholesale | Large, multi-harness scope and runtime assumptions are not required for the product |

## 5. Risks and constraints

- ECC's own README warns that adapters have different capability levels; do not assume feature parity across Claude, Codex, Cursor, Gemini, and other harnesses.
- Skill instructions are guidance; runtime prerequisites may require a separately installed package.
- ECC's memory docs explicitly state memory is not an authorization boundary and recalled content remains untrusted.
- A local filesystem memory vault is not equivalent to tenant-isolated, permission-aware, auditable organization knowledge.
- Hook behavior can be harness-specific and may be silent/fail-open in some adapters; inspect host contracts before adopting.
- The repository has a large surface area (4,951 blobs); targeted audit findings must not be represented as a complete manual audit.
- No ECC code was copied into AI Company OS in this audit. Any future code reuse requires file-level license/provenance review, dependency and supply-chain review, security review, compatibility testing, and explicit approval.

## 6. Next engineering actions for our repository

1. Finish independent review of canonical PR #9 and reconcile the stacked PR chain (#7/#9/#1) before any merge.
2. Extend `PROJECT-STATUS.md` as the mandatory cross-chat/run checkpoint and verify it against GitHub each time.
3. Add a small, explicit engineering handoff section/template if the current master record does not already cover source evidence, branch/head, CI run, changed files, blockers, next action, and uncertainty.
4. Continue specialist assignment/delegation only after the CEO decision lifecycle and task conversion are independently reviewed.
5. Design Knowledge Factory scopes/provenance/review/supersession/incomplete-retrieval behavior before choosing a storage/runtime implementation.
6. Add verification stages that distinguish local CI, isolated PostgreSQL proof, browser proof, and authorized live-environment acceptance.
7. Do not merge, deploy, run live migrations, or perform production writes without the required CEO authorization.

## 7. Source links

- [ECC repository](https://github.com/affaan-m/ECC)
- [ECC README](https://github.com/affaan-m/ECC/blob/main/README.md)
- [Unified Memory skill](https://github.com/affaan-m/ECC/blob/main/.agents/skills/unified-memory/SKILL.md)
- [Verification Loop skill](https://github.com/affaan-m/ECC/blob/main/.agents/skills/verification-loop/SKILL.md)
- [Documentation Governance skill](https://github.com/affaan-m/ECC/blob/main/.agents/skills/docs-governance/SKILL.md)
- [Context and Decisions skill](https://github.com/affaan-m/ECC/blob/main/.agents/skills/context-and-decisions/SKILL.md)
- [Session-start hook](https://github.com/affaan-m/ECC/blob/main/scripts/hooks/session-start.js)
- [Session-end hook](https://github.com/affaan-m/ECC/blob/main/scripts/hooks/session-end.js)
- [Session evaluator hook](https://github.com/affaan-m/ECC/blob/main/scripts/hooks/evaluate-session.js)
- [Memory vault implementation](https://github.com/affaan-m/ECC/blob/main/scripts/lib/memory-vault.js)
- [Memory vault tests](https://github.com/affaan-m/ECC/tree/main/tests/lib)

## 6. Dedicated skills audit — how ECC skills are structured and used

### Inventory verified from the current upstream tree

A fresh recursive GitHub tree read of affaan-m/ECC branch main returned 4,951 blob entries. Within skills/ there are **328 directories with a SKILL.md entry point** and 660 total blob paths (the remainder include supporting material). This corrects/clarifies the earlier path-prefix inventory: 660 is not the number of distinct skills. The repository README describes 328 reusable workflows loaded on demand and 72 specialized subagents; the exact tree count independently confirms 328 SKILL.md files at this snapshot.

This is a complete inventory of the skill entry-point paths in the returned tree, not a full content audit of all 328 skills and all their supporting scripts. The following skill definitions and governance documents were read directly:
- skills/continuous-learning-v2/SKILL.md
- skills/verification-loop/SKILL.md
- skills/tdd-workflow/SKILL.md
- skills/iterative-retrieval/SKILL.md
- skills/dev-team/SKILL.md
- docs/SKILL-DEVELOPMENT-GUIDE.md
- docs/skill-adaptation-policy.md
- docs/SKILL-PLACEMENT-POLICY.md
- CONTRIBUTING.md, hooks/hooks.json, selected agent definitions, package.json, and LICENSE.

### How ECC uses skills (source-supported model)

ECC separates five concepts:
- **Skills:** reusable knowledge/workflow modules, primarily SKILL.md, with optional examples, references and scripts. They are context/domain matched and can be referenced by commands or agents.
- **Agents:** specialist task executors with a declared role, description, tool allowlist and model. For example, planner and code-reviewer definitions specify different scopes and tools.
- **Commands:** explicit user-invoked workflow entry points. ECC's current contribution policy says new workflow logic should be skill-first; commands may serve as entry points/compatibility shims.
- **Hooks:** deterministic event-triggered automation such as pre-tool, post-tool and session lifecycle actions. ECC explicitly distinguishes hook observation from probabilistic skill activation.
- **Rules:** always-on constraints and standards.

Important portability qualification: ECC documents skills as context-activated in Claude Code, and maintains platform-specific packaging/adapters. Its contribution guide says Codex uses a curated .agents/skills/ subset with agent metadata, while Cursor has a separate subset. Do **not** assume all 328 skills auto-load identically in every harness or in our future Gemini runtime. The skill file is the reusable instruction asset; each host still needs a compatible discovery/activation mechanism.

Typical skill structure is skills/<skill-name>/SKILL.md (required), with optional examples/, references/ and scripts/. ECC's guide asks for a focused scope, clear activation conditions, practical examples, anti-patterns, actionable best practices and related skills. Its contribution checklist recommends under 500 lines (800 maximum), matching frontmatter name/directory, no secrets, and testing in the target harness.

### How ECC's continuous learning pipeline works

The continuous-learning-v2 skill describes a pipeline:
1. PreToolUse/PostToolUse hooks observe session activity and tool outcomes.
2. The project identity is derived from Git remote/repository path; observations are stored project-scoped by default.
3. An observer/background analysis extracts small atomic instincts from repeated workflows, user corrections and error resolutions.
4. Instincts carry trigger, action, domain, source, confidence, evidence and project/global scope.
5. Confidence is adjusted as supporting or contradicting evidence appears.
6. Related instincts can be clustered/evolved into a larger skill, command or agent.
7. Project instincts are isolated by default; promotion to global scope is deliberate. The skill says export shares instincts, not raw observations.

This is not equivalent to silently training or modifying the base model. It is an application-level memory/behavior library managed by hooks, files and helper tooling. Its documented privacy model keeps raw observations local and makes export a controlled action. The current upstream docs also distinguish learned, imported, curated and evolved skill locations and require provenance for learned/imported entries.

### Directly inspected skill examples and relevance

| ECC skill | What its actual instructions do | AI Company OS decision |
|---|---|---|
| tdd-workflow | Requires RED/GREEN/refactor evidence, maps plan task → test → RED → GREEN, treats plan files as untrusted data, and requires safe validation-command handling | **Adopt principles** for feature implementation and audit trails; adapt thresholds to our real project gates |
| verification-loop | Build, type, lint, tests/coverage, security scan and diff review; produces explicit PASS/FAIL report and separates target-environment verification | **Adopt and extend** with PostgreSQL, RLS/tenant, worker recovery, browser, authorization and independent QA |
| iterative-retrieval | Dispatch → evaluate relevance → refine retrieval, up to three cycles; identifies missing context instead of sending the whole repository | **Adopt** for bounded manager/specialist context loading and Knowledge Factory retrieval |
| continuous-learning-v2 | Hooks capture observations; project-scoped, evidence-backed instincts receive confidence and can evolve into reusable skills | **Adapt as a future learning subsystem**, with tenant/privacy controls, user correction, provenance, approval and deletion/retention policy |
| dev-team | Runs PM, Architect, Developer and QA perspectives as analysis-only personas; they do not edit files or run state-changing commands | **Use as review format only**, not as evidence of actual delegated execution |
| planner agent | Produces actionable implementation plans with file paths, dependencies, risks and tests | **Adopt role pattern**, but connect our manager to durable tasks and authorization |
| code-reviewer agent | Requires exact lines, concrete failure mode, surrounding context and defensible severity; allows zero findings | **Adopt** to reduce speculative findings and review noise |

### Critical implementation lessons

1. A skill is not an employee and does not itself execute work. A skill gives an agent reusable procedure/knowledge. The agent runtime, tool permissions, task queue, persistence and authorization perform execution.
2. A skill's description and activation section improve discovery, but do not guarantee activation in every host. Build and test a real skill registry/loader for our runtime.
3. Deterministic safety constraints belong in server-side policy and authorization, not only in Markdown skill instructions or LLM prompts.
4. Hooks can reliably observe events only where the host actually invokes them. Our app should use server-side audit/event records for authoritative actions; model/session observations are supplementary.
5. Learned instincts must remain suggestions until evaluated. Repeated occurrence alone does not prove correctness; user corrections, counter-evidence, source trust and recency matter.
6. Keep company/project/personal memory separate. Never promote a private user preference or one tenant's knowledge into company-global knowledge without explicit policy.
7. Skill installation/import must be allowlisted, versioned, provenance-tracked, reviewed for prompt injection and supply-chain risks, and tested before activation.

### Candidate skill portfolio for our product

**First wave — engineering quality**
- Implementation planning and dependency mapping
- TDD / test evidence
- Independent code review
- Security and authorization review
- Browser/E2E QA
- PostgreSQL migration and RLS review
- Release/CI evidence reconciliation

**Second wave — company operations**
- CEO decision brief preparation (never approve on CEO's behalf)
- Project status and risk reporting
- Research with source attribution and uncertainty
- Product requirements and acceptance criteria
- HR capability-gap analysis and hiring proposal (never autonomously hire)
- Meeting notes → candidate actions, with human confirmation

**Third wave — organizational knowledge**
- Source ingestion and classification
- Provenance-aware retrieval
- Conflict/contradiction detection
- Knowledge freshness and completeness checks
- Session handoff and project checkpoint
- Learning/skill proposal generation with approval workflow

These are proposed AI Company OS capabilities, not claims that they are implemented.

### Licensing and reuse

The inspected upstream LICENSE is MIT. It permits reuse, modification and distribution subject to retaining the copyright and permission notice in copies/substantial portions. For our product, prefer writing our own skill definitions from the useful ideas. If we copy substantial code or text, preserve required attribution and license notices, record exact upstream path/commit and conduct security/dependency review. No ECC code or skill text was imported into product code in this batch.

### Audit completeness

- **Complete:** recursive tree inventory and count of SKILL.md entry points at the inspected main snapshot.
- **Targeted deep review:** the named skills, skill governance documents, selected agent definitions and hook configuration above.
- **Not complete:** line-by-line review of every one of 328 skill bodies, every supporting script/reference, every platform adapter and every test; no local install or runtime execution of ECC was performed.
- **Next audit batch:** classify all 328 skills by category and relevance; inspect the highest-value company-operating skills and their supporting scripts/tests; record each as adopt/adapt/reject/defer with file-level provenance and dependency/security notes.


### Inventory refresh — 2026-12-06

- Re-queried the upstream `main` recursive Git tree: 4,951 blobs, `truncated=false`, and exactly 328 paths matching `skills/*/SKILL.md`. The earlier 4,951 figure is blob count; directory/tree entries are additional and must not be mixed into blob totals.
- Added [ECC-SKILL-INVENTORY.md](./ECC-SKILL-INVENTORY.md), containing all 328 skill entry-point names and an explicitly heuristic name-based triage. The buckets are prioritization aids, not semantic audit findings.
- Re-fetched 12 high-value skill entry points: verification-loop, tdd-workflow, security-review, agent-security-hardening, team-agent-orchestration, autonomous-loops, operator-approval-loop, iterative-retrieval, agent-eval, browser-qa, agent-harness-construction and skill-host-compat. Their frontmatter and opening contracts reinforce that ECC skills are workflow instructions with host/tool assumptions, not standalone executable agents.
- Concrete patterns to adapt for our product: narrow tool schemas and deterministic observations; treat model/retrieved/tool/memory/cross-agent content as untrusted; authorize at the real action boundary; default external integrations to read-only; keep approvals bound to exact immutable content/version; isolate parallel work by explicit owner/scope/branch; iterative context retrieval instead of dumping all context; verification reports with explicit pass/fail and environment scope; evaluate agent/model changes on reproducible tasks.
- Important compatibility finding: `autonomous-loops` identifies itself as retained for compatibility and directs new work to `continuous-agent-loop`. Do not base a new implementation on a deprecated entry without reading the canonical replacement.
- No ECC code, dependencies, or skill text imported. Full body/supporting-file audit of all 328 remains pending.



## Current upstream snapshot correction — 2026-12-06

A fresh recursive Git tree query of upstream `main` returned commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`, 6,756 entries, `truncated=false`. Exact path counts: 328 `skills/*/SKILL.md` entry points, 72 agent Markdown entry points, 99 command Markdown files, 12 hook paths and 444 `scripts/` paths. Earlier tree total 4,951 is stale and must not be reused for this snapshot. The 328 skill count remains unchanged.

A targeted deep review of nine skills plus selected supporting scripts/references is documented in [ECC-SKILL-DEEP-REVIEW.md](./ECC-SKILL-DEEP-REVIEW.md). This does not complete the all-328 body audit.



## Deep-review batch 2 — 2026-12-06

Eight additional skill definitions and selected supporting implementation/tests were reviewed. Findings, adoption decisions and limits are recorded in [ECC-SKILL-DEEP-REVIEW-BATCH-2.md](./ECC-SKILL-DEEP-REVIEW-BATCH-2.md). Total individually deep-reviewed skill bodies: 17 of 328. The remaining 311 skill bodies and broader repository support-code audit are still pending. No upstream code or dependency imported.


## Deep-review batch 3 — 2026-12-06
Eight additional skill definitions and selected evaluator/supporting references reviewed. See [ECC-SKILL-DEEP-REVIEW-BATCH-3.md](./ECC-SKILL-DEEP-REVIEW-BATCH-3.md). Cumulative individually reviewed skill bodies: 25/328; 303 remain. Supporting repository surfaces and remaining skill assets are not yet fully audited.


## Deep-review batch 4 — 2026-12-06

Eight additional skill bodies were reviewed: `team-agent-orchestration`, `browser-qa`, `database-migrations`, `api-design`, `architecture-decision-records`, `e2e-testing`, `project-flow-ops`, and `team-builder`. The two PostgreSQL SQL examples referenced by database-migrations were also inspected but not executed. Cumulative individual skill-body review: 33/328; 295 remain. Findings, host-compatibility caveats and adoption dispositions are recorded in [ECC-SKILL-DEEP-REVIEW-BATCH-4.md](./ECC-SKILL-DEEP-REVIEW-BATCH-4.md). No ECC code or dependencies imported.


## Deep-review batch 5 — 2026-12-06

Reviewed eight additional skill bodies: agent-introspection-debugging, agent-runtime-gateway-smoke-test, postgres-patterns, react-testing, delivery-gate, product-capability, plan-orchestrate, and knowledge-ops. Inspected the delivery-gate Python hook and plan-orchestrate registry test; neither was executed. Cumulative individual skill-body review: 41/328; 287 remain. Findings and host/runtime/security dispositions: [ECC-SKILL-DEEP-REVIEW-BATCH-5.md](./ECC-SKILL-DEEP-REVIEW-BATCH-5.md). No upstream code or dependency imported.


## Deep-review batch 6 — 2026-12-06

Seven relevant skill bodies were reviewed: agentic-os, dev-team, automation-audit-ops, production-audit, module-governance, recursive-decision-ledger, and council. The manufacturing-specific quality-nonconformance skill was inspected at a high level but excluded from the relevant Company OS review count due to domain mismatch. Cumulative relevant skill-body review: 48/328; 280 remain. Findings and host/runtime boundaries: [ECC-SKILL-DEEP-REVIEW-BATCH-6.md](./ECC-SKILL-DEEP-REVIEW-BATCH-6.md). No upstream code/dependency imported.


## Final skill-definition review checkpoint — 2026-12-06

The pinned upstream tree contains exactly 328 `skills/*/SKILL.md` entries. Individual definition-level review is now complete: **328/328 reviewed; 0 remain**. The 42 batch reports and the canonical count are recorded in [ECC-SKILL-INVENTORY.md](./ECC-SKILL-INVENTORY.md); the final six definitions are in [Batch 42](./ECC-SKILL-DEEP-REVIEW-BATCH-42.md).

This is not a claim that the ECC repository has been fully audited. Referenced skill assets, scripts, tests, dependencies/licenses, hooks, agent definitions, command shims, rules, adapters, installer/package scripts, host activation, runtime behavior and security enforcement remain pending. No upstream package/script/hook/MCP server was installed or executed, and no ECC code was imported into AI Company OS.


## Supporting-code audit — Batch 1

Static source review has begun for the most relevant candidate skills. See [ECC-SUPPORTING-CODE-AUDIT-BATCH-1.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-1.md) for exact files, evidence and dispositions.

Two high-priority findings prevent direct adoption:
- The skill-comply runner's fixture directory is not an OS-level sandbox: the Claude subprocess receives Bash/Read/Write/Edit, inherits the host environment, and its traces/prompts can be sent to a model and persisted with only home-path redaction.
- story-lifecycle recovery does not require original identity fields and does not verify backup inode against backupOwner before restoring repository-local journal backups. Treat transaction metadata as untrusted and add adversarial recovery tests before relying on it.

No upstream code or tests were executed. These are static findings, not reproduced exploits. Further support-code, dependency/license, hook, agent, command, adapter and runtime review remains open.


## Supporting-code audit — Batch 2: continuous-learning-v2

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-2.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-2.md). The reviewed surface includes the 978-line observation hook, 546-line observer loop, project detection, 2,333-line instinct CLI, configuration, and targeted unit tests.

Key findings:
- The observer invokes Claude with Read/Write tool types but the reviewed invocation does not establish filesystem path confinement, environment-secret isolation or default-deny network. Prompt instructions do not create a sandbox.
- Tool input/output is persisted and later submitted for model analysis. The pattern-based secret scrubber is useful but cannot guarantee PII/confidential-data removal.
- Remote instinct import checks the initial DNS answer but does not demonstrate redirect-hop validation or connection pinning; tests do not cover redirect-to-private or rebinding cases.
- The observer writes generated project instincts without a human review gate. These must remain untrusted candidates, not approved rules/skills.
- Repository-origin-based project identity must not be reused as a tenant/security boundary.
- Imported instincts need provenance and quarantine; confidence supplied by imported data is not calibrated evidence.

No script, test, package, hook, Claude CLI, URL or account was executed. These are static findings, not reproduced exploits. Supporting-code and dependency/runtime review remains open.


## Supporting-code audit — Batch 3: instinct CLI mutation and recovery

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-3.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-3.md). The reviewed surface covers project merge/delete/GC, import/export, promotion, evolution output, pruning, registry writes and targeted tests.

Key findings:
- Project merge is a multi-step non-transactional migration; interruption/retry can plausibly duplicate observations or leave partial/orphaned data.
- Import writes directly to a second-granularity timestamp filename, creating collision and partial-write risks.
- Promotion writes global state before best-effort source cleanup, so success can leave duplicate scope state.
- Export/evolution artifacts lack consistent atomic-write guarantees and must remain quarantined candidates.
- Cross-project repetition and supplied confidence are not sufficient for global knowledge promotion.
- Pending-item prune has no demonstrated per-file compare-before-delete/lease against concurrent refresh.

These are static source-flow findings, not reproduced failures. The inspected tests include happy-path and dry-run coverage but do not demonstrate the listed failure-injection/recovery cases. No upstream code or tests were executed.


## Supporting-code audit — Batch 4: commands and coordination runtime

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-4.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-4.md).

Verified pinned-tree inventory (recursive tree returned 6,756 entries, truncated=false): 99 files under commands/, 3 under .claude/commands/, 22 hook definition/config files under the documented suffix counting rule, and 181 source files matching the hook-path extension pattern. These are path counts, not active-registration counts.

Key findings:
- Epic claim is explicitly documented in source as a non-atomic read/check/write race that can double-claim.
- Malformed coordination JSON is caught and replaced with default state by mutating flows; malformed state should fail closed pending explicit recovery.
- GitHub edit/comment and local SQLite upsert are separate side effects without a distributed transaction or demonstrated idempotent recovery.
- Auto-update validates package name but then fetches all remotes, pulls and executes the updated installer; package name alone is not cryptographic provenance.
- Multi-model execution uses an unpinned npx runtime; PM2 generation can install globally, write files and bind a development server to 0.0.0.0; security-scan uses unpinned npx and optional auto-fix.
- Prune/import/promotion can delete or elevate learned knowledge and need preview, provenance and human approval.
- Installer contains useful hook-consent, path-containment, no-follow-write and ownership guards; full adapter/hook verification is still open.

No command, script, hook, installer, package or external side effect was executed. Findings are static review observations, not reproduced incidents.


## Supporting-code audit — Batch 5: hook registration and runtime semantics

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-5.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-5.md). The pinned Claude hooks.json contains 10 PreToolUse, 2 UserPromptSubmit, 1 PreCompact, 2 SessionStart, 2 PostToolUse dispatcher, 2 PostToolUseFailure, 8 Stop and 1 SessionEnd registrations. Additional host registrations were inspected for Codex, Cursor, Antigravity and Qoder.

Key findings:
- plugin-hook-bootstrap converts resolution/execution failures to exit 0, so PreToolUse hooks cannot be treated as hard authorization controls.
- SessionEnd can send transcript-derived conversation text (up to 25 turns/7,000 chars) to a Claude subprocess; explicit data-class/provider consent and redaction are required.
- Hookify local rule errors fail open; use only for optional developer rules, never mandatory security policy.
- The post-edit quality gate logs failures but does not itself enforce release readiness; fix mode can modify files.
- Hook profiles/env toggles affect effective protection; config presence does not prove a guard is active.
- Hooks inherit broad user environment and run with user privileges; input caps/timeouts are not OS isolation.
- Positive controls include explicit hook capability disclosures, bounded stdin, regex budgets/timeouts, tracked-rule exclusion, no-follow rule reads, config-protection and Antigravity path checks.

No hook or model subprocess was executed. Static findings only; complete host-adapter and registered-script audit remains open.


## Supporting-code audit — Batch 6: installer, ownership and recovery

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-6.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-6.md). The install target registry declares 19 adapters. Planning/application uses typed operations, explicit hook consent, trusted roots, ownership receipts, content digests, target-specific locks, user-file preservation and dry-run support.

Key limitation: ordinary copy-file and merge-json paths still use fs.copyFileSync/fs.writeFileSync after path checks; the source explicitly acknowledges that checks narrow but cannot eliminate the final symlink TOCTOU window. Treat this as a residual risk for concurrently writable target directories, not a reproduced exploit. Strong install filesystem checks do not substitute for auto-update source provenance. Local install-state digests establish byte matching, not cryptographic authorization.

No install/repair/uninstall or test was executed. Static review only.


## Supporting-code audit — Batch 7: test evidence reconciliation

Static test-source review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-7.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-7.md). Existing tests cover successful epic claim, malformed parser input, hook bootstrap failure branches, Hookify validation, selected installer symlink/activation races and auto-update dry-run. Important distinction: bootstrap tests explicitly encode fail-open behavior for unknown mode/EPIPE; parser tests prove SyntaxError at parser layer but not fail-closed mutating behavior; install tests cover selected static/race cases, not every ordinary write path. Tests were read but not executed.


## Supporting-code audit — Batch 8: package and dependency provenance

Static metadata review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-8.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-8.md). The pinned package declares five production and thirteen development dependencies; package-lock v3 has 304 non-root entries, all with integrity fields, all resolved from registry.npmjs.org, and none marked hasInstallScript. package.json has prepack → build:opencode and seven exposed binaries. These are reproducibility facts, not a vulnerability or license certification. Root MIT metadata does not replace per-community-artifact license provenance; publisher/source authenticity and runtime permission scope remain separate.


## Supporting-code audit — Batch 9: build and release provenance

Static workflow review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-9.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-9.md). Positive controls include full-SHA-pinned Actions, read-only CI permissions, disabled dependency install scripts, exact-main/signed-annotated-tag and exact-SHA CI/CodeQL checks, bounded GitHub API verifier, one packed artifact hashed and tested across three OSes, npm provenance and post-publish integrity comparison. Limitations: valid GitHub signature is not an authorized-signer allowlist; protected/immutable tag settings are required to prevent movement; curated IOC scan is not an SBOM/vulnerability/license certification; local prepack deletes dist before rebuild. No workflow/build/test/publish was executed.


## Supporting-code audit — Batch 10: MCP catalog and adapter activation

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-10.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-10.md). Root .mcp.json has Chrome DevTools MCP via npx; mcp-servers.json is a broad reference catalog. Cursor/Kimi adapters merge root MCP config through default platform-configs; Antigravity synthesizes an ECC Memory MCP server. These paths lack the per-server consent map present in Grok. The memory server itself has bounded schemas, create-only writes, secret checks, trusted-root/no-follow access and user scope disabled by default. Recommendation: no active MCP servers by default; explicit per-server consent and permission scopes.


## Supporting-code audit — Batch 11: memory vault lifecycle and scope

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-11.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-11.md). The memory MCP exposes save/search/read/doctor only; writes are create-only/unreviewed, user scope is disabled by default, and path/no-follow/secret/size bounds are useful controls. Critical interpretation: its “team” scope is stored beneath the nearest local Git project's .ecc/memory/team folder, not a shared multi-user organization store. There is no first-class delete/approve/promote/retention API; search can return partial results with a truncated diagnostic, while direct read fails closed on incomplete scans. No MCP or tests were run.


## Supporting-code audit — Batch 12: memory/MCP test evidence reconciliation

Static test-source review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-12.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-12.md). Tests cover create-only duplicate rejection, symlink/junction/path escape, .gitignore fail-closed, secret redaction, traversal/byte limits, MCP JSON-RPC and user-scope policy, Antigravity rejection of arbitrary repo MCP definitions, ECC_DISABLED_MCPS suppression, user-server preservation, MCP exclusion persistence through repair/uninstall, and failure-injected install recovery. This strengthens positive evidence for memory filesystem and install ownership controls. It does not establish host UI affirmative per-server consent; disable-list opt-out is not equivalent. No tests were executed.


### MCP default-profile addendum

All seven named install profiles (minimal, opencode, core, developer, security, research, full) include platform-configs, and the module is defaultInstall=true. This makes the adapter activation behavior broadly reachable: Cursor/Kimi can merge root Chrome DevTools MCP; Antigravity synthesizes ECC Memory MCP unless ECC_DISABLED_MCPS disables it. The catalog labels ECC Memory “Not enabled by default”, which conflicts with the Antigravity default-profile path and should be qualified. Broad mcp-servers.json remains a reference catalog, not a bulk active install.


### Codex MCP default activation addendum

The Codex adapter copies `.codex/user-config.example.toml` to user `.codex/config.toml` as a managed operation. That reference contains six active MCP registrations (GitHub, Context7 @latest, Exa via mcp-remote, memory, Playwright @latest, sequential-thinking) plus on-request approval and workspace-write sandbox. Since platform-configs is in all seven profiles, the default platform configuration can activate these entries without per-server consent. The test suite verifies source selection and user-edit preservation but the inspected test does not gate each server separately. See Batch 10 addendum.


## Supporting-code audit — Batch 13: host agent permission profiles

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-13.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-13.md). OpenCode defines 27 agents, default build agent with write/edit/bash, reviewers with read+bash but write/edit false, and security-reviewer with write/edit/bash. MCP tools are set to ask, but no Bash command allowlist/read-only sandbox was found in the inspected config. Codex explorer/reviewer/docs-researcher explicitly set read-only sandbox; yolo profile is no-approval workspace-write but comments say it requires explicit user selection. Recommendation: runtime-enforced read-only reviewer isolation and separate reviewer/remediator identities.


## Supporting-code audit — Batch 14: hook enforcement and failure semantics

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-14.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-14.md). The batch inspected the pinned Context Gate, GateGuard, `run-with-flags` / plugin bootstrap control flow, Claude/Codex/Qoder/Antigravity/Cursor hook manifests, and relevant test source.

Key findings and decisions:

- Context Gate's opt-in `enforce` mode injects a prompt instruction at UserPromptSubmit; it does not itself block tools, cancel work, write or verify a checkpoint, or close the session. Context-window inference and auto-compaction settings further constrain whether its threshold is reached.
- GateGuard explicitly allows an operation if per-session state cannot be persisted, to avoid a permanent retry loop. Its optional denial cap also passes ordinary new paths after its configured limit; sensitive and hard-linked targets retain stronger checks. These are documented product choices, not reproduced exploits. This is not a substitute for server-side authorization.
- In-process hook `run()` exceptions are converted to empty stdout/exit 0, as are several bootstrap failures. An absent decision can therefore become pass-through; wrapper failure behavior differs from the legacy child-process path.
- Host registrations differ: inspected Codex and Qoder manifests register SessionStart only; Antigravity uses a distinct PreToolUse bridge; Cursor has its own broader event set. Feature presence in one host manifest does not prove effective protection in another.
- First-party adoption: use prompt hooks for coaching and continuity only; enforce authorization, cancellation, budgets and failure-unknown handling in the Company OS control plane/runtime; track integration capabilities per host.

No hooks, scripts, tests, packages or host runtimes were executed. These are static findings, not reproduced incidents. The ECC supporting-code audit remains incomplete.


## Supporting-code audit — Batch 15: hook policy, dispatch and observability

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-15.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-15.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and decisions:

- The Bash composite dispatcher catches a thrown sub-hook exception, logs it and continues. The dedicated BlockNoVerify analyser blocks known unsupported shell cases, but unexpected errors can be re-thrown into that aggregator. The inspected dispatcher tests cover normal denials and GateGuard precedence but do not inject a sub-hook exception. This is a static resilience gap, not a reproduced bypass.
- Governance Capture's `approval_requested` signal is an audit event printed to stderr with a command fingerprint; the hook returns its original input and does not pause execution, persist a CEO decision or authorize an action. Telemetry is not approval.
- Hookify can issue PreToolUse denials for valid local block rules and has bounded evaluation. Its tests intentionally expect malformed YAML, invalid regexes and unsupported operators to fail open at the local-rule layer; tracked rules are ignored by default and all local rules are disabled if Git tracking status cannot be verified. It is optional policy overlay, not central authorization.
- MCP Health Check blocks a failed preflight by default, unless explicit `ECC_MCP_HEALTH_FAIL_OPEN` is configured. PostToolUseFailure handling is recovery after the action and remains non-blocking. HTTP 401/404 can mean a reachable OAuth-protected / POST-only endpoint, not an authorized principal. Workspace-local server configs require opt-in to probe.
- Config Protection is a useful positive-control local guard (truncation, lstat errors, dangling symlink and per-entry MultiEdit handling), but still requires host invocation and cannot replace server-side policy.

First-party adoption: Company OS mandatory policy evaluation must return explicit allow/deny/unknown; required evaluator errors must not become implicit allow. Governance telemetry, integration reachability, identity and action authorization remain separate state machines. Local hook/skill policies can supplement but never grant permission.

No tests were executed; all findings are static source/configuration/test observations. No bypass, exception, MCP fault or persistence failure was reproduced. The wider supporting-code audit remains incomplete.


## Supporting-code audit — Batch 16: session lifecycle, background learning and retention

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-16.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-16.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and decisions:

- The script named `session-end.js` is registered on Stop and incrementally stores bounded transcript-derived session summaries. A conditional `claude -p` path can send up to 25 recent turns / 7,000 characters through the user's Claude CLI authentication when the context budget is low or the configured message interval is reached. Mechanical local summaries remain the fallback. This is a data-processing boundary and should be disclosed, scoped and redacted.
- The asynchronous desktop notification path displays the first 100 characters of the last assistant response on supported macOS/WSL notification surfaces. The inspected run path has no separate per-hook consent check; native notifications may appear on shared/locked displays. Add explicit preview/notification consent.
- When enabled, the background observer uses a model to create project instincts after repeated patterns; SessionStart can later inject up to six high-confidence instinct actions into context. There is no human review gate in that write-to-injection path. Treat observations and model-proposed instincts as untrusted until reviewed; confidence is not correctness.
- Observer shutdown checks PID liveness then sends SIGTERM, but does not bind the PID to a start time or verified process identity. PID reuse could signal an unrelated same-user process. The inspected lifecycle tests avoid signaling a live process and stub the shutdown path; no PID-reuse test was found in those files. Static risk only; no signal was sent.
- Cost snapshot pruning is bounded (default 30 days / 512 snapshots), but the inspected writer appends to `costs.jsonl` and the pruning routine removes only snapshot files. The raw append log has no retention policy established by the inspected path.
- Host event coverage differs: Codex/Qoder manifests register SessionStart only; Antigravity has a distinct PreToolUse bridge in the checked-in manifest and a separate generator with additional event handlers; Cursor has a broader but different custom event adapter; Claude exposes the widest event set. Record capabilities per host/event and verify installed outputs rather than assuming parity.

Positive controls include bounded summaries, historical-only prior-session injection, configurable session retention, a consent-gated v1 Stop nudge with session lease and one-time private marker, atomic/private cost snapshots, and Antigravity's fail-closed pre-tool bridge. These controls do not establish uniform cross-host behavior or retention of every underlying log.

All findings are static source/configuration/test observations. Tests were read but not executed; no disclosure incident, PID-reuse signal, observer extraction or retention failure was reproduced. The overall supporting-code audit remains incomplete.


## Supporting-code audit — Batch 17: license boundaries and attribution provenance

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-17.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-17.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and reconciliations:

- OSINT attribution history was traced through the initial import, attribution-file shortening and later deletion. The dedicated `ATTRIBUTION.md` was removed in commit `ca149d4`, but the current `SKILL.md` footer carries the pinned THE HUNTER source revision, shoyann credit, jivoi/Awesome OSINT credit, CC BY-SA 4.0 statement, `LICENSE.txt` link and no-endorsement statement. Do not report this as confirmed lost attribution.
- The OSINT skill is declared CC-BY-SA-4.0 and retains a local license text; the npm root package metadata says MIT and its publish allowlist includes `skills/osint-investigation/`. The README also broadly says ECC is MIT-licensed. This is a mixed-license consumer-disclosure concern for maintainer/legal review, not proof that the skill was relicensed or that the adaptation is invalid.
- `context-and-decisions` explicitly attributes its adaptation to Matt Pocock's domain-modeling skill at pinned commit `c55ee46073ed923f86ce59a5eb3b6d895095d1b7`, retains the MIT notice, and mirrors identical source/license notices across canonical, Codex and Pi surfaces.
- The pinned tree contains root ECC MIT, Pi-core MIT, Taste application MIT, Matt Pocock MIT (three copies), and OSINT CC BY-SA license files. A filename inventory is not a full code/assets/dependency license scan.
- `CONTRIBUTING.md` links to the written skill adaptation policy. The inspected guidance does not establish whether a universal CLA/DCO or equivalent contributor-rights attestation exists; no contributor infringement is alleged.
- Dependency and release-artifact license provenance remains open across npm, Python, Rust, vendored/generated files, media and fonts.

Positive controls: exact upstream revision pins; file-level license metadata and local text; attribution preserved in the primary skill after the separate notice was removed; mirrored MIT notices; adaptation/dependency policy; official-distribution warning in the security policy.

All findings are static repository/history/manifest observations. No package build, `npm pack`, SBOM, dependency license scanner, or legal review was performed. The full supporting-code audit remains incomplete.

## Supporting-code audit — Batch 18: dependency locks, third-party licenses and release provenance

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-18.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-18.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and evidence:

- Root `package-lock.json` has 304 dependency paths. Three lock rows have no license field, but all are development-only and were reconciled against their exact upstream releases: `entities@4.5.0` BSD-2-Clause; `mdurl@2.0.0` MIT with a Joyent/Node.js URL-parser notice; `punycode.js@2.3.1` MIT. These are metadata omissions, not evidence that the packages are unlicensed. The npm lock otherwise records MIT, Apache-2.0, ISC, BSD, BlueOak, PSF, Python-2.0, Unlicense and one compound license expression.
- `.opencode/package-lock.json` has a separate 12-dependency lock and every dependency path has a license field. Root Yarn lock has 296 resolution descriptors and checksums for all external dependency descriptors, but does not carry license fields.
- `ecc2/Cargo.lock` pins 331 crate entries and registry checksums, but has no license fields. Default Rust features bundle OpenSSL source 3.6.2 through `git2/vendored-openssl`; `rusqlite` enables bundled SQLite. OpenSSL 3.x uses Apache-2.0. The final Rust artifact's embedded notices and complete crate license inventory remain unverified.
- Python dependency manifests have no committed resolved lockfile. Root/provider, skill-comply and TasteForge dependencies use ranges or unpinned requirements; the taste workflows install those requirements and build a wheel. Functional CI is not a dependency-license report.
- npm release automation has strong integrity/provenance gates: exact candidate tarball SHA-256, packed-install lifecycle, npm publish provenance and post-publish registry integrity verification; a separate SLSA provenance workflow is present. CI also runs npm signature/high-severity production audit and supply-chain IOC/advisory checks. No actual SBOM/CycloneDX/SPDX dependency-license pipeline was found in the inspected workflows.
- PI Core is a separate MIT-labeled generated subset of 138 skills and does not include `osint-investigation`; this mitigates that one mixed-license concern for this subset, but not for the root npm package.

Positive controls: committed version/checksum locks, exact upstream license provenance for the three absent npm metadata fields, action/registry integrity controls, exact packed npm artifact verification and SLSA provenance. No installs, builds, `npm pack`, `cargo build`, Python wheel builds, SBOM generation or legal review were executed.

Open work: resolve and assess all Cargo crate licenses and bundled-source notices; lock and scan release Python environments; inspect exact release package contents and emit file-aware license/SBOM notices. Supporting-code audit remains incomplete.

## Supporting-code audit — Batch 19: GitHub Actions pins, installer bootstraps and container test inputs

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-19.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-19.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and evidence:

- Manual enumeration of every `uses:` reference across the 15 checked-in workflow files found **80 references; all 80 use full 40-character commit SHAs**. No tag-only or branch-only action/reusable-workflow ref was found. This is positive current-state evidence, but the inspected workflow security validator does not have an explicit action-SHA pin rule, so this can regress without failing that validator.
- Toolchain and runner inputs are less reproducible than the pinned action code: hosted `*-latest` runners, Node/Python/Ruby major/minor selectors, pnpm major selectors, `yarn@stable`, default Bun setup, and apt package repository resolution can move independently.
- The plugin-setup Docker harness is opt-in test infrastructure. It pins Node/Ubuntu base image digests, Claude Code version and direct npm versions, and uses hardened default container settings; apt package versions and the global npm transitive graph remain time-dependent.
- The context-profile Podman harness is also opt-in. Its default `node:22-bookworm-slim` image is mutable, and Codex `0.154.0` is installed during image build without a committed lock/integrity record for the complete dependency tree. The runner builds from a local `npm pack` archive, prints its SHA-256, and runs the final container without network/credentials.
- Source-clone `install.sh` and `install.ps1` bootstrap with `npm install --ignore-scripts` when `node_modules` is missing. Script suppression is a useful control; `npm install` is not a frozen `npm ci` operation.
- Existing workflow security validation already checks privileged PR checkout boundaries, credential persistence, OIDC/cache scope, lifecycle-script suppression and npm signature auditing. The NPMscan integration is pinned but intentionally warn-only; it supplements rather than blocks release.

Positive controls: full-SHA action refs, a workflow security validator/test suite, Windows ripgrep SHA-256 verification, plugin-setup image digests and direct package versions, default network-disabled/non-root/read-only test containers, and script-suppressed source-clone installs.

This is static workflow/installer/container review only. No workflow, external action, network fetch, package install, Docker/Podman build or container run was performed. The supporting-code audit remains incomplete.

## Supporting-code audit — Batch 20: auto-update trust root, Git provenance and partial recovery

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-20.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-20.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

This deepens the auto-update provenance concern first recorded in Batch 4; it is not a newly reproduced exploit.

Key findings and evidence:

- The source-root guard checks for expected files and a local package name (`ecc-universal` or the legacy name). It does not authenticate a canonical Git remote, release/tag, signed commit, signer or publisher. A package name is mutable local metadata, not source identity.
- Install-state can contain `repoUrl` and `repoCommit`; the updater does not compare those fields against the remote/current HEAD before fetching and executing the resulting checkout.
- Update invokes `git fetch --all --prune` then `git pull --ff-only`. It does not explicitly select a canonical remote/branch or reject unexpected remotes; the pull follows local tracking configuration. The single-remote local fixture does not cover multiple remotes or tracking overrides.
- The inspected updater does not require a clean worktree or verify an allowed signer/expected commit before executing the newly fetched `scripts/install-apply.js`.
- Multiple valid targets are reinstalled sequentially. A later failure can leave earlier targets updated; no transaction/rollback across the target set is present in this updater path.
- Positive controls: command marked `disable-model-invocation: true`; dry-run skips fetch/pull and is tested to leave the local repository unchanged; install request and hook-consent are reconstructed from install-state; subprocesses use argv arrays and propagate spawn/exit/signal failures; signal tests verify failed fetch/pull stops later stages.

Recommended first-party controls: canonical remote/branch allowlist, signed release/commit and trusted signer verification, use of recorded repo provenance, clean-tree/user-change protection, explicit old/new source approval, restricted updater environment, and durable per-target staged/committed outcomes with reconciliation.

Tests were read but not executed. No fetch, pull, remote contact, signature verification or target installation was performed. The high-level finding remains static and the overall supporting-code audit remains incomplete.

## Supporting-code audit — Batch 21: external CCG runtime, binary provenance and backend permissions

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-21.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-21.md). ECC source is pinned to `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`; the separately sourced runtime was inspected at `fengshao1227/ccg-workflow@v3.7.4`.

Key findings:

- ECC's multi-workflow, multi-plan, multi-backend and multi-frontend commands rely on an external `npx ccg-workflow` runtime without specifying a version. The npm package metadata identifies its upstream repo and MIT license; registry metadata reports a verified SLSA attestation for npm version 3.7.4. That is positive evidence for the npm package, not a version pin in ECC and not an attestation for its separately downloaded binary.
- CCG's v3.7.4 installer downloads codeagent-wrapper from a Cloudflare mirror first, then a GitHub Release under the mutable `preset` tag. It chmods the downloaded binary but does not verify a digest/signature. The post-download check runs `--version` and verifies only successful exit, not equality with the expected version. Its build workflow deletes/recreates the mutable preset release and synchronizes binaries to Cloudflare R2. The npm SLSA attestation does not automatically cover that second artifact.
- CCG's tagged Codex backend adds `--dangerously-bypass-approvals-and-sandbox` unless `CODEX_REQUIRE_APPROVAL=true`. ECC's command examples do not set that variable or pass a read-only sandbox flag while claiming external models have zero filesystem write access. The runtime source contradicts that uniform claim for the default Codex path.
- CCG's Claude backend unconditionally appends `--dangerously-skip-permissions` in the inspected version. Gemini, Antigravity and other backends use different permission builders; ECC command prompts do not establish a single shared enforced read-only boundary. No backend was executed.
- Positive controls: npm v3.7.4 has registry-reported verified SLSA provenance; its publish workflow uses OIDC/Trusted Publishing and frozen pnpm install, tests/build; CCG records an expected wrapper version and has separate backend argument builders. These controls do not close the separate binary or permission issues.

The report distinguishes ECC documentation claims from behavior in the exact external tagged source. No npx install, binary download, signature verification, wrapper launch, model call or repository mutation was performed. The supporting-code audit remains incomplete.

## Supporting-code audit — Batch 22: cross-provider review consent, sensitive payload redaction and push approval

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-22.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-22.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings:

- Astra's underlying CLI correctly refuses Codex calls without `--consent-to-openai` or explicit `ECC_ASTRA_CONSENT=1`. But `commands/astra-review.md` treats command invocation as consent and itself adds `--consent-to-openai`; its frontmatter does not mark the command user-invocation-only. The command does not separately confirm the selected provider, file list or exact payload before sending.
- Astra sends staged/unstaged/untracked diffs or full explicit file contents into the review prompt without a pre-egress secret scan/redaction step. The path collector has strong repository containment and symlink protections, and the payload has a 200 KB cap; these controls do not detect or redact secrets. The prompt's "no secrets" rubric is post-egress review, not prevention.
- Santa Loop chooses an external reviewer according to available local CLIs and sends the full review context; it does not obtain explicit per-provider/payload approval before sending. Its frontmatter also lacks a user-invocation-only restriction.
- Santa Loop's Codex invocation includes `--sandbox read-only`; Gemini and Antigravity paths do not show equivalent verified permission enforcement. The command's own notes acknowledge that Gemini/Antigravity permissions depend on installed runtime and that CCG wrapper presence does not prove read-only behavior.
- Santa Loop's successful dual-review path automatically runs `git push -u origin HEAD` after both reviewers pass; no separate final user confirmation is documented between the NICE verdict and remote write. A quality verdict does not automatically authorize publication.

Positive controls: Astra's low-level consent guard, Codex read-only sandbox, web/MCP disabling, environment allowlist, workspace-write/no-network fix mode, atomic private report writes, and path/symlink containment; Santa Loop's two-reviewer quality gate, secure temporary prompt handling and escalation path that explicitly does not push.

Tests were read but not executed. No sensitive content was collected or transmitted; no external reviewer was invoked; no fix, commit or push was performed. The overall supporting-code audit remains incomplete.

## Supporting-code audit — Batch 23: Itô RFQ authority, canonical CLI provenance and keyed API origin validation

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-23.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-23.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings and evidence:

- The keyed Itô baskets client attaches `Authorization: Bearer ITO_API_KEY` but accepts `ITO_MARKET_API_URL` as an environment override. Its URL check requires HTTPS but does not restrict the host to the documented Itô origin. A foreign HTTPS destination can therefore pass the current scheme check and receive the key. Existing tests reject foreign HTTP, but do not test/reject foreign HTTPS. No request or credential transmission was performed.
- The compute skill requires explicit buyer authority and complete hard constraints before `ecc ito find`; however, the local bridge only validates the allowed command and forwards the supplied arguments. It has no machine-verifiable buyer approval receipt bound to the exact RFQ. The canonical server may implement further controls, but its source was not accessible in this review; do not assume it lacks them.
- The canonical executable check requires an absolute path, a readable file and matching trailing path segments `ito-cloud-runtime/cli/ito-compute-cli/dist/bin/ito.js`; it does not verify Git remote, source commit, tag signature, package provenance or artifact digest. The documented install uses `git clone` without pinning a commit. Public GitHub API reads of the named canonical repository/package returned 404, so external source and server-side checks remain unverified.
- Positive controls: PATH collision rejection, exact absolute entry shape, process environment allowlists, device login separated from API-key forwarding, anonymous basket reads never send credentials, keyed routes are GET-only, response/timeouts/rate limits are handled, unsupported compute verbs fail before spawn, and node qualification has a double opt-in plus explicit target/config and separate credential scope.
- Read-only basket data, RFQ submission, device authentication and live node qualification are distinct capabilities and must retain separate scopes/approval states.

Tests were read but not executed. No login, API request, RFQ, external model, node qualification, booking or credential transmission was performed. The report distinguishes local bridge enforcement from unverified canonical backend controls. Supporting-code audit remains incomplete.

## Supporting-code audit — Batch 24: Jira, mail, Workspace, social publishing and Discord announcement boundaries

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-24.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-24.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings:

- Jira's MCP package is pinned to `mcp-atlassian==0.21.0` and the skill has strong untrusted-ticket guidance, but comment/create/transition operations are externally mutating. The slash-command comment path posts without an explicit preview-and-approve step. The direct REST example supplies Basic auth using JIRA_EMAIL/JIRA_API_TOKEN without validating that configurable JIRA_URL is HTTPS and belongs to the approved tenant origin.
- Email Ops has a strong draft-confirm-send-verify contract: draft first unless live send was clearly asked for, confirm each send, do not follow agent-directed email text, and verify the Sent copy before claiming success. The repository's skill does not implement the provider transport.
- Google Workspace Ops is a host-tool workflow; the inspected MCP manifest has no dedicated Google Drive/Docs/Sheets/Slides server. Actual OAuth scopes and sharing/delete/write permissions are host-dependent and not established by this repository.
- Social Publisher pins its setup instruction to SocialClaw CLI 0.1.12 and requires validated schedule preview plus explicit approval of every post before apply, repeating approval if the schedule changes. It warns that --api-key is process-visible/history-prone and says the user should run login themselves. Exact npm tarball provenance/hash and the upstream source revision for 0.1.12 were not verified; the corresponding v0.1.12 GitHub tag ref returned no commit.
- Discord release announcements are automatically sent after a successful Release workflow. This is an intentional release-triggered publication path: the workflow checks out the trusted default branch, grants narrow GitHub permissions, validates the Discord webhook host, suppresses mentions, and uses pending/complete idempotency receipts. No dedicated Discord announcement test file was found in the inspected tree.
- Messages Ops keeps retrieval separate from outbound reply and has no send implementation in the reviewed skill.

Positive controls: pinned Jira MCP version, ticket-content untrusted-data policy, email send approval and Sent verification, social post list preview/reapproval, Discord webhook origin validation, mention suppression, bounded rate-limit retry and receipt state machine, and narrow post-release workflow permissions.

All review is static. No provider request, Jira mutation, mail send, Google Workspace write, social publication, asset upload, Discord announcement, release workflow or test execution occurred. Supporting-code audit remains incomplete.

## Supporting-code audit — Batch 25: MCP server lifecycle, deprecated GitHub package and provider tool scope

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-25.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-25.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings:

- ECC's GitHub MCP examples use `@modelcontextprotocol/server-github` without a version. GitHub's current official install guide explicitly says this npm package was deprecated in April 2025. The current GitHub-owned server is separate and supports strict `--read-only`, toolsets and individual-tool allowlists. Its default toolsets include issues, pull requests, repositories and user context; replacing the package without setting least-privilege controls would not itself be read-only.
- GitHub's entry in `mcp-servers.json` is a copy-only catalog template, while the Codex user-config example separately registers the unpinned GitHub package. Batch 10 previously established the Codex config sync/copy path. The report preserves the distinction between a reference entry and an actual user-installed server.
- ECC's local Supabase catalog entry uses `@supabase/mcp-server-supabase@latest --project-ref=...` but omits `--read-only` and `--features`. Current official Supabase source shows the CLI supports those flags, read-only defaults false, and default feature groups include project-level database, development, functions, branching and notebooks. Project scoping removes account-level tools but does not make project operations read-only. The Codex example has a commented safer Supabase sample using an older package alias; it is not an active registration.
- ECC's Firecrawl catalog entry uses unversioned `npx firecrawl-mcp` with an API key. The current package exposes search/scrape/parse/crawl/map/agent and browser interaction (click/type/fill); the service receives search targets and requested page content. Its fixed-scope hosted search-only endpoint is a different, narrower option. Current npm package is 3.42.0; ECC does not pin it.
- Additional catalog entries remain unpinned or externally hosted (Context7, Magic UI, token optimizer, Confluence, Exa, Vercel, Cloudflare, ClickHouse, Parallel, ArcMira, Memxus, Browser Use, etc.). They are not all active by catalog membership; activation must be checked in the relevant host's installed configuration. Batch 25 inventories them without claiming every provider/tool was fully audited.

Positive controls: catalog entries are explicitly copy-only; root Chrome DevTools is package-pinned; Codex template says install/run is a separate choice; GitHub, Supabase and Firecrawl each provide narrower capability options; previous Batches 10–12 cover activation and memory isolation.

No MCP package was installed, no external API invoked, no credential supplied and no GitHub/Supabase/Firecrawl/Confluence data mutated. The supporting-code audit remains incomplete.

## Supporting-code audit — Batch 26: hosted MCP account scope, remote writes and durable data retention

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-26.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-26.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`.

Key findings:

- **Vercel:** the root hosted MCP connection uses OAuth and the user grants selected team access. The current tool catalogue includes create/cancel/deploy operations, project/domain changes, firewall updates, and create/edit/decrypt environment-variable operations. This is a privileged build/production integration, not a read-only monitor. Bind team and project scope, and require human confirmation for deployments, secrets and security changes.
- **Cloudflare:** the three ECC-specific Workers Builds/Bindings/Observability URLs are not listed in the current official product-specific MCP catalogue; their live status and exact tool set remain unverified. Cloudflare's current API MCP at `https://mcp.cloudflare.com/mcp` provides a Code Mode `execute` tool over 2,500+ API endpoints after OAuth scope grant. Its power is broad; use a narrow OAuth grant and explicit resource-bound approval for writes.
- **ClickHouse:** the hosted Cloud MCP is disabled until enabled by an account owner, uses OAuth/user permissions, and is read-only by design. This is a useful positive control, but SELECT results may still contain sensitive data that leaves the local environment.
- **Parallel:** hosted search/fetch/decision/research transmits queries and requested URLs to the service; authenticated research is billed. Its current endpoint supports tool selection, so search/fetch-only access can be narrower than the entire surface.
- **ArcMira:** the server provides separate read and write execution tools; the write set includes monitor/tracker POST/PATCH operations. Premium transcript actions use plan credits. ECC's bearer-key entry does not express a per-tool allowlist.
- **Memxus:** this is a durable third-party memory service. Its published privacy policy describes retaining saved memories until deletion and sending content for OpenAI embeddings. It needs organizational data approval, retention/deletion and subprocessor review before use as Company OS memory.

Positive controls: provider-specific OAuth, ClickHouse read-only server design, Parallel tool filtering, ArcMira read/write separation and idempotency for writes. Catalog entries are not themselves proof of activation; the existing host-configuration status is captured in prior Batches 10 and 25.

No OAuth, API request, query, project/deployment/firewall mutation, monitor creation, paid action or memory write was performed. The supporting-code audit remains incomplete.

## Supporting-code audit — Batch 27: SocialClaw v0.1.12 provenance, credential handling and publishing authority

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-27.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-27.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53` and SocialClaw source commit `ff571089c48801450f1f7c5e8b1c045cc4889154`.

Key findings:

- The exact source revision declaring SocialClaw v0.1.12 is identified. GitHub marks the source commit unsigned; no v0.1.12 tag/release exists. Socket displays `ndesv21` as the npm publisher, but the exact registry tarball integrity, registry signature and provenance attestation were not independently verified.
- The v0.1.12 package declares MIT, Node >=20, no runtime dependencies and a root-only lockfile. Its only test script is syntax checking. This is a compact dependency surface but thin behavioral evidence.
- The CLI accepts `SC_BASE_URL` and `--base-url`, stores the selected base URL with the key, and sends the workspace bearer key to that origin. ECC's skill says outbound requests go only to `getsocialclaw.com`; that statement is not enforced against the source's explicit URL override.
- The CLI writes `~/.socialclaw/config.json` without explicitly setting restrictive file/directory permissions. Effective access depends on OS, umask and home-directory ACLs. The local config's security is separate from the current service policy's statement that server-side workspace keys are encrypted at rest.
- ECC warns about `--api-key` argv/history exposure, but Telegram `--bot-token` and Discord `--webhook-url` also enter through argv. Prefer secure prompts/stdin/credential stores.
- The ECC schedule preview/approval/reapproval workflow is a useful human control, but the third-party CLI itself can invoke apply, publish-draft, retry, cancel, delete, disconnect, asset and account-action operations without enforcing that approval sequence.
- v0.1.12 is a CLI bundle, not the later MCP server. Current official SocialClaw MCP documentation requires v0.1.14 or later for local stdio setup and exposes a broader hosted tool surface.
- The current official Privacy Policy and Terms describe account identifiers/tokens, media, schedules, provider and AI processing, operational storage and retention, and assign responsibility for workspace activity by agents/automation to the customer. These are current policies reviewed on 2026-12-08, not historical v0.1.12 terms.

Positive controls: exact install version pin, no runtime npm dependencies, explicit MIT license, source revision discoverable, validate/preview/reapprove policy in ECC skill, untrusted fetched content, and current service-side validate/idempotency/delivery inspection features.

No npm install/download, tarball integrity/signature/provenance verification, CLI run, API request, OAuth, account action, upload, publish, retry, delete or external mutation occurred. Current external policy pages are not retroactively attributed to the May 2026 package source. The supporting-code audit remains incomplete.

## Supporting-code audit — Batch 28: Jira MCP authority, tool exposure and package provenance

Static review is recorded in [ECC-SUPPORTING-CODE-AUDIT-BATCH-28.md](./ECC-SUPPORTING-CODE-AUDIT-BATCH-28.md), against pinned ECC commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53` and upstream `mcp-atlassian@0.21.0` tag commit `c450a161ec630dd57f44a2b15d977debae19eba5`.

Key findings:

- The ECC Jira MCP template pins `mcp-atlassian==0.21.0`, but only declares `JIRA_URL`, `JIRA_EMAIL` and `JIRA_API_TOKEN`; it omits `READ_ONLY_MODE`, `TOOLSETS`, `ENABLED_TOOLS` and `JIRA_PROJECTS_FILTER`.
- In exact v0.21.0 source, `READ_ONLY_MODE` defaults false; `ENABLED_TOOLS` unset means all tool names; and `TOOLSETS` unset/empty means all 21 toolsets, confirmed by upstream unit tests. Thus, absent external environment overrides, the checked-in template's default Jira surface is write-enabled and includes all available tools.
- Static extraction of the pinned Jira server source found **49 Jira tool registrations: 29 read and 20 write**. All 20 write functions have `@check_write_access`, a useful server-side global guard; the guard only blocks writes when read-only mode is actually enabled. The broader tool surface includes issue deletion, watcher changes, worklogs, links, sprints, versions and form answers, beyond the nine core tools listed in the ECC skill.
- The toolset named “default” is not the unset behavior in v0.21.0: only six of 21 toolsets are in `DEFAULT_TOOLSETS`, but unset/empty `TOOLSETS` enables all 21. Do not rely on inferred defaults.
- The template does not configure a Jira project filter, so it does not add project-level scope beyond the Jira principal's own permissions.
- The `v0.21.0` Git tag points to a commit whose GitHub signature is valid. PyPI release page records 2026-03-02, publishes sdist and wheel SHA-256 hashes, but marks both files without provenance and Trusted Publishing = no. The upstream repo's `uv.lock` is not used by ECC's `uvx mcp-atlassian==0.21.0` invocation, so consumer transitive dependency resolution is not pinned by that lock.
- The pinned version is older than the current upstream v0.24.8 release. Later security hardening exists for certain HTTP transport, URL-header and project-filter cases; those conditional advisories are not asserted as definitely exploitable in ECC's local stdio configuration.
- ECC's `/jira comment` command still lacks explicit preview-and-approval of the exact comment before POST; transition options should not be treated as approval until the user confirms a specific transition.

Positive controls: exact version pin; valid source commit signature; PyPI package checksums; `READ_ONLY_MODE` and allowlist controls exist; all 20 write tools have guards; SSL defaults true; credentials are environment-based; ticket content and URLs are explicitly untrusted.

Static review only. No package install, MCP server start, runtime environment inspection, Jira tenant connection, API request, issue read, comment, transition or other Jira mutation occurred. Supporting-code audit remains incomplete.
