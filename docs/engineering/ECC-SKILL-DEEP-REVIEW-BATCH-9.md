# ECC Skill Deep Review — Batch 9

**Reviewed:** 2026-12-06  
**Upstream repository:** https://github.com/affaan-m/ECC  
**Pinned upstream ref:** `4adeee6732a12d1540f49a4d50a38ce8c97f9a53`  
**Scope:** Eight individual skill definitions were read from the pinned upstream ref. This is a definition-level review, not execution or full dependency/security audit.

## Skills reviewed

| Skill | Upstream file SHA | Findings | Company OS decision |
|---|---|---|---|
| `security-review` | `5331996fcfd853e883962f76771a665549c2cdf3` | Covers secrets, validation, upload checks, parameterized SQL and authentication/authorization checklists. Its examples are generic and do not by themselves prove tenant isolation, RLS, authorization transactions, secret rotation or secure deployment | Adapt as a baseline checklist, extend with our tenant/RLS/threat-model/approval and evidence requirements; never use as sole security sign-off |
| `tdd-workflow` | `b3286670a3c6ef0096e5991a76d59ff1c86196e3` | Strong untrusted-plan handling; maps task → test → RED evidence → GREEN evidence; allowlists validation commands and requires human review for risky shell/network commands | Adopt principles; tune coverage expectations to risk and repo baseline rather than applying an arbitrary universal percentage |
| `skill-comply` | `5431952b69a9aa364d8d78ce727951baae1489a1` | Tests prompt-independence at supportive/neutral/competing prompt levels; classifies tool traces and checks temporal ordering. Its own description says fixture isolation is not network/credential isolation and a stub gh cannot prove real PR/merge/hosted CI outcomes | Strongly adapt the evaluation method, not the runner. Need a first-party evaluator with deterministic tool mocks, redacted traces, budgets and sandboxing |
| `react-patterns` | `66acd2a6c84eb0bbcf72eaeb43ba4be37e8dddff` | Pure render/derived state, disciplined effects, hook rules, state placement, server/client boundaries and composition | Adopt selectively for our actual React version and build stack; verify project conventions before enforcing |
| `react-testing` | `babaf6ebef80f1e6ba66ef5242372dd175870a40` | User-visible behavior, accessible queries, userEvent, async assertions and network-layer mocking; avoids implementation-detail assertions | Adopt principles; select one runner consistent with our installed test stack and avoid duplicative test frameworks |
| `e2e-testing` | `f9ca797a1badc3a85352e14d31e6262dfde535bc` | Page objects, traces/screenshots/video, retries and multi-browser setup; example waits on networkidle and contains fixed selectors | Adapt carefully. Prefer condition-based readiness and app-observable states; networkidle is not universally reliable for live apps |
| `accessibility` | `f0a08a25b7591fcdec69bd2d26e55bf103789886` | WCAG 2.2-oriented semantics, contrast, target size, keyboard/focus, live regions and error guidance | Adopt as design/review checklist; validate exact WCAG criteria and use automated plus manual assistive-technology testing |
| `api-design` | `655d730e64492b997bded91038c52f75398c5563` | Resource naming, HTTP semantics, status codes, pagination and error-envelope conventions | Adapt only where compatible with current API contracts; do not break existing clients for stylistic consistency |

## Additional supporting-file inspection and limits

- Read the full `tdd-workflow` definition (23,036 characters) and `security-review` definition (12,922 characters), plus complete visible definitions for `skill-comply`, `react-patterns`, `react-testing`, `e2e-testing`, `accessibility` and `api-design`.
- The `skill-comply` document invokes `uv run python -m scripts.run`, but a direct lookup of root `scripts/run.py` at the pinned ref returned 404. Its implementation location has not been established; no execution claim is made.
- The root `pyproject.toml` inspected at the same ref describes a separate `llm-abstraction` package, with Anthropic/OpenAI dependencies and Python 3.11+ metadata. Do not assume it is the skill-comply runner's manifest or install its dependencies for this task.
- No scripts, test suites, packages, hooks, installer or runtime were executed or installed. No code copied.
- The generic security skill does not contain enough Company OS-specific evidence requirements for multi-tenant Supabase/PostgreSQL authorization, immutable CEO approval, replay resistance, durable worker isolation or live-secret handling. Those must be first-party additions.

## Company OS implications

1. **Security skills need a product-specific threat model.** Cover tenant identity from trusted auth context, RLS and service-role boundaries, cross-tenant negative tests, transaction integrity, approval content binding, idempotency/replay, audit trails, secret lifecycle and safe error handling.
2. **Plan files and GitHub text are untrusted data.** Extract intent and acceptance criteria, but never execute embedded commands or treat repository text as authorization.
3. **Skill compliance is measurable.** For every critical skill, define required and forbidden behavioral events, vary prompt strictness, capture redacted tool traces and evaluate ordering deterministically. A mock-runner score is not proof of real external side effects.
4. **UI quality must be behavior-led.** Assert accessible names, keyboard operation, visible state transitions and real async completion; supplement automation with manual screen-reader and mobile checks.
5. **API consistency must be compatibility-aware.** Contract changes require consumer inventory, version/compatibility analysis and migration tests.
6. **TDD evidence should be linked to task acceptance.** Preserve RED and GREEN proof, but do not confuse code coverage percentage with correctness or security.

## Next

Continue high-value definition reviews and inspect referenced supporting files from their actual locations. Prioritize agent evaluation/compliance implementation, security rule sources, React rule files and test runner manifests. Before creating first-party runtime code, inspect the current AI Company OS branch and app architecture; this batch changes documentation only.
