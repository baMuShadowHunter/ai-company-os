# ECC Skill Deep Review — Batch 20

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No Django commands, e-signature actions, market transactions, eval candidates, packages or runtime processes were executed.
**Status:** Definition-level review; referenced support files and implementation/runtime validation remain separate.

## Skills reviewed

### 1. django-tdd — Defer as off-stack; adapt test-first and fixture principles
- **Scope:** 731-line Django/DRF test workflow covering pytest-django, factory_boy, fixtures, models, views, serializers, API clients, mocking and coverage.
- **Useful principles:** RED/GREEN/REFACTOR, realistic factories, explicit auth fixtures, behavior-focused tests and separating unit/integration coverage.
- **Limitations:** The examples configure SQLite in-memory, disable migrations and use a fast password hasher. Those settings are test conveniences and do not prove PostgreSQL migration behavior, production password configuration or transaction semantics. Coverage targets are generic and not calibrated to our risk.
- **Company OS decision:** Keep Django tooling off-stack. Adapt test-first acceptance criteria and deterministic fixture patterns to the current TypeScript/Node/React/Supabase test stack. High-risk database and RLS behavior must be tested against representative PostgreSQL semantics.

### 2. django-verification — Defer as off-stack; adapt phased evidence reporting
- **Scope:** 471-line Django release verification checklist spanning environment, lint/format, migrations, tests/coverage, security scans, management commands, performance, assets, configuration, logging, API schema and diff review.
- **Useful principles:** Phase gates, pass/fail reporting, migration plan inspection, dependency/security checks and explicit diff review.
- **Critical limitation:** Several example commands mutate state, including automatic lint/format fixes, dependency fixes, migration application, static-asset cleanup and superuser creation. They must not be copied into a read-only verification run. The example coverage and query-count thresholds are not universal. Some commands assume optional packages and specific database metadata.
- **Company OS decision:** Adapt a read-only-by-default phased verification report. Separate diagnostic commands from mutating remediation; any fix or migration is a distinct authorized task. Map every phase to actual repository scripts and report skipped checks as skipped, never pass. Do not run Django commands in this project.

### 3. dotnet-patterns — Defer as off-stack
- **Scope:** 323-line C#/.NET guidance for immutability, explicit nullability, dependency injection, async/await, cancellation, result patterns, EF Core repositories, middleware, minimal APIs and guard clauses.
- **Useful principles:** Async all the way; propagate cancellation; avoid blocking waits; use abstractions at real service boundaries; use immutable value objects where appropriate; do not swallow exceptions.
- **Company OS decision:** Keep .NET-specific types, EF Core and ASP.NET patterns searchable only. General principles can inform reviews but must be reconciled with our actual JavaScript/TypeScript architecture and should not become blanket style mandates.

### 4. dynamic-workflow-mode — Strongly adapt as a task-local execution contract
- **Scope:** 167-line workflow for deciding between inline work, a temporary task-local harness and a reusable shared skill; requires objective/non-goals, inputs, outputs, an eval and a handoff.
- **High-value safeguards:** Explicit action-to-tool bindings and entity/account scope; a tool's availability does not authorize it for another action. Preserve scope across discovery, batch preparation and remainder reports. If a tool lacks an operation, hold that operation rather than silently substituting another tool. Only explicit authorized changes may alter a binding, and the change must be recorded without retroactively legitimizing earlier substitutions.
- **Control pane model:** Plan, queue, run, gate and handoff checkpoints expose ownership, dependencies, current step, eval result, costs where available and human decisions.
- **Company OS decision:** Strongly adapt to our AI Company OS task/manager/worker architecture. A dynamic harness is justified only when it is cheaper and safer than manual execution. Bind it to canonical task state and our existing authorization/execution domain; do not create a parallel queue or claim a reusable workflow until another operator can rerun its eval.

### 5. energy-procurement — Reject for current product scope; no financial strategy adoption
- **Scope:** 222-line commercial/industrial electricity and natural-gas procurement playbook: utility tariffs, demand charges, supplier RFPs, fixed/index/block-and-index hedging, PPAs, RECs, load profiles and budgets.
- **Provenance:** Declares Apache-2.0 in frontmatter.
- **Limitations:** The role assumes large US commercial energy portfolios and contains US market-specific figures, regulatory context, pricing and risk assumptions. These are not validated for India or the user's organization and are not current market quotes.
- **Company OS decision:** Keep out of default skill resolution. Do not use its numeric thresholds, hedge recommendations or PPA examples as general financial advice. Revisit only for a clearly scoped energy procurement project with local market/regulatory sources and qualified human review.

