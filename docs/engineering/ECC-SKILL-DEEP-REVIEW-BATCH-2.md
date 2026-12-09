# ECC Skill Deep Review — Batch 2

**Upstream:** https://github.com/affaan-m/ECC  
**Snapshot:** `main`, tree commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review date:** 2026-12-06  
**Scope:** Eight skill definitions in detail, selected supporting implementation/reference files and tests.  
**Status:** Targeted source review, not a full audit of all 328 skills or all upstream code.

## 1. Eight skill definitions reviewed

| Skill | Source-backed behavior | AI Company OS decision |
|---|---|---|
| `agent-harness-construction` | Tool/action-space design, schema-first narrow tools, deterministic observations, recovery contracts, context budgeting, hybrid planning + typed execution; references verified work-item outcomes. | Adopt principles. Shape our agent/tool contracts and execution evidence. |
| `agent-security-hardening` | Treat model/retrieved/tool/memory/agent messages as untrusted; read-only integrations by default; validate at side-effect boundary; fail closed; test tenant/workspace containment, secrets, output bounds and interrupted operations. | Strongly adopt and map into our threat model and worker tool gateway. |
| `agentic-engineering` | Eval-first decomposition, task-sized work units, model/cost routing, error classification and reconciliation before retries when write outcomes are uncertain. | Adopt principles; make durable idempotent jobs and verification mandatory. |
| `continuous-learning-v2` | Hook-observed session/tool activity, project-scoped observations, observer analysis, atomic instincts with confidence/evidence, evolution into reusable skills/commands/agents, explicit promotion and pruning. | Adapt only after privacy, tenant isolation, retention, consent, provenance and human review are designed. |
| `operator-approval-loop` | Exact draft/hash/epoch approval, baseline checks, one-time dispatch claims, stale-epoch rejection, atomic completion and unknown-outcome reconciliation; approval and transport are distinct. | Adapt the exact-content and one-time-claim pattern to external communications and sensitive actions; not wholesale import of its counterparty workflow. |
| `parallel-execution-optimizer` | Dependency graph and lane matrix; parallelize independent reads/checks; isolate writes; preserve authorization per record; reconcile uncertain effects; verify each item. | Adopt as orchestration policy; never equate parallel calls with backend concurrency or correctness. |
| `enterprise-agent-ops` | Runtime lifecycle, observability, least privilege, kill switches, rollout/rollback, bounded retries/timeouts and incident freeze. | Adopt as future operations requirements; no always-on worker fleet exists yet. |
| `agent-eval` | Pin commits, use representative tasks, deterministic judges, repeat trials and compare pass rate, cost, duration and consistency. | Adapt for model/skill/agent evaluation; no third-party CLI installation. |

Additional inspected entry points: `agent-architecture-audit`, `agent-self-evaluation`, `deep-research`, `backend-patterns`, `frontend-patterns`, and `mcp-dependency-review`. Their full supporting assets were not all reviewed in this batch; they are candidates for later batches, not counted as deep-reviewed here.

## 2. Supporting implementation and test inspection

### Verified work-item outcome implementation

Inspected:
- `docs/architecture/verified-work-item-outcomes.md`
- `scripts/work-items.js`
- `scripts/lib/work-item-verification.js`
- `tests/lib/work-item-verification.test.js`

Observed design:
- Work queue, session host, agent harness, tools and validator are separate responsibilities connected by a work-item ID.
- Verification is opt-in and tied to a named validator and artifact.
- Artifact size and attempt count are bounded.
- Artifact content is hashed; attempts record outcome, reasons and timing.
- Contracted task identity is immutable; successful terminal status requires a successful verification for the current task digest.
- The docs explicitly say the feature does not add a new queue/runtime and that the local state store is not an authorization boundary.

**Adoption:** strong pattern for evidence-bound completion, but implement against our existing tenant-scoped PostgreSQL task/job architecture. Do not copy the local SQLite store or the one documentation-specific validator as a general company runtime.

### Continuous-learning implementation

Inspected:
- `skills/continuous-learning-v2/hooks/observe.sh`
- `skills/continuous-learning-v2/agents/observer-loop.sh`
- `skills/continuous-learning-v2/scripts/instinct-cli.py`
- `scripts/hooks/session-start.js`
- `scripts/hooks/session-end.js`
- `scripts/hooks/evaluate-session.js`
- `docs/continuous-learning-v2-spec.md`

