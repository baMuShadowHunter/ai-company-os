# ECC Skill Deep Review — Batch 35

**Reviewed:** 2026-12-06
**Upstream:** https://github.com/affaan-m/ECC
**Pinned upstream ref:** 4adeee6732a12d1540f49a4d50a38ce8c97f9a53
**Scope:** Eight complete skill definitions read. No Terraform plan/apply, private coding-agent log, UI canvas server, TinyStruct application, Swift project or external service was run or modified.
**Status:** Definition-level review; referenced scripts, CLI packages, templates, dependencies and external framework source remain separate.

## Skills reviewed

### 1. swift-protocol-di-testing — Defer as Swift-specific; adapt focused boundary injection
- **Provenance:** ECC-origin.
- **Scope:** 192-line protocol-based dependency injection patterns for filesystem, iCloud, network and API boundaries, with default implementations, mocks, Sendable and Swift Testing.
- **Useful principles:** Use small single-purpose protocols for real external boundaries; make failure modes injectable; keep tests deterministic; use Sendable when values cross actor boundaries; avoid mocking internal code with no external dependency.
- **Limitations:** Example MockFileAccessor is marked unchecked Sendable while exposing mutable dictionaries and error properties without synchronization. It is safe only under controlled test access, not as a general concurrent mock. Default parameters can also hide real I/O in tests if callers forget to inject fakes.
- **Company OS decision:** Not a Swift implementation target. Adapt the boundary-injection and failure-simulation principles to Node interfaces and test doubles where they materially improve testability. Do not copy the unsafe concurrent mock as a reusable pattern.

### 2. swiftui-patterns — Defer as Apple UI-specific; adapt state ownership and lifecycle principles
- **Provenance:** ECC-origin.
- **Scope:** 260-line SwiftUI guide for Observable, state wrappers, environment injection, composition, NavigationStack, lazy lists, task lifecycle, stable IDs, previews and performance.
- **Useful principles:** Choose the narrowest state owner; extract focused views; keep I/O out of view body; use task lifecycle cancellation; use stable IDs; avoid expensive rendering effects in long lists; preview empty and populated states.
- **Limitations:** Observable and environment APIs require compatible Apple SDKs. A try-optional fetch in the sample converts errors into empty data, potentially conflating failure with a genuine empty state. Task cancellation does not automatically undo side effects already committed by a request.
- **Company OS decision:** Not a current web UI implementation target. Adapt explicit loading/error/empty state distinctions and state ownership to React. Do not copy SwiftUI property wrappers or assume task cancellation provides write rollback.

### 3. terraform-patterns — Strongly adapt approval and state-safety concepts; no infrastructure mutation
- **Provenance:** ECC-origin.
- **Scope:** 484-line Terraform/OpenTofu guide for environment/state separation, provider pinning, encrypted remote state, typed variables, secrets, resources, modules, moved/import, saved plan/apply, CI and drift debugging.
- **Useful principles:** Separate state by environment and blast radius; pin providers/modules and commit lock files; treat state as sensitive; use remote locking/versioning; prefer stable for_each keys; protect stateful resources; use moved/import for refactors; review a saved plan and apply that exact plan; separate read-only plan role from apply authority.
- **Critical limitations:** AWS examples are not provider-neutral in detail. Secret data sources still place values in state. TF_LOG may contain secrets. State unlock/refresh/import/target operations require context and can affect shared infrastructure. A plan is a proposed action set, not permission to apply.
- **Company OS decision:** Strong adoption candidate for future infrastructure workflows and approval binding. Never run apply/destroy or alter remote state without exact target, saved-plan digest, risk summary and explicit human approval. No Terraform or cloud infrastructure was accessed.

### 4. test-collaboration — Strongly adapt as the canonical test-evidence registry model
- **Provenance:** No origin field declared in the definition.
- **Scope:** 171-line governance workflow for test asset inventory, stable TEST-IDs, bug-to-regression protection, contract/provider/consumer/integration evidence, coverage review and delivery closeout.
- **Useful principles:** Keep the registry focused on why a behavior must be tested and where evidence lives; test code remains the executable fact. Link back to canonical success criteria instead of duplicating them. Require reproduction-shaped regression tests or an explicit manual exit. Distinguish contract, consumer, provider and real integration evidence. Mark unverified when commands/evidence/coverage are missing.
- **Limitations:** Example TESTS.md/governance map locations are project-specific. The skill says v1 uses the current session and does not require a dedicated agent or generator. Inventory counts and green CI alone are not proof. The workflow itself is not a test runner or test authorization system.
- **Company OS decision:** Strong adoption candidate for the Company's QA evidence model. First inspect the repository for an existing test registry and canonical governance maps; avoid a duplicate registry. Map TEST-IDs to Specs/Issues, regression records and execution evidence; preserve the user's approval boundary for writes.

