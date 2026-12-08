# AI Company OS — implementation progress and delivery roadmap v1

> **Verified update — 2026-12-08:** Repository-wide review now distinguishes the current `dev` product baseline from unmerged feature branches. The `dev` branch at `efc4b04dd495950a49e55895a3bf7dae8008c967` contains 291 tracked files, including the React Founder workspace, authenticated project/task API slices, Supabase identity foundations, PostgreSQL repositories/migrations and isolated proofs. The local Founder workspace remains browser-local; the authenticated cloud inventory is read-only. PRs #1/#5/#7/#9/#14 add the import/plan/approval chain on stacked, unmerged branches. Exact-head CI for PR #9 (#47638576853) and PR #14 (#47998927691) passed, but all open PRs remain draft with zero submitted reviews. No end-to-end AI worker, evidence/independent-review workflow, connected Knowledge Factory or production deployment is established.

- Snapshot date: 2026-12-08
- Active engineering baseline: `dev` — `efc4b04dd495950a49e55895a3bf7dae8008c967`
- Default branch: `main` — `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`
- Product owner: Founder / CEO
- Product mode: owner-operated personal Company OS
- Status: living delivery baseline; proposals, merged code, unmerged PRs, isolated CI proofs and production operation must be reported separately
- Canonical project-wide handoff: [Engineering Master Record](../engineering/PROJECT-STATUS.md) on the documentation PR branch

## React frontend migration — first slice

- A React + TypeScript + Vite workspace is introduced at `/app/`; the legacy UI remains at `/`.
- The React slice covers Overview, Today, Projects, Tasks, AI Workforce, CEO Decisions and Plans & Reviews, including searchable/filterable project/task lists, daily brief export, project/task editing, guarded task status changes, role charter editing, decision outcomes and manager planning briefs.
- Project and task creation/editing use the existing `company-os.local.v1` browser key. Task capture requires a deliverable, acceptance criteria and evidence requirement; planning approval creates unassigned task drafts that still need a complete task contract.
- Import/export retains `company-os-backup-v1`; restore validates the selected backup and previews record counts before an explicit replacement confirmation. A safety backup is downloaded before writing the restore.
- The React local workspace remains browser-local. An optional authenticated panel reads a separate paginated cloud inventory and produces a read-only migration classification; it does not synchronize or write local/cloud records.
- Production frontend build is now a CI requirement. See `docs/product/frontend-migration-progress.md` and ADR 0014.

## Current technology baseline

- **Frontend now:** React 19 + TypeScript + Vite at `/app/`, with the legacy HTML/CSS/vanilla-JS workspace retained at `/`. The React pilot has the seven Founder views, localStorage persistence, CRUD flows, filters, task-contract gates, planning/decision workflows, daily brief export and backup import/export. Seven Chromium browser tests now cover navigation, project/task persistence, backup restore safety, mobile layout, workforce charter creation, CEO decision approval and manager-plan approval boundaries. Automated axe checks pass on all seven primary views in CI run #266.
- **Frontend direction:** React + TypeScript + Vite is implemented for the first Founder workspace slice under ADR 0013/0014. The legacy UI remains at `/` during migration; React is the active pilot, with browser verification documented in [ADR 0015](../architecture/decisions/0015-browser-interaction-and-accessibility-verification.md).
- **Backend:** Node.js 26+, strict TypeScript 5.9, Fastify 5.
- **Database/auth:** Supabase PostgreSQL 17 and Supabase Auth. The React app now has optional Supabase password sign-in, session restoration, bearer-token API calls, active organization discovery and verified organization context. CI tests mock the Supabase network and PostgreSQL adapter; live account/database verification still requires the local restricted `DATABASE_URL`.
- **AI:** Gemini Developer API role-design adapter exists. A consumer Gemini subscription does not itself configure a server API key or prove live API access.
- **Current cloud API slice:** authenticated project/task create, get, transition and collection listing endpoints exist in the backend composition. The React UI can sign in, verify membership, and read a complete paginated cloud project/task inventory (up to 5,000 of each) using authenticated GET requests. It can classify local records against that snapshot in a read-only preview. It does not write cloud data or synchronize local records.
- **Task listing SQL:** GitHub Actions exposed a remaining bind-parameter defect in the task collection query: the generated `LIMIT`/`OFFSET` positions were numeric literals rather than `$n` placeholders. The query now emits parameter placeholders based on whether the optional project filter is present. PostgreSQL integration tests exercise both filtered and unfiltered listing; the correction is verified by successful PostgreSQL integration tests in GitHub Actions run #47336539069.

## 1. Executive status

**The product direction and important local, backend and database foundations are implemented, but the complete AI Company OS is not yet a connected, end-to-end MVP.**

The repository contains three different maturity levels which must not be conflated:

1. **Working local product surface:** a Founder workspace for projects, tasks, workforce profiles, Today/overview, planning, decisions and backups. The workspace's canonical data is still stored in browser local storage.
2. **Backend and database foundations:** authenticated project/task API slices, Supabase identity-context verification, domain/application services, PostgreSQL repositories/migrations, and isolated tenant/authorization/browser proofs exist. These are meaningful foundations, not proof of production operation or a complete policy-controlled application.
3. **Architecture and research:** execution runtime, orchestration, Knowledge Factory, long-term memory, connector and organizational operating-model designs are documented. Proposed contracts are not implemented capabilities.

No AI employee currently completes the full product loop by receiving a CEO goal, planning with authorized company context, delegating to an assigned specialist, executing through a bounded worker, submitting verifiable artifacts, receiving independent QA and reporting the result to the CEO. The work is not yet an end-to-end autonomous company workflow.

## 2. Verified repository baseline

| Item | Verified state |
|---|---|
| Repository | `baMuShadowHunter/ai-company-os` |
| Default branch | `main` — `478f1452f121252d2519d3e7aa63d0b8bd2fee5e` |
| Active engineering branch | `dev` — `efc4b04dd495950a49e55895a3bf7dae8008c967` |
| `dev` tree | 291 tracked files; recursive tree was not truncated |
| Current stack | React 19, TypeScript 5.9, Vite, Node.js 26+, Fastify 5, Supabase PostgreSQL 17, Supabase Auth |
| Frontend persistence | Browser local storage for the Founder workspace; cloud inventory is a separate read-only view |
| Backend/API | Authenticated project/task create, get, transition and collection-listing slices are documented in the current `dev` README |
| AI execution | Not implemented end to end |
| Knowledge Factory | Architecture/research only; no connected ingestion/retrieval service |
| Production operation | No production deployment or live migration/write established |

The default-branch README is stale: it still describes the repository as initially empty and says implementation choices are not finalized. The substantive codebase and active operating instructions are on `dev`. GitHub also reports `dev` as unprotected with no required status-check contexts. The live PR register and merge dependencies are maintained in the [Engineering Master Record](../engineering/PROJECT-STATUS.md).

Eight PRs are currently open, all draft/unmerged and with zero submitted review records: #1, #3, #4, #5, #7, #9, #12 and #14. PR #9's configured CI run #47638576853 and PR #14's configured CI run #47998927691 passed on their exact heads. These are isolated CI results, not independent review, production acceptance or authorization to merge. PR #13 and #15 were temporary CI-only PRs and are closed unmerged.

CI success means only that the configured checks passed for the exact commit. It does not mean the full product is production-ready.

## 3. What is implemented today

### 3.1 Product definition and operating model

- Owner-operated personal Company OS scope, rather than assuming a public multi-tenant SaaS.
- Portfolio spanning existing products, new products, internal initiatives, research, marketing/growth, content/editing and operations.
- CEO control, configurable executive/manager/specialist/reviewer responsibilities.
- Core lifecycle: capture → understand → plan → approve → execute → verify → report → learn.
- Human approval boundaries and evidence-backed completion principles.
- Separate business workflow authority from agent graph execution.
- Hybrid Knowledge Factory direction: central historical knowledge plus live reads from authoritative systems.

### 3.2 Local founder workspace

- Portfolio/project creation and editing.
- Task creation, editing, assignment fields, status and priority tracking.
- Workforce role profiles, reporting lines and professional role-charter fields.
- Role-charter completeness visibility.
- Founder-authored planning briefs with manual approval/rejection and task creation.
- CEO decision register with manual rationale and outcome.
- JSON export/import and local browser persistence.
- Task contracts requiring expected deliverable, acceptance criteria and evidence requirements for tasks created/edited through the form.
- Compatibility marker for older tasks without task contracts.
- Company-wide portfolio attention snapshot and pending CEO decision inbox.
- Project detail view showing existing project fields, linked local tasks, deterministic work-health counts and related planning briefs.

**Limit:** this is a local UI prototype. It does not invoke AI managers, enforce authorization, persist to the backend or verify submitted evidence. A contract marked complete means its fields are present, not that work is complete.

### 3.3 Backend/domain and database foundations

- Fastify health/readiness API foundation.
- Organization identity-context contracts and fail-closed context guard.
- Project domain, project application service and PostgreSQL repository prototype with integration tests.
- Task domain state machine plus `TaskService` and `PostgresTaskRepository` prototypes, with focused unit and PostgreSQL integration tests.
- Task repository proof covers tenant-scoped create/read, compare-and-swap update, membership/project validation and rollback for invalid acceptance-criteria replacement.
- Approval-request domain core.
- Execution-attempt and TaskExecutionRun domain cores with attempt/generation and retry-budget rules.
- Worker identity/authorization domain prototypes.
- PostgreSQL tenant transaction helper and proofs for principal/tenant relationships, identity membership lookup, WorkerInstance alternative model and authorization transactions.
- Strict TypeScript and automated unit/integration proof workflows.