Targeted code observations:
- Hook capture is harness-event driven; the scripts distinguish pre/post tool phases and project identity.
- Observation storage is project-scoped; capture includes size/retention handling and secret-redaction logic.
- Observer loop has re-entrancy/cooldown controls, bounded tail sampling and temporary analysis files.
- Instinct CLI supports project/global scope, import/export, evolve/promote and prune operations; registry writes use a lock and temporary-file replacement pattern.
- Session hooks load prior context and write session summaries/handoffs.

**Risks/limitations:** these are local developer-harness mechanisms. They do not establish user consent, multi-tenant isolation, enterprise retention policy or authorization for a cloud company knowledge base. A background observer is not a substitute for a durable, supervised worker system. Never upload raw transcripts/tool payloads to shared memory by default.

### Operator approval reference

Inspected `skills/operator-approval-loop/references/approval_claims.py`. It uses a top-level SQLite transaction (`BEGIN IMMEDIATE`), random claim tokens, snapshot binding and explicit reconciliation evidence. Its module docstring states it is not the sender or approval authority; operator authentication and evidence trust remain outside the module.

**Adoption:** exact-content/hash/epoch binding, one-time claim and unknown-outcome hold are useful patterns. The reference assumes a trusted local database and compliant writers; it is not a production authorization implementation for our multi-tenant system.

## 3. Architecture implications for AI Company OS

1. **Separate planner, queue, worker, tools and verifier.** A manager plan is not an execution job; a worker session is not task state; a task status is not proof of deliverable correctness.
2. **Bind evidence to immutable versions.** Record task version, acceptance criteria version, artifact digest, validator ID/version, attempt ID, worker identity and reviewer identity.
3. **Keep approvals action-specific.** Plan approval, readiness approval, specialist assignment, external communication, financial action and deployment are separate scopes.
4. **Unknown write outcome means reconcile, not retry.** Use idempotency keys and read-back/reconciliation before another side effect.
5. **Parallelize preparation, not unsafe mutations.** Independent research and checks may run concurrently; writes must be isolated and guarded by current version/authorization.
6. **Learning must be reviewed and scoped.** Corrections can propose candidate instincts/skills; they must not silently mutate global policy or an approved skill.
7. **Runtime operations are a separate milestone.** Pause/stop/kill, budgets, traces, failure classes, recovery and rollback must exist before claiming a continuously running agent fleet.

## 4. What not to copy

- ECC local filesystem/SQLite state as the company's multi-tenant execution or knowledge database.
- Claude-specific hooks or shell observer process as a universal Gemini/Supabase runtime.
- Operator approval sample as a complete authorization boundary.
- LLM-as-judge as the only acceptance mechanism.
- Generic backend/frontend examples without checking our actual stack and security model.
- A background "continuous" loop without bounded tasks, budgets, cancellation, durable state and kill switch.

## 5. First-party capabilities to build next

Priority order:
1. Skill registry schema: stable ID, version, source/provenance, activation criteria, role/capability tags, risk class, tool contract, test suite, status and reviewer.
2. Skill resolver: select only relevant approved skills for a task and specialist; explain why each was selected.
3. Skill execution envelope: inputs, outputs, allowed tools, budget, timeout, cancellation and evidence requirements.
4. Evidence-bound task completion: immutable task/artifact snapshot + named deterministic verifier + append-only attempts.
5. Learning proposals: capture corrections as private/project-scoped candidates; review, test, approve and version before promotion.
6. Runtime controls: pause/resume/stop, kill switch, observability, retries, incident freeze and rollback.
7. Evaluation harness: reproducible task fixtures pinned to code/skill/model versions, deterministic tests first, human/LLM quality review second.

These are design recommendations; none of these first-party product capabilities is claimed implemented by this documentation batch.

## 6. Remaining audit

- Individually review the remaining 311 skill bodies (9 in batch 1 + 8 in batch 2 = 17 deep-reviewed).
- Inspect supporting files/tests for each candidate before accepting it.
- Review remaining agents, commands, rules, hooks, platform adapters, installer, package scripts, dependency manifests/lockfiles and security CI.
- Verify licensing and provenance before any code-level reuse.
- Run upstream tests only in an isolated environment after reviewing install scripts and dependencies.

**Conclusion:** ECC's most useful contribution for our product is not a prompt collection. It is the separation of skill guidance, bounded agent execution, deterministic hooks, durable work items, evidence validators, explicit approvals and operational controls. We should implement those ideas in our own tenant-aware architecture, with our own authorization and acceptance tests.
