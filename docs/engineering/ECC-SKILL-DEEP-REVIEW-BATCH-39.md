# ECC Skill Deep Review — Batch 39

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No market venue, Prisma database, production system, manufacturing plant, Python package or PyTorch training job was accessed or changed.
**Status:** Definition-level review; executable assets, exact dependency versions, API terms and integration behavior remain separate.

## Skills reviewed

### 1. prediction-market-oracle-research — Defer as optional informational data source; no trading capability
- **Provenance:** ECC-origin.
- **Scope:** 65-line research workflow for using prediction-market prices as timestamped signals in dashboards, forecasting and decision intelligence.
- **Useful principles:** Treat market prices as signals, not truth; record source/time/liquidity/spread/age/resolution rules; compare against independent non-market evidence; surface manipulation, stale data and concentration risk.
- **Limitations:** Liquidity, account/geography restrictions, venue mechanics and resolution authority vary. Thin markets can be manipulated; a displayed probability is not a calibrated forecast. No live venue or data source was checked.
- **Company OS decision:** Not a default Company OS feature. If explicitly requested for an analytical use case, keep the data read-only, label it informational, timestamp every signal and compare with independent evidence. Do not derive trade recommendations or automated execution.

### 2. prediction-market-risk-review — Adapt as a high-risk connector gate; no financial execution
- **Provenance:** ECC-origin.
- **Scope:** 62-line risk review for prediction-market/oracle/trading-agent workflows touching venue auth, portfolio data, API keys or execution.
- **Useful principles:** Keep outputs informational; identify jurisdiction/venue terms; use read-only scopes; protect keys; minimize portfolio data; require circuit breakers, spend limits, dry runs and human approval before any separately authorized execution system.
- **Limitations:** Its checklist is not a legal/regulatory opinion or a complete security assessment. Venue restrictions, licensing and product classification require current jurisdiction-specific review.
- **Company OS decision:** Strong risk-gate pattern for any future finance-related connector. No keys, account access, portfolio retrieval or execution. A separate implementation and explicit approval are required before any external write or spend.

### 3. prisma-patterns — Defer until repository proves Prisma is in use; adapt database correctness lessons
- **Provenance:** ECC-origin.
- **Scope:** 402-line Prisma guide for schema/query design, DTO mapping, pagination, transactions, connection pools, bulk operations, soft delete and migrations.
- **Useful principles:** Confirm exact Prisma version; use explicit response DTOs; avoid N+1 queries; use stable cursor ordering; keep external calls outside DB transactions; understand updateMany/deleteMany return counts; treat migrate dev as local-only because drift may prompt reset; use staged expand/backfill/contract migrations.
- **Limitations:** Prisma API/driver adapters and config location vary by version. Connection limits depend on pooler and hosting topology. A transaction cannot atomically include external email/webhook effects. The suggested serverless connection_limit=1 is not universal. Soft-delete filtering must be enforced at every relevant access path, not assumed from a helper.
- **Company OS decision:** Do not add Prisma or alter persistence architecture based on this skill. First inspect the current repository's ORM/database client and migrations. Transfer only version checks, DTO boundaries, stable pagination and safe migration principles to the actual Postgres/Supabase stack.

### 4. product-lens — Strongly adapt as a proportionate product-discovery and prioritization lane
- **Provenance:** ECC-origin.
- **Scope:** 94-line four-mode product diagnostic, founder review, user-journey audit and ICE feature prioritization; produces a product brief and go/no-go recommendation.
- **Useful principles:** Clarify target user, pain, timing, anti-goal and measurable success; inspect the actual journey; distinguish diagnosis from implementation-ready requirements; hand off validated direction to a capability/PRD workflow.
- **Limitations:** A PMF score inferred from README, commits, pricing page or billing code cannot establish actual retention, revenue or product-market fit. ICE scores are subjective heuristics and should not hide dependencies, risk, strategic constraints or evidence gaps. Seven diagnostic questions can be unnecessary when prior evidence already answers them.
- **Company OS decision:** Strong candidate for the product manager. Use actual usage/customer/retention evidence where available; label inference and unknowns; ask only material unanswered questions. Do not produce a confident go/no-go from repository text alone.

### 5. production-audit — Strongly adapt as evidence-led local release-readiness triage
- **Provenance:** Community-origin; described as a maintainer-safe rewrite of a stale external audit idea.
- **Scope:** 208-line local-evidence production readiness workflow covering release surface, auth/data/payment/webhook/jobs/AI/deployment, CI, migrations, rollback, operations and UX.
- **Useful principles:** Inspect local and user-authorized evidence; avoid unpinned remote code and third-party source uploads; separate blockers, high-value fixes, evidence checked and evidence missing; do not equate green CI with production readiness.
- **Limitations:** The numeric 0–100 bands and score caps are prioritization heuristics, not validated readiness probabilities. A local repository audit cannot prove deployed runtime, production secrets, real provider behavior, backups or operational response without corresponding evidence.
- **Company OS decision:** Strong candidate for an independent QA/release lane. Require exact commit/deployment evidence and list unverified areas. Keep score secondary to concrete blockers and test evidence; never present this as formal compliance certification.

