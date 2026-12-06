# ECC Skill Deep Review — Batch 40

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No external agent harness, PRD, manufacturing quality system, production database, commit, or deployment was run or changed.
**Status:** Definition-level review; referenced commands, agents, templates, quality system references and runtime implementation remain separate.

## Skills reviewed

### 1. orch-add-feature — Adapt as one operation in a shared, right-sized workflow
- **Provenance:** ECC-origin.
- **Scope:** 46-line wrapper for net-new capabilities, with research/plan/TDD/review/commit phases and plan/pre-commit gates.
- **Useful principles:** Distinguish new capability from behavior change or defect fix; run tests first for new behavior; add security review when the diff touches security triggers; right-size trivial work.
- **Limitations:** The wrapper depends on the shared orch-pipeline and ECC-specific agents/commands. Its default plan and commit gates are not universally appropriate for every low-risk change; the host must preserve the user's actual approval policy.
- **Company OS decision:** Useful operation contract for the AI Company OS manager, but not executable by itself. Resolve capabilities from our real agent/tool registry and bind approvals to the exact plan/diff. Do not claim an agent ran merely because the wrapper names it.

### 2. orch-build-mvp — Adapt vertical-slice sequencing; reject hard-coded harness assumptions
- **Provenance:** ECC-origin.
- **Scope:** 50-line wrapper that converts an SDD/PRD into thin vertical slices, scaffolds the first slice, then drives a generator/evaluator loop.
- **Useful principles:** Extract scope and locked decisions from the source spec; build one end-to-end slice before broad horizontal layers; use acceptance/evaluation criteria; keep slices independently reviewable.
- **Limitations:** The prescribed GAN harness, command, iteration count, threshold and Playwright mode are ECC-specific and were not verified in our runtime. A generated evaluator score is not independent QA or production evidence.
- **Company OS decision:** Adapt vertical-slice planning only. Inspect the actual test/evaluation tools and acceptance contract before selecting a loop; never assume the referenced GAN harness exists or that a score authorizes merge/deploy.

### 3. orch-change-feature — Adapt explicit behavior-change classification and tests-first update
- **Provenance:** ECC-origin.
- **Scope:** 44-line wrapper for changing a working feature to a new desired behavior, updating existing tests before implementation and using plan/pre-commit gates.
- **Useful principles:** Distinguish intended behavior change from defect fix and new capability; update tests to the new contract before changing code; keep small changes proportionate.
- **Limitations:** It relies on the shared engine and external reviewer/agent names. Existing tests may encode outdated assumptions or be too weak; they must be checked against the user's actual intended behavior.
- **Company OS decision:** Strong workflow concept for task classification and acceptance-criteria change control. Preserve old behavior expectations only where still valid; require evidence that the new behavior and prohibited side effects are tested.

### 4. orch-fix-defect — Strongly adapt regression-first defect handling
- **Provenance:** ECC-origin.
- **Scope:** 44-line wrapper for reproducing a defect with a new failing regression test, fixing to green, reviewing and gated commit.
- **Useful principles:** Reproduce before fixing; separate defect correction from desired behavior change; escalate root-cause exploration when unclear; invoke security review for security-sensitive defects.
- **Limitations:** Not every defect can be reproduced deterministically; in such cases record the observed evidence and uncertainty rather than fabricate a failing test. The command/agent map is host-specific.
- **Company OS decision:** Strong adoption candidate for engineering manager/QA handoff. Require reproduction evidence or a documented alternative, regression coverage and independent review. Do not call an issue fixed solely because a patch compiles.

### 5. orch-pipeline — Strongly adapt as a shared workflow contract, not as an agent scheduler
- **Provenance:** ECC-origin.
- **Scope:** 122-line shared engine with intake, size classification, research/reuse, planning, optional scaffold, TDD implementation, review, commit and two human gates.
- **Useful principles:** Centralize common phases instead of duplicating them in each operation; classify by blast radius and ambiguity; security/public API work raises the minimum review tier; make handoff artifacts explicit; use a consistent operation taxonomy.
- **Critical limitations:** It is a prompt-level delegation map, not a durable scheduler, worker-claim system, authorization service or execution runtime. Its fixed file-count thresholds and 80% coverage rule are heuristics. Gate 1 and Gate 2 are user approval instructions, not enforced security controls unless the host runtime binds them to actual write/commit tools. Agent names, slash commands, and CLAUDE.md assumptions are ECC-host-specific.
- **Company OS decision:** Strong architecture reference for manager workflows. Implement shared orchestration on top of our existing task/execution/approval domain; enforce approval server-side against immutable plan/diff hashes; keep worker ownership, retries, cancellation, fencing and evidence in durable state. Do not create a parallel scheduler or rely on prompt instructions alone.

