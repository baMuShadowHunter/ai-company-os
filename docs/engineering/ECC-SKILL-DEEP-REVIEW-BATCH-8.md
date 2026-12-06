# ECC Skill Deep Review — Batch 8

**Reviewed:** 2026-12-06  
**Upstream:** https://github.com/affaan-m/ECC  
**Reference branch:** `main`  
**Scope:** Eight individual `SKILL.md` definitions read. Supporting references, scripts, runtime packages and hooks were not executed in this review.

## Skills reviewed

| Skill | Upstream file SHA | Finding | AI Company OS decision |
|---|---|---|---|
| `agent-runtime-gateway-smoke-test` | `d2ed4dd6e10bea3e179607f4f39b3384ebb487dc` | End-to-end gateway smoke test requires isolated agent/data, anonymous auth probe, callback proof, exact expected output, and cleanup/restoration on success, error, timeout or cancellation | Adapt only for future isolated runtime gateway tests; never expose shared production apps or infer endpoints/credentials |
| `agent-introspection-debugging` | `7f40c4579f09b15884e7e4e22635ccd41e1ba1a7` | Capture failure evidence before retry; diagnose loops, context pressure, environment drift and provider errors; recover in bounded steps and report | Adopt for durable worker failure diagnosis, retry classification and human escalation |
| `team-agent-orchestration` | `7f4d75b6f521c946123fca98682a8f6be840014e` | Work items need owner, scope, branch/worktree, state, evidence, handoff and explicit merge gate; kanban states are defined | Adapt as a product-level assignment/execution state model, not a literal clone of ECC's external harness tooling |
| `operator-approval-loop` | `5c97fa8381df307236f989afc1c1498bcf622de3` | Exact draft text is hashed; decisions bind to draft epoch; immutable approval snapshot and one-time durable claim/receipt prevent stale approval and duplicate dispatch | Strongly adapt for outbound messages and external side effects; align with our existing CEO authorization and immutable approval patterns |
| `agent-eval` | `c082704f19ad58e8f0aa986a25f1da0b29809922` | Reproducible task definitions, pinned commit, isolated worktrees, repeated runs and pass-rate/cost/time/consistency metrics | Adapt to evaluate manager/specialist quality and model/runtime choices; inspect the separate CLI source before any install |
| `continuous-learning-v2` | `e9968d2f9f748b8b15d1908a4017851cb17f1214` | Atomic instincts, confidence, evidence, domain tags and project-vs-global scope reduce broad memory contamination | Adapt conceptually; require tenant/project scoping, consent, provenance, expiry/correction, privacy filtering and human promotion gates |
| `knowledge-ops` | `298449d70858abe1c44a667bc182d52a1a13916e` | Distinguishes active execution truth from durable curated knowledge and local archive; recommends canonical-source-first ingestion and multi-layer retrieval | Strong alignment with our Hybrid Knowledge Factory. Live app state should be queried from source systems; historical knowledge should be indexed with ACL/provenance |
| `unified-memory` | `2eb70c775d90ed081530f9eeb419cc5ba81be147` | Portable memory documents, explicit scopes, recall-before-write, fail-closed project protection and a clear warning that memory is not a task tracker or policy engine | Adapt the scope and evidence discipline; do not import ECC Memory Vault runtime or treat retrieved memories as instructions |

## Architecture implications

1. **Execution state is a first-class product entity.** Each specialist work item needs a unique owner, bounded scope, lifecycle state, branch/workspace isolation where applicable, evidence, handoff and a deterministic integration gate.
2. **Retries must be evidence-driven.** Capture the last successful step, failed tool, error class, context/runtime assumptions and retry history before recovery. Bound retries and stop on non-retryable authorization or policy failures.
3. **Approvals must bind to exact content and destination.** A decision for one content hash/epoch cannot release modified content. Delivery/dispatch needs a durable single-claim mechanism and immutable receipt.
4. **Agent quality must be measured.** Evaluate on pinned commits and repeatable task fixtures; report quality, cost, latency and variance. A single successful demo is not an eval.
5. **Learning must be scoped.** Project/tenant observations cannot silently become global instructions. Candidate knowledge needs evidence, confidence, privacy review and controlled promotion.
6. **Hybrid Knowledge Factory is supported by this reference pattern.** Historical docs/conversations are ingested with source identity, timestamps, ACL and provenance; live task/student/operational status remains fetched from authoritative apps at query time.
7. **Memory is not authority.** Retrieved memory is a hint/evidence source; current code, database state, policy and explicit human decisions win.

## Limits and adoption safeguards

- No ECC code, runtime, scripts, hooks or external packages were copied, installed or executed.
- This batch reviews definitions only; referenced schemas, scripts, eval CLI and memory runtime need separate source/dependency/security review.
- The gateway smoke test requires explicit authorization for tunnel exposure and route changes; do not perform those actions without a bounded test environment and approval.
- These findings do not mean the Company OS currently has a multi-agent runtime, persistent knowledge graph, continuous-learning engine or outbound dispatch engine.

## Next

Continue with high-value security, testing, orchestration and knowledge definitions. Then audit supporting files, tests, package manifests, installer behavior, hooks and host adapters. Translate only validated concepts into first-party contracts and tests.