### 5. tinystruct-patterns — Reject for current stack; notable framework-specific security observations
- **Provenance:** ECC-origin; upstream version declared as tinystruct 1.7.37.
- **Scope:** 451-line Java framework guide covering dispatcher generation, CLI/HTTP action routing, Builder/Builders JSON, database persistence, file uploads, MCP tools, configuration, logging and static-file serving.
- **Useful principles:** Keep transport-neutral business logic separate from HTTP context; explicitly constrain sensitive actions by transport; validate MCP arguments; use dedicated public static asset roots; preserve platform-specific launchers and test both CLI and HTTP modes.
- **Critical limitations:** The guide warns that MCP tool return values are fed into model context and must not blindly include caller-controlled instructions; however, validating only length/character set is not a complete prompt-injection defense. The pinned 1.7.37 static-file implementation is described as vulnerable to configured symlink roots exposing project/ancestor files before a later project-root check. The dispatcher may generate files and Maven wrapper artifacts implicitly. Several examples configure H2 and expose database details; production settings require independent review. The referenced implementation line range was not independently fetched in this definition pass.
- **Company OS decision:** Keep TinyStruct off-stack. Preserve the general MCP untrusted-output boundary and static-file root containment lessons. Do not use the framework's MCP, static server, database auto-create or dispatcher without a separate version-specific source/security audit.

### 6. token-budget-advisor — Reject as an automatic response interceptor; retain optional user-controlled depth preference
- **Provenance:** Community-origin.
- **Scope:** 123-line heuristic prompt/response token estimate and 25/50/75/100% depth-choice workflow.
- **Useful principles:** Honor a depth preference already stated in the session; do not interrupt trivial answers; distinguish auth/payment tokens from LLM token budgeting; use concise/detailed modes when explicitly requested.
- **Critical limitations:** It uses no real tokenizer; its claimed 85–90% accuracy is not evidenced and its ±15% disclaimer is itself an unverified estimate. Multipliers can produce impossible output budgets and do not account for system/context/tool tokens or model-specific output limits. Asking a choice before every response adds friction.
- **Company OS decision:** Do not implement as a mandatory intercept or present estimates as measured. Preserve user-selected verbosity/depth preferences silently and allow explicit short/detailed requests.

### 7. token-card — Reject automatic execution; sensitive local telemetry and package execution
- **Provenance:** Community-origin.
- **Scope:** 122-line workflow using a pinned npm CLI to read local Claude Code, Codex, Gemini CLI and OpenCode session logs and write a shareable SVG usage card.
- **Useful principles:** Pin package versions; inspect package integrity; distinguish local report generation from public leaderboard publication; honor dry-run without writing config; do not modify README unless asked.
- **Critical limitations:** The tool reads local coding-agent session logs, which may reveal usage patterns and metadata. First run downloads and executes remote npm code. Package integrity lookup alone does not prove package safety. The claim that sync sends nothing is a skill assertion, not independently verified here. Public leaderboard publishing is a separate external action.
- **Company OS decision:** No tokenchit installation, npx execution, log access, SVG generation or publication. If ever requested, inspect the exact package artifact/source and its file/network behavior before reading private logs; obtain explicit approval for the first download and local data access.

### 8. ui-canvas — Defer; host-specific visual preview tool, not a production UI implementation
- **Provenance:** ECC-origin.
- **Scope:** 235-line local HTML preview/edit loop using an external CLI and loopback server, with human edits, chat feedback, viewport testing, export snapshots and manual porting into production components.
- **Useful principles:** Preview before committing visual changes; read real design tokens; test exact mobile/desktop viewport sizes; distinguish chat requests from submitted edits; preserve edit-batch IDs; port final design into accessible, responsive production code; keep preview artifacts out of commits.
- **Critical limitations:** Requires an external CLI/package or plugin and a detached local server. The workflow assumes a compatible browser canvas/harness and exact export path. Exported HTML is untrusted input and must be reviewed before porting. The UI canvas is not the real application and cannot prove production behavior, accessibility or data integration.
- **Company OS decision:** Do not install or launch the UI Canvas tool. Its approve-before-build principle is useful for visual QA, but our existing preview/browser QA approach and actual product runtime remain authoritative. Do not treat exported mockup as production code.

## Cross-cutting conclusions

1. Approval must bind to exact infrastructure intent. A reviewed Terraform plan is a proposal; approval must identify the exact saved plan and target.
2. Test registries should index evidence, not duplicate requirements. Stable IDs connect original success criteria to executable tests and delivery records.
3. Tool outputs can become prompt inputs. MCP results, logs, exported HTML and external content must remain untrusted and bounded.
4. Static-file roots and file uploads are security boundaries. Normalize and resolve paths safely; do not trust symlinked roots or declared MIME types.
5. Local telemetry is still sensitive data. Package download/execute and private log access need explicit approval and independent package review.
6. Preview artifacts are not production proof. Human visual edits must be ported, tested and reviewed in the real application.
7. Response depth should follow user intent. Avoid forced token estimates and unnecessary pre-answer questionnaires.

## Provenance and execution boundary

- Eight complete skill definitions were read from the pinned upstream commit.
- No Terraform plan/apply/destroy, state operation, cloud API, tokenchit CLI, private session log, UI Canvas server, npm install, Swift project or TinyStruct app was run.
- No private log, account, credential, production infrastructure, database, source code or deployment was changed.
- No ECC source code or skill text was copied into product code.

## Progress

- Previous verified checkpoint after Batch 34: 266/328 definitions.
- This batch: 8 additional definitions.
- **Cumulative individual definition review: 274/328.**
- **Remaining: 54/328.**
- This is definition review only. Supporting references/scripts/tests, dependency/license review, hooks, agents, commands, adapters, activation/runtime tests and first-party implementation remain separate work.