### 6. orch-refine-code — Adapt behavior-preserving refactor discipline
- **Provenance:** ECC-origin.
- **Scope:** 45-line wrapper for refactoring without intended behavior change, requiring green baseline tests, characterization tests where coverage is thin, small steps and a refactor commit.
- **Useful principles:** Establish a known-good baseline; separate refactoring from feature changes; add characterization tests when existing coverage is weak; rerun relevant tests after small changes.
- **Limitations:** Green tests do not prove behavior preservation if important cases are untested. Automated dead-code tools can misclassify dynamically loaded/exported code; deletion still needs evidence.
- **Company OS decision:** Adopt as a task type, with behavior-diff expectations and regression evidence. Review dead-code suggestions before deletion; never assume "no test failures" means no semantic change.

### 7. product-capability — Strongly adopt as the PRD-to-implementation-contract lane
- **Provenance:** ECC-origin.
- **Scope:** 143-line workflow turning product intent into capability summary, invariants, trust boundaries, actors/surfaces, states/transitions, interfaces/data implications, non-goals, open questions and exact handoff.
- **Useful principles:** Do not invent product truth; separate user-visible promises from implementation details; classify fixed policy vs preference vs open decision; inspect current architecture/contracts before writing; keep one reusable canonical capability artifact.
- **Limitations:** The suggested artifact locations/templates are repository-specific. A capability plan is not itself implementation approval, security proof or task completion. It should not create another planning store if an authoritative product-context file already exists.
- **Company OS decision:** Strong adoption candidate for the CEO/product manager workflow. Reuse the existing canonical product/architecture records; explicitly label unknowns and contradictions; hand off to implementation only when the contract is sufficiently clear and required approvals are satisfied.

### 8. quality-nonconformance — Reject for current product scope; regulatory references need current verification
- **Provenance:** ECC-origin; Apache-2.0 declared.
- **Scope:** 254-line regulated-manufacturing quality workflow for NCR containment, disposition, 5-Why/Ishikawa/FTA/8D, CAPA, SPC, AQL sampling, supplier audits and escalation.
- **Useful principles:** Contain affected material before root-cause analysis; distinguish symptom from verified cause; document evidence and traceability; require effectiveness checks; distinguish in-spec from in-control; use a cross-functional review for disposition.
- **Critical limitations:** It embeds regulatory clause references and numerical thresholds that may be stale or jurisdiction-specific. For example, its FDA 21 CFR 820.90 references require current QMSR-era verification as of the 2026 review date. AQL, escalation and performance targets are not universal. A model cannot authorize use-as-is, scrap, release, shipment stop or regulatory notification.
- **Company OS decision:** Not a Company OS capability. Do not use its regulatory citations or thresholds as authoritative. Any future quality workflow requires current official regulations, the actual QMS, product risk class, customer contract and qualified quality/regulatory authority.

## Cross-cutting conclusions

1. **Operation taxonomy reduces workflow ambiguity.** New feature, behavior change, defect fix and behavior-preserving refactor need different first tests and acceptance contracts.
2. **Prompt-level delegation is not durable orchestration.** A real Company OS must enforce worker claims, action permissions, approval binding, retries, cancellation and evidence in its execution runtime.
3. **Human gates must be technically enforced.** A sentence saying "wait for approval" does not block an unauthorized tool call.
4. **Vertical slices improve feedback, not proof.** Generated evaluator scores require independent tests and evidence.
5. **Product capability contracts should be canonical.** Preserve one authoritative artifact and label unresolved decisions instead of inventing assumptions.
6. **Regulatory/domain workflows require current expert authority.** Do not reuse stale citations or generic manufacturing thresholds for operational decisions.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No ECC agent, slash command, GAN harness, project, production database, QMS, manufacturing system or CI workflow was invoked.
- No source code, test, task, PR, commit, product artifact, database, account, infrastructure or deployment was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 39: 306/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 314/328.**
- **Remaining: 14/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