**Limit:** authenticated project/task API slices now exist, but the local Founder workspace still uses browser-local storage as its canonical store and the cloud panel is read-only. Live Supabase sign-in and database reads have not been verified in the recorded evidence. The authorization evaluator is not yet a complete production policy service across every action. Durable audit/outbox integration, full UI/API state mapping, the production task lifecycle and live target-environment acceptance remain incomplete. Review submission/decisions are intentionally gated until evidence registration/verification and independent-review authorization are implemented.

### 3.4 Research and architecture

- Open-source landscape and source-code audits.
- Platform stack and orchestration comparisons.
- Identity, worker credentials, execution boundaries and recovery research.
- Loop Engineering, agent graph, business dependency graph and knowledge/context graph distinctions.
- Knowledge Factory storage, connectors, provenance, ACL and freshness contracts.
- Threat model, authorization matrix, RLS and audit/outbox contracts.

**Limit:** architecture records and ADRs marked proposed are decisions to validate, not deployed infrastructure or selected production dependencies.

## 4. Does the implementation follow the original vision?

The product direction still matches the intended model:

**CEO / Founder → AI executives → department managers → specialist employees → evidence-backed deliverables → independent review → manager report → CEO decisions.**

It also retains the other core requirements:
- one OS for existing products and products built from scratch;
- engineering, research, design, marketing, content/editing, finance and operations;
- reusable role charters rather than shallow AI personas;
- persistent company and project knowledge with source provenance;
- Loop Engineering for bounded observe/decide/act/verify/replan cycles;
- Graph Engineering for agent coordination and business dependencies;
- explicit human approval for consequential actions;
- secure integrations and auditable external actions.

**But only the foundations and prototypes are present. The full operating flow is not yet executable end to end.** In particular, no real AI manager currently receives a CEO request, constructs a plan from company knowledge, delegates to running specialist agents, gathers artifacts, obtains independent review and submits a verified report.

## 5. Delivery roadmap and completion gates

Build one end-to-end vertical slice first, then generalize it. Do not build every department, integration or visual-office feature before the shared lifecycle works.

### Phase 0 — Product baseline and traceability

**Status: substantially documented; this roadmap adds the consolidated progress ledger.**

Exit criteria:
- Original product promise and non-goals are explicit.
- Every major capability has an implementation status and evidence.
- Proposed architecture is distinguishable from working code.
- A single vertical slice and its acceptance gates are identified.

### Phase 1 — Secure control-plane foundation

**Status: partially implemented; the API/identity foundation exists, while live verification and complete control-plane integration remain open.**

Remaining work:
- Verify real Supabase sign-in, session refresh/revocation, membership and restricted database access in a controlled staging environment.
- Complete a server-side authorization evaluator for every project/task/workforce/approval command; identity verification and a seeded CEO permission are not a complete policy system.
- Define and test explicit mappings between the browser-local project/task status vocabulary and backend domain states before synchronizing records.
- Complete transaction boundaries that atomically persist aggregate state, audit events and outbox records.
- Exercise the authenticated project/task create/read/update/transition/listing routes against a configured staging database, including authorization-denial, cross-tenant, concurrency and rollback cases.
- Connect the Founder UI to the API only after data ownership, migration, conflict and recovery behavior are defined; keep the current cloud snapshot read-only until then.
- Preserve the workspace-import preview/approval/ledger boundary; live executor provisioning and target writes require separate review and explicit approval.

Exit gate:
- A real signed-in owner can create/read/update a project and task through the API in staging.
- Tenant context is derived from verified server-side identity/membership, not trusted request input.
- Unauthorized and cross-tenant access is denied across all relevant operations.
- Task/project changes, history and outbox records are durable and transactionally consistent.
- The UI's canonical persistence path and recovery behavior are explicit and tested; no local records are silently overwritten or automatically synchronized.

### Phase 2 — Work lifecycle, evidence and review

