# ECC Agent Portfolio — First-Party Role and Capability Synthesis

**Status:** Proposed design; not implemented  
**Date:** 2026-12-07  
**Source baseline:** ECC agent prompt definitions pinned at 4adeee6732a12d1540f49a4d50a38ce8c97f9a53; all 72/72 definitions individually reviewed. Reports: agent deep-review batches 1–9 and canonical inventory.  
**Relationship:** Complements docs/architecture/skill-intelligence-system.md. This document does not authorize importing agent prompts, executing upstream tools, changing schema, enabling workers or granting permissions.

## 1. Executive decision

Do not reproduce ECC's 72 prompt files as 72 autonomous employees. The inventory contains different kinds of things: managers, planners, implementers, build resolvers, reviewers, evaluators, researchers, domain specialists and cleanup operators. These are not interchangeable and do not all need independent persistent identities.

AI Company OS should model a small set of first-party role archetypes with:
- explicit accountability and decision rights;
- capability tags and approved skill references;
- server-authorized tool scopes;
- task-specific work contracts;
- bounded execution and escalation;
- evidence-backed outputs;
- independent QA and human approval where required.

Specialist perspectives can be invoked as bounded review modes or capability bundles rather than creating a new agent identity for every framework.

## 2. Proposed role families

| First-party family | Outcome owner | Typical work | Default capability posture |
|---|---|---|---|
| Executive / Chief of Staff | Manager owns coordinated outcome and CEO reporting | Translate goals, maintain priorities, coordinate managers, escalate decisions | Read organizational context; propose plans; no high-risk writes by default |
| Product / Architecture | Product or architecture manager owns design coherence | Requirements, system boundaries, trade-offs, ADRs, acceptance criteria | Read repo/docs; propose designs; no deploy/schema mutation |
| Engineering Implementer | Assigned engineering manager owns implementation result | Feature work, bug fixes, build repair, scoped refactoring | Scoped worktree writes; test commands only in isolated execution; no production credentials |
| Specialist Reviewer | Review lead owns review quality, not implementation | Security, code, database, accessibility, language/framework review | Read-only source/evidence by default; no code writes or merge authority |
| QA / Evaluator | QA manager owns verification verdict | Unit/integration/E2E, acceptance tests, visual/product evaluation | Disposable test environment, synthetic data, bounded browser/test actions; cannot self-approve implementation |
| Research / Knowledge | Research lead owns evidence quality and source provenance | Documentation lookup, market/SEO research, RAG/Knowledge Factory evaluation | Approved read/search scopes; no external publishing |
| Operations / Release | Release manager owns operational readiness | CI/release planning, migrations, deployment readiness, rollback planning | Read-only diagnostics by default; state-changing action requires explicit approval |
| Domain Specialist | Domain owner owns correctness within a defined domain | Healthcare, networking, homelab, ML, localization, platform-specific expertise | Narrow domain capability; external professional/owner sign-off where required |

### Role composition rules

- A role family is an accountability boundary, not a model persona string.
- A specialist capability can be attached to an execution assignment temporarily; it does not automatically create a permanent employee.
- One task can have one accountable owner and multiple contributors/reviewers. Avoid multiple agents all claiming ownership of the same outcome.
- A manager coordinates work but does not override security policy or independently certify its own deliverables.
- Reviewers report findings and evidence; they do not silently modify the reviewed artifact.
- Evaluators verify acceptance criteria; they do not determine product scope or approve production release.

## 3. Capability model

Capabilities should describe verified work abilities, not tool permissions. Proposed capability dimensions:

1. **Domain:** frontend, backend, database, security, accessibility, RAG, ML, healthcare, network, localization, SEO, etc.
2. **Work mode:** plan, research, implement, diagnose, review, evaluate, operate.
3. **Artifact types:** code diff, ADR, test report, migration plan, threat model, research report, retrieval evaluation, release checklist.
4. **Evidence requirements:** source citations, exact file/line, test output, browser trace, metric baseline, human sign-off.
5. **Risk envelope:** low/medium/high task classification independently assigned by policy.
6. **Compatibility:** language/framework/runtime versions and required skill versions.
7. **Limits:** allowed scope, excluded tasks, escalation triggers and maximum retry/time/cost budget.

Capability matching should use the task contract, not merely a role title or keywords in a prompt. A match is advisory until server-side policy validates the assignment.

## 4. Permission profiles — separate from role and skill

| Profile | Intended use | Default restrictions |
|---|---|---|
| P0 — Read / Research | Inspect approved documents, source and connected records | No writes, no external sends, no shell |
| P1 — Review | Review diffs, evidence and test results | Read-only; cannot approve own implementation |
| P2 — Isolated Write | Modify a scoped worktree or draft artifact | No production secrets, no unrestricted network, no merge/deploy |
| P3 — Test / Browser | Run approved tests and interact with disposable app fixtures | Synthetic accounts/data, allowlisted actions, cleanup, resource/time bounds |
| P4 — External Side Effect | Send, publish, create external records, mutate cloud systems | Per-action approval, exact target/payload, idempotency key, audit trail |
| P5 — Production Operations | Migrations, deployment, credential or infrastructure changes | Human approval, maintenance/rollback plan, two-person or equivalent review for high-risk actions |

