# ECC Skill Deep Review — Batch 21

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read from the pinned upstream tree. No media generation, billing access, device-model invocation, environment installation or browser presentation execution occurred.
**Status:** Definition-level review; referenced support files, dependencies and runtime validation remain separate.

## Skills reviewed

### 1. fal-ai-media — Defer provider integration; adapt cost/schema preflight
- **Scope:** 295-line media generation workflow for image, video and audio through a fal.ai MCP server and optional external audio APIs.
- **Useful principles:** The skill explicitly labels model IDs, pricing, parameters and MCP tool names as drift-prone; discover current model metadata before promising capability or cost. Estimate cost before expensive generation and verify asynchronous job status/cancellation.
- **Company OS decision:** Do not install the MCP server or configure provider credentials from this review. If media-provider integration is later required, use a reviewed connector, current schema, explicit spend budget, input/output retention policy and user approval. Provider availability and model naming must be checked at execution time.

### 2. fastapi-patterns — Defer as off-stack; adapt API-boundary principles
- **Scope:** 515-line FastAPI/Pydantic v2 guidance for app factories, schemas, dependency injection, async handlers, authentication, service layers and tests.
- **Useful principles:** Validate request/response schemas, centralize dependencies, scope database access, use bounded pagination, keep business logic out of route handlers and test transaction/error paths.
- **Limitations:** The app-factory example calls metadata table creation on startup and itself says production should use migrations. Example auth and ORM choices are not a complete tenant-isolation or authorization model.
- **Company OS decision:** Keep Python/FastAPI packages off the current Node/Express stack. Transfer only general API boundary and dependency-injection principles where they fit the existing code.

### 3. finance-billing-ops — Defer as finance domain; enforce evidence and human approval
- **Scope:** 129-line operator workflow joining live billing data, code-backed checkout/entitlement truth, competitor pricing and customer remediation.
- **Useful principles:** Separate live data from snapshots; distinguish revenue facts, customer impact, code-backed product truth and recommendations; do not claim per-seat billing unless the entitlement path enforces it; verify duplicate subscriptions rather than assuming duplicate value.
- **Company OS decision:** Not a current core capability. Any future billing analytics or operations must use explicitly connected provider data, identify snapshot timestamps, minimize PII, reconcile against actual code, and require human approval for refunds, cancellations, credits or pricing changes. No financial account was accessed and no billing action was taken.

### 4. flox-environments — Defer; do not introduce a new environment manager
- **Provenance:** Frontmatter identifies origin as Flox rather than ECC.
- **Scope:** 496-line guide to reproducible Nix-based development environments, manifest packages, hooks, services, cross-platform support and environment sharing.
- **Useful principles:** Pin reproducible toolchains, separate automatic idempotent setup from interactive commands, avoid absolute paths, keep secrets out of committed manifests and use project-scoped tooling.
- **Risks/boundaries:** Activation hooks execute code on every environment activation; package manifests and hooks are supply-chain and code-execution surfaces. A marker file alone may not prove dependencies are still correctly installed. The skill's package availability and Flox behavior are not independently verified here.
- **Company OS decision:** Do not install Flox or mutate the repository's toolchain. Consider only if actual system-level dependency/reproducibility problems justify it; first review package sources, hook contents, lock/pinning behavior, supported platforms and CI compatibility.

### 5. flutter-dart-code-review — Defer as off-stack; adapt review structure
- **Scope:** 437-line library-agnostic Flutter/Dart review checklist covering project health, Dart language pitfalls, widgets, state management, performance, accessibility, security and tests.
- **Useful principles:** Review state ownership, impossible state combinations, lifecycle cleanup, async context safety, dependency injection, keyboard/screen-reader behavior and test layering.
- **Company OS decision:** Keep Flutter-specific rules searchable only. The general checklist structure may inform our React review, but Dart-specific rules, line-count heuristics and framework conventions must not be applied to React/TypeScript code.

