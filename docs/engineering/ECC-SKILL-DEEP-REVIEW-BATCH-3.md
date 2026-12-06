# ECC Skill Deep Review — Batch 3

**Upstream snapshot:** `affaan-m/ECC` tree commit `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Review date:** 2026-12-06  
**Scope:** Eight skill entry points plus selected evaluator implementation and supporting references.  
**Classification:** Targeted source review. Not a full audit of every support file, script, dependency or repository path.

## 1. Eight additional skill definitions

| Skill | What the source actually prescribes | AI Company OS disposition |
|---|---|---|
| `agent-architecture-audit` | Diagnose a 12-layer agent stack from system prompt/history/memory through tool selection/execution/interpretation, answer shaping, rendering, hidden repair loops and persistence. Collect code, logs, config and memory evidence; rank code-first findings. | Adopt as a pre-release and incident diagnostic checklist. Extend with our tenant boundary, approval and durable-job layers. |
| `agent-self-evaluation` | After non-trivial work, rate accuracy, completeness, clarity, actionability and conciseness; scores below 5 require concrete evidence and improvement notes. | Adopt as a report format, never as an independent QA gate. Self-ratings cannot certify correctness. |
| `ai-regression-testing` | Add tests for bugs actually found; test sandbox/mock and production path parity; use API contract assertions and regression checks after AI-authored changes. | Adopt bug-reproduction-first testing. Rework examples for our Fastify/PostgreSQL stack; do not import Next.js/Supabase assumptions. |
| `accessibility` | Apply WCAG 2.2 concepts across web/mobile: semantic roles/labels, keyboard and focus behavior, contrast, target size, screen-reader support and understandable interaction. | Adopt as UI acceptance checklist and automated + manual accessibility QA. |
| `deep-research` | Research workflow centered on decomposing a question, gathering source material, checking claims and synthesizing sourced conclusions. | Adopt source ledger, claim-to-source traceability and explicit uncertainty; require current authoritative sources for changing facts. |
| `backend-patterns` | Reusable backend design guidance and code patterns. Examples are illustrative and framework-dependent. | Use selectively only after comparing each pattern with our Node/Fastify/PostgreSQL conventions and authorization model. |
| `frontend-patterns` | Reusable frontend component, state, data-fetching and hook patterns. Includes example async query/refetch and render-prop approaches. | Use as a pattern library, not a prescriptive architecture; review race, cancellation, cache invalidation, error and accessibility behavior before adoption. |
| `mcp-dependency-review` | Static-only review of repo-scoped MCP config; classify mutable package selectors; never execute discovered server commands or install/resolve packages during review; avoid treating mutability alone as proof of compromise. | Strongly adopt as a supply-chain review policy for future tool/plugin/MCP integrations. |

## 2. Supporting code and references inspected

### Agent self-evaluation implementation
Inspected:
- `skills/agent-self-evaluation/scripts/evaluate.py`
- `skills/agent-self-evaluation/references/evaluation-criteria.md`
- `skills/agent-self-evaluation/references/hook-integration.md`

Observed:
- Python evaluator uses keyword/structure heuristics for five axes; its own docstring says it is a first pass and semantic evaluation should be paired with an LLM judge.
- It has tunable word-count and task/output-ratio thresholds.
- Criteria reference provides score anchors; the evidence rule requires specific support for any score below 5.
- Hook integration is opt-in and primarily emits a reminder; it does not itself guarantee an evaluator ran or make the score an authorization/QA decision.

**Decision:** Reuse the rubric concept and evidence discipline. Do not use heuristic scores as a correctness metric or completion gate. Our system should show evidence links and separate author self-assessment from independent verification.

### Agent architecture audit
The 12-layer checklist is useful because it explicitly includes tool execution hallucination, tool-output interpretation, hidden repair loops, rendering/transport and stale persistence—not just prompt quality.

**Decision:** Convert into a first-party incident/release checklist. Require actual tool traces and persisted artifact/version evidence for execution claims.

### MCP dependency review
The source clearly limits itself to static configuration inspection. It classifies direct selectors, warns that exact direct versions do not prove transitive reproducibility, and prohibits executing configuration-sourced commands.

**Decision:** Adopt static-only config scanning in CI before enabling any MCP/plugin connection. Add lockfile/integrity/provenance review separately; do not call a mutable selector a confirmed vulnerability.

### AI regression testing
The skill's key recommendation is to reproduce the specific defect and guard it with a regression test, including parity between alternate runtime paths.

**Decision:** Adopt as a required bug-fix workflow: reproduce → add failing test → fix → run targeted + full relevant suite → retain regression test. Its Next.js/Supabase sample code is not compatible by default with our stack.

## 3. First-party implementation candidates

1. **Agent stack diagnostics:** map our actual request pipeline and telemetry to the 12 layers; record observed evidence, severity and remediation.
2. **Evidence-backed self-review:** attach test/run/commit/artifact references to a five-axis report; explicitly label it author assessment.
3. **Regression-first change protocol:** every confirmed defect gets a reproducible test unless technically impossible, with the exception documented.
4. **Accessibility acceptance suite:** combine automated browser checks with keyboard, focus, screen-reader and contrast review.
5. **Research source ledger:** record claim, source URL, publication/update date, retrieval date, confidence and unresolved conflict.
6. **MCP/plugin supply-chain gate:** static config parsing, exact selector classification, lockfile/integrity review and explicit human approval before enabling.
7. **Stack-aware pattern catalogue:** only admit backend/frontend examples after architecture, security and tests prove they fit our actual implementation.

These are recommendations only. This review did not implement these capabilities in the product.

## 4. Important limits and exclusions

- The evaluator's numeric score is heuristic and can reward the presence of verification words without proving verification occurred.
- Self-evaluation is not independent QA; the same model can repeat the same blind spot.
- Skill examples are not drop-in code. Frameworks, dependencies, schemas and authorization assumptions must be checked.
- Accessibility checklists do not establish WCAG conformance without testing the actual interface and assistive technologies.
- Static MCP selector review does not prove a package is malicious or safe; it is one supply-chain control.
- No ECC skill text, source code or dependency was imported into AI Company OS in this batch.

## 5. Cumulative audit checkpoint

- Individually reviewed skill entry points in batch 1: 9.
- Batch 2: 8.
- Batch 3: 8.
- **Cumulative individual skill-body reviews: 25 / 328.**
- **Remaining skill entry points: 303.**
- This ratio measures only skill bodies individually reviewed, not total repository audit completion.
- The upstream tree snapshot has 6,756 entries and is not truncated. Supporting scripts, references, agents, commands, hooks, platform adapters, installer and dependencies still require systematic inventory and risk-based review.

## 6. Next batch recommendation

Prioritize skills with direct bearing on our next milestones:
- `agent-runtime-gateway-smoke-test`
- `agent-introspection-debugging`
- `ai-regression-testing` supporting assets not yet inspected
- `database-design` / PostgreSQL-related skill entry points
- `security-review` and its scripts/references
- `testing-patterns` / `tdd-workflow`

Then audit repository-level execution surfaces: installer scripts, package manifests/lockfiles, hook registration, platform adapters and CI workflows. Review code before running any installer or third-party script.
