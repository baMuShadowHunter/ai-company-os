# ECC Repository Reference Audit

**Source:** [affaan-m/ECC](https://github.com/affaan-m/ECC)  
**Branch audited:** `main`  
**Audit date:** 2026-12-06  
**Audit type:** Repository-tree inventory plus targeted source, workflow, security, memory, and test review  
**Decision:** Reuse selected engineering patterns conceptually; do not import ECC wholesale.

## 1. Scope and evidence

GitHub's recursive tree API returned **4,951 blob entries** with `truncated=false`. The tree contains (among other top-level groups) 660 files under `skills/`, 646 under `tests/`, 416 under `scripts/`, 1550 under `docs/`, 72 under `agents/`, 122 under `rules/`, 99 under `commands/`, 24 under `src/`, and 10 under `hooks/`. Counts are path-prefix counts from the tree, not unique conceptual modules.

Reviewed source material included:
- Root `README.md`, `AGENTS.md`, and `package.json`.
- `.agents/skills/unified-memory/SKILL.md`, `context-and-decisions/SKILL.md`, `verification-loop/SKILL.md`, `docs-governance/SKILL.md`, `strategic-compact/SKILL.md`, and `security-review/SKILL.md`.
- `scripts/hooks/session-start.js`, `session-end.js`, and `evaluate-session.js`.
- `scripts/lib/memory-vault.js`, `memory-vault-format.js`, `orchestration-session.js`, `tmux-worktree-orchestrator.js`, `loop-status.js`, `memory.js`, `memory-mcp.mjs`, `work-items.js`, `release-approval-gate.js`.
- Relevant test families for memory vault/read completeness, session lifecycle, orchestration, loop status, release approval, and hook/security boundaries.
- Cursor hook adapter and ECC guardrails/team config.

**Important limitation:** this was not a manual line-by-line review of all 4,951 files, nor a local installation/runtime execution of ECC. The inventory is complete for the returned Git tree, but detailed code review was targeted to the areas relevant to AI Company OS. No claim is made that every skill, adapter, test, document, or dependency has been individually audited.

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