### 6. foundation-models-on-device — Defer as Apple-platform-specific; retain privacy/availability lessons
- **Scope:** 244-line guide to Apple's FoundationModels framework on iOS 26+, including device availability, sessions, structured generation, tool calling and snapshot streaming.
- **Useful principles:** Check runtime/model availability before use; represent structured outputs with explicit schemas; handle unavailable/not-ready states; enforce single-session concurrency; distinguish partial streamed output from a completed result.
- **Company OS decision:** Keep Swift/iOS APIs off-stack. Do not assume the user's device or the Company OS runtime supports Apple FoundationModels. Privacy and offline execution are potential product options only after platform eligibility, data boundaries and model behavior are verified.

### 7. frontend-a11y — Strongly adapt for React UI/UX QA; preserve provenance
- **Provenance:** Frontmatter marks this 444-line skill as community-origin.
- **Scope:** React/Next.js accessibility patterns for labels, errors, semantic HTML, ARIA, keyboard navigation, focus management, screen readers and modal/dropdown behavior.
- **Useful principles:** Prefer native semantic controls; connect labels and validation messages; expose invalid/expanded/status states correctly; ensure keyboard operation; use ARIA only when native semantics are insufficient.
- **Company OS decision:** Strong adoption candidate for UI implementation and browser QA. Adapt to the actual component library and avoid blindly copying the sample custom dropdown: production widgets need correct focus management, roving focus/active descendant semantics, escape/selection behavior and automated accessibility tests. Do not treat an a11y lint pass as full assistive-technology validation.

### 8. frontend-slides — Adapt for requested presentation artifacts; supporting preset file still pending
- **Scope:** 192-line HTML presentation workflow covering new decks, PPT conversion, visual style discovery, viewport-fit constraints, responsive layouts, keyboard/touch navigation, reduced motion and browser validation.
- **Useful principles:** Respect an explicit slide count; start from audience/purpose/content; validate at multiple viewport sizes; split content instead of shrinking text; include semantic structure, keyboard navigation and reduced-motion support.
- **Limitations:** It requires reading STYLE_PRESETS.md for its CSS base and density rules; that supporting file was not inspected in this batch. Its example use of 100vh/100dvh and no-scroll viewport slides is not automatically correct for every device/browser/content format.
- **Company OS decision:** Adapt the content-first and responsive QA workflow when a user explicitly requests an HTML presentation. Inspect the actual preset guide and target environment before using its implementation rules. Do not force HTML slides when the user asks for PowerPoint or another editable format.

## Cross-cutting conclusions

1. **Provider integrations are volatile.** Verify current model IDs, schemas, cost and tool availability before promising or executing media generation.
2. **Financial truth requires source separation.** Billing snapshots, live transactions, customer impact and code-backed entitlements are different evidence classes.
3. **Toolchain changes are security-sensitive.** Package managers, environment manifests and activation hooks can execute code and need supply-chain review.
4. **Accessibility must be behavior-tested.** Semantic controls, keyboard paths, focus handling and screen-reader announcements need actual UI verification, not only lint.
5. **Presentation quality is a content and viewport problem.** Honor explicit output format/count, preserve readability and validate the actual target sizes.
6. **Platform eligibility is not assumed.** Apple on-device model APIs are conditional capabilities, not universal runtime services.
7. **Off-stack skills stay searchable.** FastAPI, Flutter, Swift and Flox must not silently alter the current stack.

## Provenance and execution boundary

- Eight skill definitions were read from the pinned upstream commit.
- No fal.ai or billing provider was connected; no model generation, payment/refund, social action, Flox install, Flutter build, iOS model call or browser slide test was run.
- No ECC source code or skill text was copied into product code.
- No product source code, database, credentials, external account, production configuration or deployment was changed by this review.

## Progress

- Previous verified checkpoint after Batch 20: 154/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 162/328.**
- **Remaining: 166/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
