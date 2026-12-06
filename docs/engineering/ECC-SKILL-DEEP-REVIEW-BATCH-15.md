# ECC Skill Deep Review — Batch 15

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned upstream ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight additional complete skill definitions. No scripts, packages, runtime services, schedulers or hooks were executed or installed.  
**Status:** Definition-level review; supporting references and implementation audits remain separate.

## Skills reviewed

### 1. `benchmark-optimization-loop` — Strongly adopt principles
- Requires a user-outcome objective, hard constraints, primary metric, representative inputs, independent expected results/evaluator, reproducible baseline and explicit search budget before optimization.
- Uses one-hypothesis variants, comparable conditions, failure-inclusive ledgers, independent acceptance cases and promotion/rollback gates.
- Correctly distinguishes proxy metrics from user outcomes and benchmark success from independent acceptance and deployed outcomes.
- **Company OS decision:** Adopt as a bounded optimization/evaluation workflow for agent quality, task completion, reliability, latency and cost. Never silently change acceptance criteria, hide failed runs, optimize only successful cases or claim a global optimum from a partial search. The user owns the objective and material tradeoffs.

### 2. `brand-discovery` — Defer; adapt selected knowledge-capture patterns
- Uses a multi-session, eight-module brand interview with one question at a time, follow-up probing, verbatim Raw evidence, separate Synthesis, saturation checks and a durable state checkpoint.
- Multi-founder mode separates participant answers and reconciles divergence; it validates participant names, module names and output paths against path traversal.
- **Company OS decision:** The resumable interview and raw-evidence/synthesis separation may inform future organizational knowledge capture. Do not create brand-specific files or ask an interview sequence unless the user actually requests that workflow. Treat synthesized answers as interpretation, not as source facts; preserve disagreements and consent boundaries.

### 3. `brand-voice` — Adapt with privacy boundaries
- Builds a reusable writing profile from representative real source material, prioritizes recent/canonical examples and extracts observable features such as rhythm, compression, transitions and claim sharpness.
- Produces a structured `VOICE PROFILE` for downstream writing and warns against creating tracked files containing personal voice fingerprints without explicit user instruction.
- **Company OS decision:** Useful for CEO-approved product/content writing. Require source ownership/permission, distinguish public launch voice from private working voice, and do not infer or persist a person's voice profile from private communications without authorization. Reuse a confirmed profile rather than repeatedly re-analysing style.

### 4. `blueprint` — Adapt planning structure; reject direct import
- **Provenance:** Frontmatter marks it `origin: community`; source section attributes inspiration to antbotlab/blueprint.
- Defines research → design → draft → adversarial review → register, with one-PR-sized steps, dependency edges, context briefs, verification/exit criteria, rollback and plan mutation history.
- Assumes Claude Code slash-command loading and optional Git/GitHub CLI/sub-agent dispatch. Its claim that it contains only Markdown does not make the described workflow an implemented runtime in our product.
- **Company OS decision:** Adapt self-contained handoff briefs, dependency graphs, explicit verification and auditable plan changes. Do not claim independent sub-agent review unless real independent reviewers were actually run. Preserve existing canonical task/approval state instead of introducing a parallel plan database.

### 5. `brownfield-retrospective` — Strongly adapt as a scoped audit method
- Uses a bounded code slice, records the perimeter and current baseline before changing code, reconstructs actual behavior/invariants, creates an evidence-linked four-axis gap register, then sequences fixes and re-audits the same perimeter.
- Separates observed history from inferred intent, marks reconstructed ADRs as reconstructed/proposed, requires owner confirmation before acceptance, and requires evidence for every gap and every `wont-fix`.
- **Company OS decision:** Useful for systematic audits of existing AI Company OS subsystems. Keep audits slice-first; use existing issues/tasks/ADRs as canonical state; do not let the retrospective invent missing requirements or silently rewrite accepted decisions. Any migration, rewrite or material architecture change remains behind the existing approval gates.

### 6. `bun-runtime` — Defer; no runtime migration implied
- Compares Bun and Node, covers runtime/package manager/bundler/test runner and warns that Node compatibility is not complete.
- Guidance targets Bun 1.4.x and repeatedly requires checking the installed version and current docs because flags and ecosystem behavior change.
- Distinguishes `bun audit` (advisory lookup) from `bun audit fix` (dependency/lockfile/install mutation); notes test isolation is not a security sandbox.
- **Company OS decision:** Keep as a searchable reference only. Do not migrate the current Node-based project or alter its lockfile based on a performance claim. Any future runtime trial needs compatibility tests, representative benchmarks, dependency/lifecycle review and a reversible rollout.

### 7. `canary-watch` — Adapt monitoring checklist; reject generic thresholds and host hooks
- Describes post-deploy HTTP, console, network, performance, content, API, static-asset and SSE checks; offers one-shot and sustained watch modes.
- Example thresholds, desktop notifications, Claude log paths and post-push hook wiring are environment-specific, not universal release criteria.
- **Company OS decision:** Adapt the probe categories for an authorized staging/production canary workflow. Define product-specific baselines and alert thresholds; distinguish a one-shot smoke test from sustained monitoring. Require bounded watch duration, cancellation, credentials/redaction, alert ownership and rollback/incident policy. Do not claim a continuous watcher exists or install its Claude-specific hook.

### 8. `carrier-relationship-management` — Reject for current product scope
- A detailed freight/logistics playbook covering carrier vetting, lane RFPs, rate/fuel/accessorial negotiation, routing guides, scorecards, concentration risk and escalation.
- Contains many US freight-specific regulatory sources, market assumptions, numerical thresholds and negotiation examples.
- **Company OS decision:** Not applicable to our current software-agent operating system. Keep out of default skill resolution. Do not reuse its thresholds or pretend its freight expertise generalizes to other industries.

## Cross-cutting conclusions

1. **Autonomy must be measurable and bounded.** Optimization loops need frozen evaluators, budgets, stop conditions, failure-inclusive ledgers, independent acceptance and rollback.
2. **Audit before repair.** For brownfield work, record the current state and perimeter before editing; keep evidence, inference, decisions and proposed fixes distinct.
3. **Plans are not execution.** Context briefs, dependency graphs and adversarial-review checklists are useful, but do not prove workers ran, code changed or CI passed.
4. **Knowledge capture needs provenance and privacy.** Preserve raw evidence, synthesized interpretation, participant divergence, consent and source scope separately.
5. **Runtime/tool guidance is version-sensitive.** Do not change Node/Bun, lockfiles, test runners or deploy hooks without inspecting the actual project and measuring the result.
6. **Monitoring is not release authorization.** A healthy canary does not replace security, migration, rollback, approval or independent QA gates.
7. **Domain specificity matters.** Freight/logistics thresholds remain out of scope and must not be generalized.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No skill support scripts, external commands, packages, Bun runtime, payment infrastructure, canary watcher, notifications or hooks were run/installed.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, GitHub PR state, production configuration or deployment was changed by this review.

## Progress

- Previous checkpoint: 106/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 114/328.**
- **Remaining: 214/328.**
- This is definition review only. Supporting references/scripts/tests, dependencies and licenses, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate audit work.