### 6. production-scheduling — Reject for current product scope; manufacturing-specific operational decision support
- **Provenance:** ECC-origin; Apache-2.0 declared.
- **Scope:** 500-line manufacturing scheduling expertise for finite capacity, Theory of Constraints, drum-buffer-rope, SMED, changeovers, bottlenecks, OEE, ERP/MES, labor constraints, disruptions and escalation.
- **Useful principles:** Distinguish MRP from executable finite-capacity plans; validate the true constraint causally; protect committed work; account for material, labor certification, maintenance and quality holds; communicate schedule changes and track plan-vs-actual.
- **Critical limitations:** Utilization thresholds, buffer zones, 24–48 hour freeze windows, escalation times, OEE targets, overtime examples and economic thresholds are illustrative, not universal. Labor/union rules, safety requirements, regulated process qualifications and customer contracts are plant- and jurisdiction-specific. A heuristic schedule is not authority to change a live MES/ERP plan.
- **Company OS decision:** Not applicable to the current AI Company OS product. Do not import the numerical thresholds or make real production schedule changes. Any future manufacturing workflow needs plant-specific data, validated constraints, safety/union/customer rules and management approval.

### 7. python-testing — Defer as Python-specific; adapt layered and deterministic testing
- **Provenance:** ECC-origin.
- **Scope:** 826-line pytest guide for TDD, fixtures, scopes, parametrization, markers, mocking, async tests, exceptions, temp files, API/database tests and coverage.
- **Useful principles:** Use isolated fixtures and teardown; test boundary/exception paths; parametrize edge cases; use async-aware clients and explicitly run lifespan when required; use tmp_path for file isolation; avoid shared mutable test state.
- **Limitations:** Generic 80%/100% coverage targets are not universal gates. Some examples make live HTTP calls under integration tests; these need explicit network/target isolation. Session/module-scoped fixtures can leak state. SQLite in-memory tests do not prove PostgreSQL locking/RLS/transaction behavior. The example email checks are illustrative, not robust validation.
- **Company OS decision:** Keep pytest tooling off-stack unless a Python service is introduced. Adapt fixture isolation, property/edge-case coverage and explicit integration-test boundaries to the existing TypeScript/Postgres test setup. Never let a generic percentage replace risk-based QA.

### 8. pytorch-patterns — Defer as ML-specific; adapt reproducibility and evaluation controls
- **Provenance:** ECC-origin.
- **Scope:** 398-line PyTorch guide for device-agnostic models, random seeds, tensor shapes, training/validation loops, datasets, DataLoader, checkpoints, AMP, gradient checkpointing and torch.compile.
- **Useful principles:** Record seeds and environment; document tensor shapes; distinguish train/eval mode; checkpoint optimizer and model state; use safe checkpoint loading where supported; profile before optimizing; preserve dataset/model/version provenance.
- **Limitations:** Exact APIs depend on PyTorch/CUDA version and hardware. Deterministic settings may reduce performance and do not guarantee cross-hardware reproducibility. The sample validation loop divides by dataloader length and sample count without guarding empty inputs. DataLoader worker counts/pinned memory are workload-specific. A checkpoint may still contain untrusted serialized data or omit RNG/scheduler/scaler state needed for exact resume.
- **Company OS decision:** Not a current product capability. No PyTorch install/training. If future agent/model training is approved, require dataset lineage, split/leakage checks, full training-state checkpoints, eval slices, hardware/runtime record, cost limits and rollback/promotion evidence.

## Cross-cutting conclusions

1. **Informational signals must not become execution authority.** Market prices and external research remain read-only evidence, not trade instructions.
2. **Product diagnosis needs real customer evidence.** Code artifacts alone cannot establish retention, revenue or product-market fit.
3. **Release readiness is evidence-bounded.** Scores summarize risk; they do not prove deployment, compliance or operational recovery.
4. **Database behavior must match the actual stack.** Prisma patterns cannot be applied without version and repository evidence.
5. **Production decisions are domain- and jurisdiction-specific.** Manufacturing thresholds and labor rules must not be generalized.
6. **Test coverage is not test adequacy.** Isolation, real database semantics, failure recovery and critical authorization paths matter more than a single percentage.
7. **ML reproducibility requires complete provenance.** Seeds alone are insufficient; datasets, versions, splits, hardware, optimizer/scaler/RNG state and evaluation must be recorded.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No prediction market, venue account, portfolio, API key, Prisma database, manufacturing plant, ERP/MES system, Python service, PyTorch model or GPU was accessed.
- No trade, schedule change, migration, database write, training job, package install or deployment was performed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 38: 298/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 306/328.**
- **Remaining: 22/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
