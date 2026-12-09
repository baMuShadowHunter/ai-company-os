# ECC Skill Deep Review — Batch 6

**Reviewed snapshot:** affaan-m/ECC main at 4adeee6732a12d1540f49a4d50a38ce8c97f9a53  
**Review date:** 2026-12-06  
**Scope:** Seven relevant skill definitions. The manufacturing-specific quality-nonconformance skill was inspected at a high level and excluded from the Company OS deep-review count because its domain is not applicable to this software product.

## Skills and dispositions

### 1. agentic-os — Adapt architecture concepts; reject Claude-specific runtime
- Describes a small declarative kernel, specialist role definitions, command surface, scripts/automation and persistent state, with session-start load and session-end checkpoint.
- Strong ideas: narrow specialist scopes, explicit memory read/write boundaries, append-only logs, cost tracking, secret hygiene, and external scheduling for work that must survive process/session exit.
- Reject direct architecture assumptions: it is Claude Code-specific, uses CLAUDE.md and slash commands, and recommends file-only state even though our product has multi-tenant concurrent actors and PostgreSQL foundations.
- Company OS adaptation: implement an application-owned orchestration kernel, versioned role/capability registry, durable tenant-scoped state, and persistent workers. Chat session memory is not the execution database; a markdown prompt cannot grant tool permission.

### 2. dev-team — Adapt analysis-only role lenses
- Fixed PM, Architect, Developer and QA perspectives run in parallel as analysis-only, with bounded project context and a synthesis that preserves disagreement.
- Context is treated as untrusted declarative data; secrets and imperative instructions are excluded before passing it to specialist reviewers.
- Adapt as a structured review protocol for consequential design/implementation plans. Every role response should remain analysis-only unless a separate authorized execution task is assigned.
- Do not claim parallel subagents were actually spawned unless the runtime provides and confirms them. The skill itself is a prompt/workflow definition, not an agent runtime.

### 3. automation-audit-ops — Adopt audit-first inventory method
- Starts read-only and inventories hooks, workflows, MCP/config, connectors and wrappers before recommending changes.
- Separates configured, authenticated, recently verified, stale/broken and missing; requires concrete proof paths and recommends keep/merge/cut/fix-next.
- Strong fit for future Company OS integration audits. We should apply this classification rather than infer an integration is live from a config entry or skill mention.
- Its named ECC skill stack is not itself evidence that those tools are installed or connected.

### 4. production-audit — Adapt evidence-based release readiness
- Uses local/user-authorized evidence, checks runtime/auth/data/jobs/AI/deployment boundaries, CI, migrations, environment docs and rollback path.
- Explicitly distinguishes CI green from production readiness and avoids sending repo data to third-party scanners without explicit approval.
- Adapt its risk lenses and evidence-checked/evidence-missing report. For our Company OS, tenant isolation, human approval, job idempotency/recovery, prompt/tool injection, secret redaction and production migration safety are critical.
- Reject generic numerical readiness score as a release gate unless we define calibrated, evidence-backed criteria. This skill's score bands are prioritization aids, not measured probability or certification.

### 5. module-governance — Adapt canonical ownership and minimal docs
- Requires discovering real responsibilities, state ownership and consumers before creating module instructions; directory names do not prove bounded contexts.
- Reuses project-level rules, existing glossary/contracts/ADRs and navigation rather than creating duplicate AGENTS/CONTEXT files.
- Distinguishes confirmed design from code-verified implementation and requires checking semantic ownership plus source-relative links.
- Adapt for future bounded contexts in the Company OS. Do not generate module documentation for ordinary bug fixes or styling changes.
- Its Claude/AGENTS loading and docs-governance script invocation are host-specific; verify actual runtime support before relying on automatic loading.

### 6. recursive-decision-ledger — Adapt bounded evidence ledger; reject confidence theater
- Records rollout ID/time, prior winner/watchlist, fresh inputs, search space, model families, trial counts, candidates, marks, coherence and promotion gate.
- Explicitly states repeated confidence is not approval for deployment, migrations or destructive actions; defaults to dry-run/read-only/staged until explicit approval.
- Adapt as an append-only evaluation/decision evidence format where repeated model or strategy trials are useful. Record sample size, evaluation dataset/version, metrics, uncertainty and promotion authority.
- Do not use recursive agreement or repeated model outputs as proof of correctness, independent QA or authorization.

### 7. council — Adapt structured dissent for real tradeoffs
- Separates decision-making under ambiguity from code review, factual questions and implementation work.
- Uses a bounded question/context, independent skeptic/pragmatist/critic voices, explicit initial position and a synthesis preserving strongest dissent.
- Adapt for high-impact architecture/product tradeoffs, not routine coding. Keep external reviewers' context minimal and label repo/user-provided context as untrusted data.
- Do not fabricate independent voices or claim subagents were launched if no actual parallel-agent runtime exists. A council verdict is advisory; CEO approval and technical gates remain separate.

## Excluded domain-specific candidate
- quality-nonconformance is a regulated-manufacturing quality management playbook (NCR/CAPA/SPC/supplier quality and FDA/IATF/AS9100 context). It is not a suitable source for our software-agent runtime or current product workflows, so it is excluded from the relevant skill-body count. Revisit only if the product later serves regulated manufacturing workflows and qualified domain review is available.

## Cross-cutting conclusions
1. The Company OS needs an application-owned kernel and durable tenant-scoped orchestration state, not a Claude Code directory convention.
2. Parallel specialist analysis must have explicit roles, bounded context and honest runtime evidence; analysis-only review does not execute work.
3. Automation and release readiness must distinguish configured/authenticated/verified/live, and CI success from production readiness.
4. Documentation governance should discover real module boundaries and reuse canonical contracts and decisions rather than multiply local instruction files.
5. Repeated model agreement and self-evaluation cannot replace independent evidence, authorization or human approval.

## Provenance and execution boundary
- Seven skill bodies fetched from the pinned ECC commit and reviewed individually.
- quality-nonconformance was excluded from the relevant deep-review count due to domain mismatch.
- No upstream code/dependency imported; no runtime hook, scheduled automation or subagent orchestration was executed.
- No product code, database, production configuration, PR merge or deployment changed.

## Progress
- Previous relevant individually reviewed skill bodies: 41/328.
- This batch: 7.
- Cumulative relevant individually reviewed skill bodies: **48/328**.
- Remaining skill bodies: **280**.
- This is not a whole-repository audit percentage.