**Status: task domain/application/PostgreSQL foundations exist. CEO plan decisions, approved-plan-to-Draft conversion and separate high-risk readiness approval are implemented on open stacked PR branches (#5/#7/#9/#14), but these branches are not merged; evidence/review and complete end-to-end integration remain incomplete.**

Remaining work:
- Align the task contract across UI and backend: expected deliverable, acceptance criteria, evidence policy, owner, scope and dependencies.
- Define typed task dependency edges; current task blocker records are not a durable task-to-task dependency graph.
- Define project milestone fields, task relationships and completion semantics before implementing milestone persistence.
- Persist task transitions with expected-version checks and immutable history.
- Implement artifact/evidence registration, storage references, hashes/provenance and access checks.
- Verify evidence against every acceptance criterion before review.
- Enforce independent reviewer eligibility and separation from the submitter.
- Implement changes-requested/rework, reopen, cancellation and manual/non-agent work semantics.
- Build review queue, reviewer checklist and manager closeout report.

Exit gate:
- A human can run a non-AI task from draft through assignment, evidence submission, independent review and completion.
- A task cannot be marked verified/completed by a status dropdown or unsupported self-report.
- Every completed task has a review outcome and retrievable evidence.

### Phase 3 — AI workforce identity and manager-led orchestration

**Status: role definitions and architecture research exist; runtime not implemented.**

Remaining work:
- Turn role charters into versioned, executable role specifications.
- Define durable AI employee identity separately from temporary runtime worker identity.
- Add skill/tool manifests, knowledge scopes, model/provider policy, budget and decision rights.
- Implement manager intake, clarification, context gathering, plan generation and task decomposition.
- Persist manager plans, dependencies, delegation records and approval requirements.
- Implement bounded specialist assignment and manager quality review.
- Maintain task/run/attempt state independently from agent graph/checkpoint state.

Exit gate:
- A CEO request can be converted into a manager-owned plan.
- The manager proposes scoped specialist tasks with deliverables, acceptance criteria, dependencies, estimates, risks and permissions.
- Founder approval is required at configured gates.
- Every specialist output is traceable to a task, role version, execution run and evidence package.
- No model can expand its own permissions or mark its own output independently approved.

### Phase 4 — Safe execution runtime and Loop Engineering

**Status: contracts, domain prototypes and source research exist; runtime/broker not implemented.**

Remaining work:
- Select the smallest suitable orchestration/runtime combination after a representative proof-of-concept.
- Implement isolated worker execution, short-lived credentials and a capability/action broker.
- Add step/time/token/tool/cost budgets, cancellation and timeouts.
- Implement attempt leases, generation fencing, duplicate delivery protection and crash recovery.
- Capture tool requests, receipts, state deltas, logs and artifacts.
- Enforce idempotency and reconciliation for external side effects.
- Add replay/restart, stale-worker, duplicate-event and permission-revocation tests.

Exit gate:
- A bounded task can be executed by an isolated worker and safely resumed after interruption.
- Stale or revoked workers cannot perform actions.
- Every external action is re-authorized at action time and has a durable receipt.
- Loops stop on verified success, budget exhaustion, policy denial, repeated failure or escalation—not on model self-confidence.

### Phase 5 — Hybrid Knowledge Factory and Memory Engineering

**Status: architecture and research only; implementation not started.**

Remaining work:
- Implement source registry, connector installation/scopes and canonical source-object/version records.
- Add ingestion runs, checkpoints, incremental sync, deletion/revocation handling and provenance.
- Add permission-aware retrieval, source citations and freshness metadata.
- Separate company, department, project, task and private working-memory scopes.
- Implement live read-only adapters for volatile status from source-of-truth apps.
- Add approved decision/outcome learning and memory correction/expiry rules.
- Evaluate lexical/vector retrieval only as a derived index, not canonical truth.

Exit gate:
- A manager can retrieve relevant approved historical knowledge with citations and permissions.
- Current operational status is fetched live from its authoritative source.
- Revoked content is no longer retrievable within a documented SLA.
- New products, projects, departments, courses or batches can be added through configuration/scopes rather than hardcoded prompts.

### Phase 6 — Workflow adapters and company-wide capability coverage

**Status: capability requirements documented; integrations/adapters not implemented.**

Deliver adapters incrementally based on real usage:
- Engineering: GitHub issues/branches/PRs, test receipts and release workflows.
- Research: source gathering, citation verification and research reports.
- Product/design: briefs, specifications, prototypes, assets and review.
- Marketing/growth: positioning, campaigns, publishing approvals and analytics.
- Content/media: copy, source assets, edit instructions, outputs and review.
- Finance/operations: read-only reporting and controlled workflows first; spending or irreversible actions require explicit approval.

Exit gate:
- The same task, evidence, review and approval lifecycle works for at least one code workflow and one non-code workflow.
- Connectors are scoped, revocable, observable and tested; the OS does not pretend external data is synchronized when it is not.

### Phase 7 — CEO command centre, reporting and organizational learning

**Status: local prototype exists; live data and automated reports are incomplete.**

Remaining work:
- Portfolio health, cross-project blockers, dependencies, deadlines and capacity.
- Approval inbox with exact action/version/payload, policy basis, expiry and consequences.
- Manager reports with outcomes, deliverables, evidence, costs, risks, blockers and CEO decisions.
- Audit explorer, execution timeline and cost/usage controls.
- Company-wide search and decision history.
- Durable backups, restore drills, observability, incident controls and deployment operations.

Exit gate:
- CEO can understand what happened, what is verified, what is blocked, what it cost and what needs a decision without relying on agent claims.
- Backup/restore, security review and operational runbooks are tested.

### Phase 8 — Virtual office and advanced autonomy

**Status: deferred by design.**

Only after the core platform is trustworthy:
- Visual organization/virtual office, presence and workspace navigation.
- More advanced cross-manager coordination and recurring workflows.
- Carefully expanded autonomy within measured budgets and permissions.
- Additional integrations and optional productization only if the owner later wants it.

## 6. What we should build next

The next milestone is **one supervised, evidence-backed work loop**, not another standalone dashboard feature, a broad connector marketplace or a premature autonomous runtime.

Recommended sequence:

1. **Review and integrate the existing foundation safely.** Obtain independent review for the stacked PR #1 → #5 → #7 → #9 → #14 chain and separately review PR #3/#4. Reconcile parent/child branch dependencies and exact CI evidence. Do not merge on the strength of green CI alone.
2. **Select one real pilot workflow.** The MVP baseline requires the Founder to select the first pilot before locking manager/specialist execution details. Do not assume a coding, Payil, school-operations or other pilot without an explicit decision.
3. **Complete the human-operated work lifecycle for that pilot.** Align the task contract across the UI and API; implement or verify assignment and accountability; persist evidence/artifacts with hashes and provenance; enforce independent reviewer eligibility; and support changes-requested/rework, cancellation and truthful completion reports.
4. **Prove the full control-plane journey in staging.** A real signed-in owner must create a project/task, review the manager plan, approve only the intended action, assign a qualified person, inspect submitted evidence and receive an independent review result without local/cloud data ambiguity.
5. **Only then implement one bounded worker path.** Resolve attempt-scoped WorkerInstance credential issuance/delivery first; implement atomic claim, lease, generation fencing, outbox/dispatcher, isolated runtime and capability broker; add stale-worker, revocation, duplicate, interruption and uncertain-side-effect recovery proofs.
6. **Start Knowledge Factory with one narrow, authorized source.** Validate canonical source identity/version, ACL, freshness, deletion/tombstone, provenance and citations before adding broad ingestion or vector retrieval. Volatile operational facts must continue to come from their authoritative source.
7. **Keep ECC/provider audit subordinate to the product roadmap.** Convert evidence-backed learnings into first-party permission, execution, memory, retention and integration requirements; do not use audit batch count as a product completion metric.

The existing Task, TaskExecutionRun and ExecutionAttempt state machines should remain the source of business/workflow truth. The orchestration graph may coordinate model steps, but it must not own task permissions, approval state, evidence acceptance or external action authority.

## 7. Open product decisions to resolve before enabling autonomous execution

These are genuine design questions already surfaced by the domain work. The first pilot workflow and its success criteria are still unselected:
- Which pilot workflow, users, source systems and success criteria will define the first supervised work loop?
- Which principal types can be accountable owners: human only, AI manager, or team?
- Which principal types may independently review which classes of work?
- How are manual/non-agent tasks distinguished from AI-executed tasks?
- Does rework remain in the same execution run or create a new run?
- Which evidence policies apply to code, research, design, content, marketing and operations?
- What exact scope and budget may managers delegate, and how is delegation depth bounded?
- Which source systems are first for Knowledge Factory, and what permissions/freshness APIs do they expose?

Do not silently choose these answers in code. Record a decision with evidence and owner approval when it materially changes behavior.

## 8. Definition of "the Company OS is working"

The product is not considered a functioning AI company operating system merely because it has role cards, a chat box or a dashboard.

At minimum, it must demonstrate this complete, repeatable flow:

1. CEO submits a real goal with constraints.
2. The correct manager receives it with authorized company/project context.
3. The manager produces a plan with outcomes, specialist roles, dependencies, risks, costs and approvals.
4. CEO approves or revises the plan where required.
5. Specialists receive explicit task contracts and bounded capabilities.
6. Workers execute through isolated, auditable tools.
7. The system captures actual deliverables and verifiable evidence.
8. An independent reviewer evaluates the evidence against criteria.
9. The manager submits a truthful completion report and unresolved decisions.
10. CEO accepts, requests changes or authorizes consequential next actions.
11. Approved decisions and durable knowledge are recorded with provenance.
12. The workflow can survive interruption, retry safely and be audited later.

This is the acceptance target for the full vision. The phases above are the delivery path toward it; no phase should be reported complete without its exit evidence.


## 10. Daily founder workflow increment — 2026-12-04

- Added a date-aware **Today** workspace view for overdue tasks, tasks due today, work awaiting review, blocked work and unscheduled open work.
- Each queue row shows its project, department, assignee and priority, and supports opening the task or changing its status.
- Counts and queues are derived from the existing local workspace state; no synthetic AI activity or backend sync is implied.
- Added static regression coverage for the daily queue and its five work categories.
- This improves day-to-day usability of the local founder workspace. It does not change the current boundary: data remains in browser local storage, backups remain manual, and AI managers/workers are not connected.


### Daily brief export — 2026-12-04

- Added a Markdown export from the Today view with portfolio/open-task counts and overdue, due-today, review, blocked and unscheduled queues.
- The export labels its provenance: it is generated from the current browser-local records, not an AI assessment or proof of execution.
- Added regression assertions and updated the local workspace run guide and README.


### Cross-device founder workspace usability — 2026-12-04

- Improved the narrow-screen navigation and touch targets, made import/export actions fit mobile widths, and added safe-area spacing.
- Changed edit/create dialogs to mobile bottom sheets with a scrollable content area and sticky form actions.
- Kept the desktop layout unchanged outside the existing 760px breakpoint.
- Added static regression assertions for the responsive safeguards. Browser/device visual QA remains to be performed by the founder on the actual laptop and Android devices.


### Browser workspace data-safety increment — 2026-12-04

- Added structural validation for imported backup envelopes and project/task/workforce/decision/plan records.
- Restore now previews collection counts, downloads a pre-restore safety backup, and preserves the previous in-memory state if browser storage rejects the write.
- Normal workspace saves now surface browser storage failures explicitly.
- This is client-side recovery hardening only. It does not provide cross-device sync, encrypted cloud backup, or guaranteed recovery after device/browser loss.


### Planning approval and task-readiness guard — 2026-12-04

- Approved plans now create unassigned task drafts with an explicit accountable-manager reference and source-plan link.
- Approval validates that the project, manager and proposed task list still exist.
- Generated drafts are visibly marked as needing a task contract; the manager is not misrepresented as the assignee.
- Tasks without deliverable, acceptance criteria and evidence requirements cannot be moved into in-progress, review or done through the local workspace status control.
- This is browser-side workflow guidance only. The same rules must be enforced by the authenticated task API before multi-user or agent execution.


### Laptop-first portfolio visibility — 2026-12-04

- Project cards expose deterministic health indicators calculated from local task records: overdue, blocked, contract-needed and unassigned open work.
- Labels deliberately avoid claiming a project is on track. "No flagged issues" means only that the tracked checks found no flags.
- No AI assessment, predictive delivery estimate or cross-device data source is implied.


### Founder portfolio attention and decision inbox — 2026-12-04

- Added a company-wide overview roll-up for overdue tasks, blocked work, tasks awaiting review, incomplete task contracts, unassigned open tasks and pending CEO decisions.
- Added a ranked list of active projects with recorded work-health flags and a short pending-decision inbox.
- The roll-up is deterministic and uses the current browser-local state. It does not generate AI judgments, forecasts or recommendations, and an empty queue means only that no matching records were found.


### Project detail view — 2026-12-04

- Added a project detail view backed by existing local project, task and planning-brief records.
- Shows the current project fields, linked tasks, task-health breakdown and associated planning briefs.
- Supports opening a linked task, editing the project and creating a task with the project preselected.
- The conceptual domain model names a Milestone as a meaningful project checkpoint, but the logical ER model, executable Project aggregate, database proof and local workspace do not yet implement a milestone entity or define its fields/relationship/completion semantics. This gap is recorded for explicit design before implementation.


### Project milestone, dependency and cross-layer status contract audit — 2026-12-04

- Reconciled the executable project/task code with the existing domain model, logical ER model, database blueprint, MVP scope and CEO workspace UX.
- Confirmed that the conceptual model includes a project Milestone and typed TaskDependency concepts, but the executable Project aggregate and SQL proofs do not yet implement milestone persistence, while the current Task aggregate's blocker list is not a typed task-to-task dependency graph.
- Identified a cross-layer status mismatch: the browser-local workspace uses project states such as `planning`, `active`, `paused`, `completed` and task states such as `todo`, `in_progress`, `review`, `done`, `blocked`; the backend Project and Task domains use different state sets. No mapping/API contract currently connects them.
- Added a dedicated gap audit. No guessed milestone fields, dependency semantics or status mappings were introduced.


### Founder workspace navigation, interaction and accessibility verification — 2026-12-04

- Added skip navigation, a named navigation landmark, current-page announcement, visible keyboard focus and reduced-motion support.
- Added a Playwright Chromium suite against the production Vite preview. It covers all seven workspace navigation areas, project/task creation and persistence, safe backup restore, mobile navigation, role-charter creation, CEO decision approval and manager-plan approval.
- Added axe-core WCAG 2.1 A/AA automated checks across all seven primary views. The complete browser suite passed in GitHub Actions run #266.
- Fixed accessible-name mismatches identified by the automated audit and retained visible action text in accessible names.
- This is automated browser/accessibility evidence, not a full manual WCAG conformance audit, assistive-technology validation or broad real-device/browser matrix. The workspace remains browser-local and is not API-backed.


### Founder overview action paths — 2026-12-04

- Added direct project-opening actions to portfolio and flagged-project rows.
- Added direct task-opening actions to priority-work rows.
- Added direct navigation from pending decision rows to the CEO decision register.
- Actions reuse existing local record IDs and existing navigation/modal handlers; no new domain semantics were introduced.
- Regression coverage asserts that each overview collection exposes the corresponding action and an accessible label.
- This improves navigation in the browser-local workspace only; it does not connect the UI to the backend or add AI execution.


### Local task status integrity guard — 2026-12-04

- Corrected a workflow-integrity gap: the browser-local task status controls previously allowed `review` and `done` when a task contract was complete, despite having no evidence registry or independent-review flow.
- New status changes to `review` and `done` are now blocked with an explicit explanation; existing imported/saved records remain visible and unchanged.
- The `in_progress` contract-completeness guard remains in place. This is a local UI safeguard only; the same invariant must be enforced by the authenticated API.
- No backend state mapping, evidence model, reviewer policy or historical status semantics were invented.


### Provider-neutral company plan validation core — 2026-12-04

- Added a deterministic validator for untrusted manager/model-proposed plans across departments.
- It checks manager and specialist availability against a supplied workforce snapshot, specialist capability declarations, deliverables, acceptance criteria, evidence requirements, unique work-item identities and dependency integrity.
- It rejects cyclic dependencies and returns a deterministic topological order for valid plans.
- High-risk work must explicitly require CEO approval; the validator never approves or executes a plan.
- Added focused regression tests for valid cross-department planning and invalid roles, capabilities, contracts, dependencies, cycles and missing approval gates.
- Corrected the outdated workspace regression assertion to match the current safe status controls; it no longer expects the removed review/done transition path.
- This is a provider-neutral domain building block only. No model provider, workforce persistence, plan persistence, authenticated route, task conversion, worker dispatch or autonomous execution is claimed.


### Provider-neutral manager planning application service — 2026-12-04

- Added a manager planning application service using the proposed `workflow.plan` permission vocabulary.
- The service authorizes the exact project before reading it, resolves the authenticated principal's manager profile, and supplies the project/workforce snapshot to an injected model port.
- The server—not model output—sets plan ID, organization/project scope, manager identity and the original CEO goal.
- Invalid model output is rejected by the company-plan validator; provider errors or invalid plans do not save a draft.
- Valid proposals are saved through a repository port in `awaiting_ceo_review`; no task is auto-created, no tool permission is granted and no worker is started.
- Unit tests use in-memory ports. Production authorization, identity provider, workforce directory, plan persistence, model adapter and HTTP route remain unimplemented.


### Workforce role routing metadata — 2026-12-04

- Extended local workforce profiles with explicit executive/manager/specialist levels and machine-readable capability IDs.
- Capability IDs are entered by the founder; they are not inferred from job titles or free-text expertise.
- Role-charter readiness now also requires at least one declared capability.
- Existing local profiles remain readable and derive a compatible level from their previous manager flag/name until edited.
- Capability declarations are routing metadata only. They do not activate agents, authenticate principals, grant tools or establish authorization.


### Workforce profile domain lifecycle — 2026-12-04

- Added a versioned workforce-position domain model separate from human/AI principal identity.
- Explicit role level, department, reporting-line reference, human/AI kind, charter version, machine-readable capabilities and lifecycle are represented in the aggregate.
- Activation requires an assigned canonical principal of the matching kind and a complete role charter.
- Charter revision requires suspension and increments its version; suspension/retirement require reasons; retirement is terminal.
- The pure domain rejects self-reporting, but cross-profile reporting-line validation, principal verification, authorization and persistence remain application/infrastructure responsibilities.
- Added focused lifecycle tests. No production workforce database, identity provider, authorization grant or executing AI agent is claimed.


### Workforce profile application service — 2026-12-04

- Added application use cases for profile creation, exact-resource reads and versioned lifecycle transitions.
- The service checks the proposed permission vocabulary before access, validates reporting managers and traverses the directory to reject reporting-line cycles.
- Principal assignment requires an active canonical principal whose kind matches the human/AI position.
- Updates use expected-version compare-and-swap through a repository port.
- Tests use in-memory adapters; production identity verification, authorization evaluator, PostgreSQL workforce persistence, audit/outbox and HTTP routes remain unimplemented.


### Workforce profile persistence schema proof — 2026-12-04

- Added a disposable PostgreSQL proof schema for workforce profiles and charter-version history.
- Composite organization-scoped foreign keys bind reporting lines and assigned principal memberships to the same tenant.
- Both tables FORCE RLS and are tested under two tenant contexts.
- The schema records charter history with an attributable organization member.
- This is not a production migration or repository adapter. Active membership and manager hierarchy invariants still require application-transaction enforcement; no workforce HTTP API or AI runtime is claimed.


### Workforce profile PostgreSQL repository — 2026-12-04

- Implemented tenant-scoped PostgreSQL create, find and list operations for workforce profiles.
- The acting principal is passed from authenticated application context into repository writes; initial and revised charter history records identify that actor.
- Active membership is checked for the actor and assigned principal inside the same tenant transaction.
- Reporting-manager eligibility and cycle checks are repeated inside persistence, with per-organization advisory locking to serialize hierarchy writes through this adapter.
- Profile updates use expected-version compare-and-swap. Charter-history rows are append-only for the runtime database role and commit atomically with profile updates.
- Added PostgreSQL integration tests for tenant isolation, actor membership, cross-organization manager rejection, charter attribution, stale writes and rollback.
- This is a repository-level implementation, not an authenticated HTTP API, production authorization evaluator, managed Department aggregate, outbox, AI employee runtime or Knowledge Factory.


### First-class department directory — 2026-12-04

- Added a Department aggregate and authorized application service with create, read, list and versioned lifecycle updates.
- Added tenant-scoped PostgreSQL persistence, append-only actor-attributed history and optimistic concurrency.
- Enforced parent existence/cycle checks, same-department active executive/manager assignment, and archive guards for active workforce profiles or child departments.
- Seeded Executive plus Engineering, Research, Product, Design, Marketing, Content & Media, Finance and Operations. CEO leads the Executive department; other manager slots intentionally remain unassigned until real profiles are created.
- Added a composite foreign key from workforce profiles to the department directory and PostgreSQL integration coverage.
- No department manager, executive reporting line or agent was invented. HTTP routes, production authorization evaluator and live AI workforce runtime remain future work.


### Durable manager plan proposals — 2026-12-04

- Added a PostgreSQL repository for validated manager-proposed multi-department work plans.
- Proposal persistence rechecks active project, active proposing principal and the exact active executive/manager profile assigned to that principal.
- The persisted envelope keeps organization, project, manager, proposing principal, original CEO goal and awaiting-CEO-review state server-controlled.
- High-risk items must retain their explicit CEO approval flag; invalid identity envelopes are rejected.
- Added tenant-scoped reads and project-scoped proposal listing, plus append-only actor-attributed history.
- PostgreSQL integration coverage includes tenant isolation, project/manager validation, risk-gate integrity and duplicate identity.
- This does not yet implement CEO approve/reject transitions, task conversion, authenticated HTTP routes, production authorization or model provider integration.


## Supabase Auth integration status — 2026-12-04

- Added optional React sign-in/sign-out using `@supabase/supabase-js`; the SDK persists and refreshes the browser session.
- Added `GET /api/v1/client-config`, exposing only the Supabase URL and publishable key. Supabase Auth can be configured independently from the database connection.
- Added authenticated `GET /api/v1/identity/organizations` using a verified bearer token and the restricted `company_identity_reader` role; organization selection remains untrusted until `GET /api/v1/identity/context` verifies current membership.
- Added cache-control `no-store` to authenticated API responses. Sign-in/sign-out errors fail visibly without claiming success.
- CI run #268 passed TypeScript, build, API/domain tests, browser sign-in flow with mocked Supabase responses, and PostgreSQL proofs.
- Live sign-in against the AICompany project and live database identity lookup have not yet been verified. The `company_os_backend` login is correctly role-scoped but currently has no password; the owner must set it securely and configure local `DATABASE_URL`.
- No browser-local records are uploaded, merged, or overwritten. Project/task cloud CRUD, sync/conflict handling, Gemini runtime calls and AI employee execution remain future milestones.


## Authenticated cloud read-only snapshot — 2026-12-04

- After Supabase session and organization membership verification, the React account panel requests `GET /api/v1/projects?limit=50` and `GET /api/v1/tasks?limit=50` with the bearer token and verified organization selector.
- Projects and tasks are shown in a distinct **Cloud workspace · read-only** section, not merged into browser-local collections.
- The user can refresh the snapshot. No cloud create/update/delete request is issued by this panel.
- API reads use `Cache-Control: no-store`; errors are displayed without falling back to local data or pretending the snapshot is current.
- CI run #271 passed type-check, build, dependency audit, API/domain tests, browser tests (with mocked Supabase/API responses), and PostgreSQL proofs.
- Live cloud project/task reads remain unverified until the owner configures the restricted `DATABASE_URL`. Conflict-safe sync and offline reconciliation remain unimplemented.


## Verified migration preview slice — 2026-12-05

- `frontend/migration-preview.ts` performs deterministic project-key classification and refuses automatic merges; project candidates require status and ownership review.
- Local project statuses supported by the current Founder form (`planning`, `active`, `paused`, `completed`) are recognized as candidates only. Unknown statuses remain local.
- Tasks are never title-matched. Tasks with a clear parent project remain manual identity review; tasks whose parent is ambiguous, duplicated or unsupported are blocked.
- The React Cloud Account panel receives the current browser-local workspace state, compares local/cloud counts and displays per-record reasons alongside the cloud inventory.
- Cloud inventory is fetched page-by-page with count/offset/limit validation and a 5,000-record safety ceiling; a changing total or incomplete page fails closed.
- All migration controls remain read-only. No merge, create, overwrite, delete or upload action exists.
- Verification before this UI integration: migration planner tests and CI run #280 passed on `01d3cfcc`. The UI integration itself requires a new CI result.