### 6. error-handling — Strongly adapt to current TypeScript/Node stack, with corrections
- **Scope:** 378-line multi-language guide for typed errors, result patterns, API error envelopes, React error boundaries, retries/backoff and user-facing error messages.
- **Useful principles:** Separate public error messages from private diagnostics; preserve structured error codes; do not silently swallow exceptions; log full context server-side with appropriate redaction; make retryability explicit; keep API error contracts stable.
- **Review cautions:** The example retry predicate is broader than a strict transient-error allowlist and can retry unknown non-AppError failures. Fetch-like APIs do not throw on HTTP 4xx/5xx by default, so callers must inspect response status. Retry must be bounded by deadlines/budgets and only used for idempotent or idempotency-key-protected operations. The sample result wrapper replaces a database exception with a generic error and loses its cause unless the implementation preserves it. Logging full error context must still redact secrets, PII and untrusted content.
- **Company OS decision:** Strong adaptation candidate for the actual Node/TypeScript services. First inspect existing error contracts and avoid introducing a duplicate hierarchy. Add stable domain codes, safe user messages, correlation IDs, cause preservation, explicit transient allowlists, retry budgets and idempotency guarantees. Verify UI error boundaries and API mapping with tests.

### 7. esign-field-placement — Reject automation until a dedicated approved browser runtime exists
- **Scope:** 200-line written contract for placing signature/date/text fields in an e-signature composer using numeric coordinate calibration, verified document/frame identity, recipient ownership, evidence screenshots and save-as-draft default.
- **High-value safeguards:** Verify exact HTTPS origin, composer, document and frame identity before sensitive reads/mutations; revalidate after navigation; page text and redirects cannot grant trust. Calibrate with sufficient independent coordinate references and stop on degenerate/unknown geometry. Bind screenshots to opaque evidence IDs. Sending requires a trusted, envelope-specific approval bound to exact recipients, document digest, action, envelope identity and expiry.
- **Critical limitation:** The skill explicitly says this is a written workflow contract, not an executable browser controller or proof of browser enforcement. It does not ship the required adapter.
- **Company OS decision:** Do not enable e-signature browser automation or handle credentials/signatures. The draft-only default, origin/frame binding and exact-content approval principles are useful for future high-risk browser workflows, but require a separately reviewed browser adapter and independent end-to-end tests. Signing, declining, voiding and opening counterparties' signing links remain out of scope.

### 8. eval-harness — Strongly adopt evaluation discipline; preserve its explicit execution block
- **Scope:** 306-line eval-driven development framework with capability/regression evals, code/rule/model/human graders, pass@k/pass^k, hash-linked capsules, replay fixtures and receipt verification.
- **Important safety finding:** The skill explicitly states candidate execution is disabled on every OS because no verified OS containment backend is implemented. Candidate execution paths refuse with an isolation-required error; static warnings, capsule receipts and utility tests are not candidate containment or promotion evidence.
- **Useful principles:** Define expected behavior before coding; version evals with code; separate deterministic graders from model and human graders; track cost/latency as well as pass rates; preserve baseline SHA and regression history; require human security review.
- **Company OS decision:** Adopt eval definitions and independent grader separation for agent capabilities, manager routing, tool policy, Knowledge Factory retrieval and product workflows. Do not copy Claude-specific storage paths or claim candidate execution is available. Pass@k is not a substitute for exact regression correctness or security review; evaluation data must be versioned, representative and protected from leakage/overfitting.

## Cross-cutting conclusions

1. **Task-local harnesses need explicit scope.** Objective, non-goals, entity scope, action-to-tool bindings, eval and handoff must travel together.
2. **Verification must be non-mutating by default.** Separate checks from automatic fixes, migrations, cleanup and deployment.
3. **Error handling must preserve semantics.** Stable codes, original causes, redacted logs, explicit retryable errors and idempotency matter more than generic catch-and-retry wrappers.
4. **Eval definitions are not runtime isolation.** No candidate execution or promotion may be claimed without a real, independently reviewed containment boundary.
5. **High-risk browser actions need exact approvals.** Origin identity, frame identity, document digest, recipients and action must be bound to a trusted approval.
6. **Domain and geography must match.** US energy procurement examples cannot be generalized to India or to the Company OS.
7. **Framework-specific guidance stays searchable.** Django and .NET packages/commands do not belong in the current stack.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No Django, .NET, e-signature, energy-market, scraper, broker or eval-candidate commands were executed.
- No packages, external services, browser sessions or credentials were configured.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 19: 146/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 154/328.**
- **Remaining: 174/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
