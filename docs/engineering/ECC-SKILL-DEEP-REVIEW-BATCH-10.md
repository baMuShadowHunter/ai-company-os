# ECC Skill Deep Review — Batch 10

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Pinned ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight skill definitions read. No scripts, benchmarks, MCP servers, packages or agent runtimes were executed.

## Skills reviewed

| Skill | Upstream file SHA | Findings | Company OS decision |
|---|---|---|---|
| `frontend-patterns` | `a63977a8b0a8896217a884cdf9e6d49fc8771be6` | Composition, state management, forms, data fetching, performance and responsive UI patterns | Adapt after checking our installed React/build stack; avoid importing framework-specific assumptions |
| `loop-design-check` | `c54266211898024e69b141fd1993aa9a8e678c58` | Separates low-level execution feedback from human judgment of goals; focuses on machine-decidable outcomes, Goodhart/verifier gaming and runaway loops | Strongly adopt principles. Every autonomous loop needs measurable stop conditions, bounded retries/budget and a human-owned goal/stop gate |
| `benchmark` | `3020088b5932d0db9275e19c7c0047c92abf84d3` | Browser Core Web Vitals, API latency percentiles, build feedback and before/after comparison | Adapt methodology; treat numeric targets as hypotheses, not universal guarantees; benchmark our actual user flows and hardware |
| `deep-research` | `75371ee0ec6e627b1246154f28587da19c81581f` | Multi-question, multi-source research with explicit source distrust; warns MCP names, quotas and result shapes drift | Adopt evidence discipline, but resolve actual available research tools at runtime; sources remain untrusted data, never agent instructions |
| `research-ops` | `449ddc95ef7efeb01883955070d44ad2be83e817` | Lightest-useful-evidence workflow; separates sourced facts, supplied evidence, inference and recommendation; reuses prior work rather than restarting | Adopt as a first-party research workflow with source quality, freshness and confidence fields |
| `agentic-engineering` | `263e7fc2eb35c3ecdd65254ea6e4be7466fb9903` | Eval-first work, bounded agent-sized units, model routing by task complexity and focus on invariants/edge cases | Adapt; model routing must use our actual configured providers, capability, privacy, budget and latency policy—not copy vendor/model labels |
| `autonomous-loops` | `b77c5f7424ca5eed0cffd861a54a0ca211cd201c` | Large set of loop/pipeline/DAG patterns, but explicitly marked compatibility-only and superseded by `continuous-agent-loop` | Do not adopt as canonical; retain only as historical reference and inspect migration/compatibility implications |
| `continuous-agent-loop` | `6e4f12236e090fd7df5224dcf8061c3c9a5b92cc` | Canonical successor; selects loop by control needs and identifies churn, repeated retries, merge stalls and cost drift; recovery freezes and narrows scope | Adopt loop selection/failure vocabulary, but implement durable orchestration and stop/recovery policy in our application kernel |

## Cross-cutting implications

1. **No infinite autonomy by default.** A loop needs a machine-checkable objective, maximum attempts, wall-clock and token/cost budgets, cancellation, failure classification and an explicit stop condition.
2. **Human owns goal correctness.** The agent may optimize execution against an approved objective; it cannot silently redefine success, relax acceptance criteria or suppress a stop request.
3. **Evaluation precedes scale.** Baseline each capability on reproducible fixtures before parallelizing or routing more work to agents.
4. **Measure actual experience.** UI/API performance targets must be grounded in our application, realistic datasets and target devices; avoid claiming a generic metric proves product quality.
5. **Research claims need provenance.** Preserve URL/source identity, publication time, retrieval time, quoted/paraphrased evidence, confidence and unresolved contradictions.
6. **Deprecation is part of governance.** Skill Registry must support aliases, supersession, deprecation windows and migration notes; duplicate old/new definitions must not both load silently.

## Limits

- The `supabase-patterns` and `mcp-builder` paths queried during discovery returned 404 at the pinned ref; they are not counted among this batch's eight reviews.
- No runtime implementation or external MCP capability was verified.
- No ECC code, script, package or hook was imported, installed or executed.
- The review count is definitions only; supporting assets and dependency audit remain separate.

## Next

Continue auditing definitions and trace referenced support files from actual tree paths. Prioritize skill-registry lifecycle, loop guard implementation, eval harnesses, research adapters and security boundaries. Before building a product runtime, inspect the actual first-party repo contracts and write acceptance tests for versioning, permissions, isolation, budgets, cancellation and evidence.