A role or skill cannot grant itself a profile. The runtime evaluates each operation using actor, tenant, work item, environment, tool, target, data classification, risk and current approval. Re-check authorization at the moment of execution.

## 5. Task lifecycle and separation of duties

Proposed flow:

1. **Intake:** capture goal, owner, scope, non-goals, constraints and requested outcome.
2. **Plan:** manager proposes work breakdown, dependencies, acceptance criteria, risk and required approvals.
3. **Authorize:** server validates tenant, role/capability, skill version, tool scope and environment.
4. **Execute:** specialist performs bounded work; every material action has traceable evidence.
5. **Review:** independent reviewer checks diff/artifact and risk-specific concerns.
6. **Verify:** QA evaluates acceptance criteria against exact artifact/version and environment.
7. **CEO / owner decision:** human decides on material product, financial, external, security or production actions.
8. **Close:** record outcome, evidence, unresolved risks, learning candidates and next owner.

Implementer and independent reviewer must not be the same execution identity for high-risk work. A QA verdict is not a deployment authorization. An approval applies only to the exact artifact hash, target and action described.

## 6. High-value ECC patterns to adapt

- Chief-of-staff/planner/architect: structured planning, explicit ownership, escalation and decision records.
- Loop-operator: bounded retries, checkpoints, stop conditions and stall detection; runtime must enforce them.
- Code/database/security reviewers: exact evidence, severity and blocking criteria; reviewers remain read-only.
- GAN planner/generator/evaluator: iterative spec → implementation → independent evaluation loop, with safe test isolation and score transparency.
- RAG pipeline reviewer: production-path retrieval evaluation, per-topic and per-tenant slices, final-context measurement, source attribution and insufficient-context behavior.
- Silent-failure-hunter and PR test analyzer: inspect missing error paths and test evidence, but do not assume a passing test suite proves all acceptance criteria.
- Domain specialists: narrow context-specific checklists, never universal policies or professional certifications.
- Open-source forker/sanitizer: staged source-preserving workflow and independent checks; regex scan PASS is not release certification.

## 7. Patterns explicitly rejected

1. 72 separate permanent agent identities copied one-for-one from upstream.
2. Prompt text as a permission boundary or a substitute for sandboxing.
3. Agent self-approval, implementer self-QA or manager self-certification.
4. Automatic installation of packages, MCP servers, hooks or scripts referenced by a skill.
5. Automatic dependency changes, code deletion, merge, push, publish, send, migration or deployment.
6. Auto-promotion of generated memories/instincts into global rules, skills or permissions.
7. Universal framework/style checklists that ignore actual repository and SDK versions.
8. Treating numerical evaluator scores, regex sanitization or LLM judgments as proof of safety/correctness.
9. Unbounded agent loops or retry-on-failure without budget, cancellation and outcome-unknown handling.
10. Cross-tenant memory/skill reuse based only on a repository URL or matching project name.

## 8. Proposed minimum work contract

Each assignment should include:

- stable work item ID and version;
- accountable owner and contributor/reviewer identities;
- tenant/workspace/project scope;
- objective, included scope and non-goals;
- acceptance criteria with evidence type;
- approved skill slugs, versions and content hashes;
- capability requirements and compatibility;
- risk classification and approval requirements;
- permitted environment and tool-intent categories;
- resource, time and retry budgets;
- input artifact IDs/hashes and data classification;
- expected output artifact types;
- cancellation and side-effect recovery behavior;
- independent QA requirements and human decision points.

Exact schema names/types must be reconciled with existing TaskExecutionRun, ExecutionAttempt, WorkerInstance and authorization domain models before implementation. Do not create a parallel scheduler or duplicate worker identity lifecycle.

## 9. Implementation gates

### Gate A — Existing-domain reconciliation
Map the proposed concepts to actual repository models, services, policies, migrations and tests. Identify existing fields/contracts and gaps. No schema design by assumption.

### Gate B — Authorization and isolation
Prove the runtime can enforce scoped filesystem access, no host secrets, default-deny network, bounded processes/resources, cancellation and action-specific approvals.

### Gate C — Evidence and QA
Map each acceptance criterion to stable evidence; require independent review and classify missing/partial evidence as INCONCLUSIVE.

### Gate D — Incremental implementation
Start with read-only specialist assignment and evidence recording. Do not enable arbitrary shell/browser/external actions in the first implementation slice.

### Gate E — Production readiness
Require concurrency, tenant isolation, replay/idempotency, failure recovery, audit, observability, security and end-to-end tests against the exact release commit.

## 10. Current status

- ECC skill definitions: 328/328 individually reviewed.
- ECC agent definitions: 72/72 individually reviewed.
- ECC supporting-code, hooks, commands, dependencies/licenses, adapters and runtime audit: incomplete.
- First-party Skill Intelligence System and this role/capability synthesis: proposed architecture only.
- No ECC agent prompt, code, package or hook has been imported or executed.

**Decision:** use this document as a reviewable first-party design proposal. Implementation must begin only after Gate A and Gate B are satisfied against current repository evidence.
