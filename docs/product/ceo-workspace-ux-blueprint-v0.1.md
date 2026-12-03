# CEO Workspace UI/UX blueprint v0.1

- Date: 2026-12-03
- Branch: `dev`
- Status: Proposed product/UX specification; not implemented and not CEO-approved
- Grounded in: `docs/product/mvp-vertical-slice-v0.1.md`, `docs/architecture/domain-model-v1.md`, `docs/architecture/state-machines-v1.md`, `docs/architecture/authorization-matrix-v1.md`, and `docs/architecture/control-plane-execution-api-contract-v1.md`

## 1. Purpose and product boundary

Define the first usable interface for a human CEO to create work, see how AI managers and specialists coordinate, inspect execution evidence, and make explicit decisions.

This is the interface for the first repository-task vertical slice. It is not a claim that the backend/API, authentication, runtime, integrations or screens already exist.

The product should feel like a clear company operating workspace, not a chat wrapper and not a simulated office. A conversation can be one input surface, but canonical work must remain represented as projects, tasks, assignments, workflow runs, attempts, approvals, evidence and audit records.

### UX principles

1. **CEO clarity first:** answer what is happening, what needs attention, what is blocked and what decision is needed.
2. **Evidence over claims:** distinguish agent-reported progress from verified checks and independent review.
3. **Visible accountability:** show responsible manager, assigned specialist, reviewer and execution attempt separately.
4. **Human control:** consequential actions require an explicit, payload-specific decision; never hide approval behind a generic toggle.
5. **Least privilege:** only show actions and data the authenticated principal may access; hiding a button is not authorization.
6. **Progressive disclosure:** show the decision summary first; expose logs, policy details and technical evidence when needed.
7. **Recoverability:** make failure, retry, cancellation, stale execution and uncertain external outcomes understandable.
8. **Responsive, accessible UI:** core review and approval journeys work on laptop, tablet and mobile web.

## 2. v0.1 scope

### Included in the first interface

- One authenticated organization workspace.
- CEO dashboard and project list/detail.
- Task creation, editing, assignment, acceptance criteria and status history.
- AI manager plan and proposed delegation visibility.
- Agent/workforce directory sufficient to identify the assigned manager, specialist and independent reviewer.
- Execution run/attempt timeline and progress claims.
- Evidence and QA review.
- Approval inbox and exact-action approval detail.
- Repository connection/grant status for the one explicitly connected repository.
- Audit/activity view for consequential decisions and actions.

### Explicitly deferred

- 3D/animated virtual office, avatars and spatial rooms.
- Full department/org-chart designer and unrestricted workforce marketplace.
- General-purpose chat as the canonical work store.
- Broad connector marketplace or organization-wide Knowledge Factory UI.
- Automatic long-term memory management UI.
- Native mobile apps, billing and multi-organization SaaS administration.
- Autonomous merge, release, deployment or production changes.
- Advanced analytics dashboards without reliable source metrics.

These are deferred from this vertical slice, not rejected as future product directions.

## 3. Information architecture and navigation

Primary navigation (desktop sidebar; compact navigation on narrow screens):

| Area | Purpose | v0.1 route concept |
|---|---|---|
| Overview | CEO command center and attention queue | `/app` |
| Projects | Project portfolio and project work | `/app/projects` |
| Tasks | Searchable task register and task details | `/app/tasks` |
| Workforce | Assigned AI managers, specialists and reviewers | `/app/workforce` |
| Approvals | Pending and historical approval decisions | `/app/approvals` |
| Activity | Audit-oriented event history | `/app/activity` |
| Settings | Organization profile and connected repository access | `/app/settings` |

Route strings are design placeholders, not implemented routes or a committed routing technology.

### Global application frame

- Organization/workspace switcher is omitted in the single-organization MVP unless a real second organization is introduced.
- Global task search is available from the header.
- Notifications are limited to actionable events: approval requested, task blocked, review ready, execution failed, or external action requiring reconciliation.
- User menu contains profile, session/security actions and sign out.
- Every page has a clear page title, primary action (when authorized), and breadcrumb where hierarchy matters.
- Do not add decorative widgets that do not answer a CEO decision question.

## 4. Personas and authority boundaries

The following are UI perspectives over the proposed authorization model. A job title is not itself a permission grant; server-side authorization remains authoritative.

| Persona | Primary needs | UI capabilities when explicitly granted | Must not do by default |
|---|---|---|---|
| CEO / Executive human | Priorities, portfolio, task creation, review, decisions | Read/manage permitted projects and tasks; inspect reports; decide approvals within assigned scope | Bypass policy, access every restricted source, or silently change an approved action |
| AI Manager | Understand assigned goals/tasks, plan work, propose delegation, report blockers | Read assigned scope; propose plans/delegations; request execution/approval; submit progress | Grant itself permissions, approve its own high-impact action, merge or deploy |
| Specialist Agent | Clear task, scope, tools, acceptance criteria and feedback | Read assigned context; submit plan/output/evidence; request permitted tools | Self-assign, widen manifest, access unrelated projects or approve actions |
| Independent Reviewer / QA | Requirements, diff, check receipts, risks and evidence | Review assigned work; run approved checks; submit pass/fail/findings | Be the same identity as the implementation agent for the same review |
| Runtime Worker | One attempt's immutable execution manifest | No general-purpose human UI; attempt-scoped protocol only | Use CEO UI, control-plane DB, approval APIs or broad credentials |

A human CEO may have multiple explicit grants. The interface must derive visible actions from server-provided capabilities and still handle server-side denial safely.

## 5. Screen specifications

### 5.1 CEO Overview

**Decision it supports:** What needs my attention now?

Primary content:
- Attention queue: pending approvals, blocked tasks, review-ready tasks, failed executions and unresolved external actions.
- Active project summary: project name, owner/manager, status and recent meaningful movement.
- Task flow summary: Ready, In Progress, Blocked, Review, Completed and Failed counts, with a date/range label if metrics are added.
- Recent decisions/activity with actor and timestamp.
- One primary action: Create task (only when authorized).

Rules:
- Do not invent progress percentages from agent prose.
- Every count links to the underlying filtered records.
- Do not show fabricated "AI productivity" scores or cost estimates without persisted source data.
- Empty state explains how to create the first project/task; it must not imply an agent is already working.

### 5.2 Projects list and project detail

Projects list:
- Name, outcome/description, accountable owner, manager, lifecycle status, active task count and last activity.
- Search and status filters.
- Create project only for principals with `project.create`.

Project detail tabs:
1. **Summary:** purpose, owner, status, task summary and current blockers.
2. **Tasks:** tasks belonging to the project with status, assignee and priority.
3. **Activity:** project-scoped events and decisions.
4. **Resources:** connected repository and exact resource grant state.

Do not expose repository contents merely because a project is visible. Repository access remains separately authorized.

### 5.3 Task create/edit

Required fields for a task to become Ready:
- Title.
- Description / expected outcome.
- Project or explicitly declared scope.
- Acceptance criteria (one or more testable statements).
- Responsible assignee or manager.
- Repository/resource scope when execution requires one.

Optional fields:
- Priority, due date, dependency links, task budget ceiling and contextual references, only where supported by the domain/API.

Interaction:
1. Save as Draft when requirements are incomplete.
2. Show validation beside the missing field and in a concise summary.
3. Allow transition to Ready only when required scope and acceptance criteria exist.
4. Before execution admission, show the manager/agent, repository, target branch policy, capabilities and budget being requested.
5. Display a confirmation summary before a consequential admission or cancellation.

Avoid a single oversized form. Use a short creation step for essential details, then a task detail page for scope and execution configuration.

### 5.4 Task detail

Header:
- Task title and status.
- Project link.
- Priority / due date when present.
- Responsible manager/assignee.
- Actions available to the current principal.

Sections:
- **Brief:** description, expected outcome, acceptance criteria and declared scope.
- **Plan:** manager plan, proposed specialist assignments and delegation decisions. Clearly label proposals vs admitted work.
- **Execution:** workflow runs and attempts, each with generation, state, timestamps and current/terminal status.
- **Evidence:** artifacts, checks, commit/base references, review findings and provenance.
- **History:** append-only state changes, assignment changes and decisions.

Important distinction:
- Task status is the business lifecycle.
- Workflow/run status is orchestration lifecycle.
- Attempt status is worker lifecycle.
Do not collapse them into one badge.

Actions:
- Edit, assign, cancel, retry, review or reopen only when the relevant server-side permission and state transition allow it.
- Cancellation explains that stopping a process is best effort while fencing prevents further authorized side effects.
- Retry creates a new attempt under the same task/execution lifecycle; it must not create a duplicate task.

### 5.5 Workforce directory and agent profile

Directory fields:
- Agent display name and stable role/profile label.
- Manager/reporting relationship when defined.
- Skills/capabilities summary.
- Active assignment count and availability only if backed by actual runtime/work records.
- Profile status and configuration version.

Profile detail:
- Responsibilities and allowed capability summary.
- Model/provider configuration only for authorized administrators.
- Skills and tool allowlist.
- Current assignments and recent outputs.
- Version/history for material capability changes.

Safety:
- Do not display raw credentials, secret values, internal tokens or private chain-of-thought.
- Do not imply an agent is a real human employee.
- Capability changes are privileged, audited actions and require explicit policy/approval as applicable.
- A manager's proposed delegation is not authority until the control plane validates and records it.

### 5.6 Execution workspace

Purpose: make work understandable without presenting untrusted worker output as verified truth.

Layout:
- Left: task brief and acceptance criteria.
- Center: ordered timeline of manager plan, specialist activity, progress reports and attempt lifecycle events.
- Right: current attempt summary, manifest scope and resource limits (permission-filtered).

Each timeline item displays:
- Actor type and identity (manager, specialist, reviewer, worker/system).
- Event type and control-plane received timestamp.
- Status: reported, accepted, rejected or verified as appropriate.
- Related artifact/evidence link.

Worker progress messages are explicitly marked **Agent-reported**. System-recorded state transitions and verified checks have distinct labels.

Do not expose hidden reasoning traces. Show concise plans, decisions, tool/action summaries, citations and evidence artifacts.

### 5.7 QA and evidence review

Review header:
- Task and proposed outcome.
- Independent reviewer identity.
- Review state and required decision.

Review checklist:
- Each acceptance criterion and its linked evidence.
- Test/check name, command or approved check identifier, exit status and captured receipt.
- Source/base/head commit and patch/diff identity where applicable.
- Artifact hash, type, timestamp and provenance.
- Reviewer findings, severity and requested changes.

Decision choices:
- Pass review.
- Request changes with actionable findings.
- Fail review with reason.

A model claim such as "all tests passed" is not a passing check without a recorded process receipt. A reviewer cannot mark complete if required evidence is missing. Review override, if ever permitted, must be a separately authorized and audited human action.

### 5.8 Approval inbox and approval detail

Inbox filters:
- Pending, approved, rejected, changes requested, expired, revoked and consumed.
- Action type, project/task and requested date.

Approval detail must show before decision:
- Requester and requesting agent/task.
- Exact action and target resource.
- Repository, branch, base/head commit or environment where relevant.
- Human-readable consequences and risk classification.
- Canonical payload fingerprint/reference.
- Permission and policy version.
- Expiry and whether the underlying grant is still current.
- Whether requester and approver separation-of-duties rules are satisfied.

Decision:
- Approve or reject with an optional/required reason according to policy.
- Approval applies only to the exact payload and target shown.
- If payload, target, commit, branch or policy-relevant scope changes, the prior approval is invalid and a new request is required.
- No bulk-approve control in v0.1.
- Approval UI is not itself the enforcement point; broker revalidation is mandatory.

### 5.9 Repository connection and resource settings

Show:
- GitHub App installation status.
- Connected repository identity.
- Exact granted permissions and repository scope.
- Last verified connection status/time, if persisted.
- Revoke/disconnect action only for authorized principals, with clear effect and confirmation.

Never show private keys, installation tokens or PAT values after connection. Do not claim a connection is healthy based solely on stored configuration; show the last successful verification and its timestamp.

### 5.10 Activity and audit

Filters:
- Project/task, actor, event type, time range and outcome.
- Include allow/deny policy decisions only for principals with audit permission.

Rows:
- Timestamp (control-plane received/recorded time).
- Actor principal type and identity.
- Action/event and target.
- Outcome and reason.
- Related task/run/approval/action receipt.

Audit records are not editable through the ordinary UI. Denial messages must not leak protected resource names or data.

## 6. Shared interaction and state patterns

Every data-driven screen must define these states:

| State | Required behavior |
|---|---|
| Initial loading | Stable skeleton; preserve page structure; avoid false zero counts |
| Empty | Explain what is absent and the authorized next action |
| Partial data | Identify which section failed; keep valid sections usable |
| Error | Human-readable message, safe retry where idempotent, correlation/reference ID when useful |
| Permission denied | Explain lack of access without exposing protected details; do not show disabled actions as if they can be forced |
| Stale data | Show last updated time and refresh/revalidation affordance where meaningful |
| Submitting | Prevent duplicate submission; preserve entered data on recoverable failure |
| Conflict | Explain that the underlying task/approval changed; reload before retry |
| Success | Confirm the recorded result, not merely the click |
| Uncertain external outcome | Show "Reconciliation required"; never say failed or succeeded until provider state is verified |

### Status vocabulary

Use separate, clearly labelled status families:

- Task: Draft, Ready, Assigned, In Progress, Blocked, Review, Completed, Failed, Cancelled.
- Workflow: Planned, Admitted, Running, Waiting, Completed, Failed, Cancelled.
- Execution run: Created, Queued, Running, Awaiting Review, Succeeded, Failed, Cancelled.
- Attempt: Created, Claimed, Running, Submitted, Succeeded, Failed, Expired, Fenced, Cancelled.
- Approval: Draft, Requested, Approved, Rejected, Changes Requested, Expired, Revoked, Consumed.
- External action: Proposed, Authorized, Dispatched, Confirmed, Reconciliation Required, Rejected, Cancelled.

Use text labels in addition to color. Never rely on color alone.

## 7. Responsive behavior and accessibility

- Desktop: persistent sidebar, multi-column task/review layouts and visible contextual details.
- Tablet: collapsible navigation; stack secondary panels below the primary task/evidence content.
- Mobile web: single-column reading and decision flow; approvals and evidence review remain usable; tables become labelled cards or horizontally scrollable with clear row context.
- No critical action depends on hover.
- Keyboard navigation, visible focus, semantic headings, labelled controls and accessible error summaries.
- Dialogs trap focus, support Escape when safe, and return focus to the invoking control.
- Confirmations describe the actual consequence; destructive actions are not triggered by a single ambiguous icon.
- Respect reduced-motion preference; animation is never required to understand state.

## 8. Visual design direction (provisional)

This is a design direction, not a finalized brand system.

- Calm, professional operations workspace; dense enough for real work, not a marketing landing page.
- Neutral surfaces, restrained accent color, clear typographic hierarchy.
- Use semantic status colors sparingly and always pair them with text.
- Strong alignment and consistent spacing; avoid excessive cards, gradients, glowing AI motifs and decorative charts.
- Use tables for comparison/administration, timelines for lifecycle, structured panels for task/evidence detail, and dialogs only for focused decisions.
- Design tokens must be centralized before repeated UI components are implemented.

No final font, color palette, component library or frontend framework is selected in this document.

## 9. Screen-to-domain and API responsibility map

These are logical responsibilities derived from the domain/API contracts, not implemented endpoints.

| UI surface | Canonical data / domain owner | Required server operations (logical) |
|---|---|---|
| Overview | Task, Project, ApprovalRequest, WorkflowRun, Evidence, Audit | Permission-filtered summary and attention queue |
| Projects | Project, Task, ExternalResourceGrant | List/detail/create/update project; list scoped tasks/resources |
| Task editor/detail | Task, TaskAssignment, AcceptanceCriterion, TaskDependency | Read/create/update/assign/cancel/reopen task; validate transitions |
| Workforce | AgentIdentity, AgentProfile, OrgAssignment, CapabilityGrant | Read permitted profiles/assignments; privileged profile/capability changes |
| Execution workspace | WorkflowRun, TaskExecutionRun, ExecutionAttempt, ToolInvocation | Read timeline/current state; request start/cancel/retry; stream or poll progress safely |
| QA/evidence | EvidenceArtifact, CheckReceipt, TaskReview | Read artifacts/checks; submit independent review |
| Approvals | ApprovalRequest, ApprovalDecision, PolicyDecision | List scoped approvals; fetch exact payload; approve/reject/revoke with concurrency protection |
| Repository settings | ConnectorInstallation, ExternalResourceGrant | Read installation/grant; install/revoke through privileged broker |
| Activity | AuditEvent, ExternalActionReceipt | Permission-filtered, paginated audit/activity query |

API design must return the authenticated principal's allowed actions as advisory UI capabilities, but every mutation must independently re-authorize on the server. The UI never sends a trusted actor ID or permission role as authority.

## 10. Acceptance criteria for the UX blueprint

The first implementation is acceptable only when:

1. A CEO can identify pending decisions and blocked work from Overview without reading raw logs.
2. A CEO can create a Draft task and understand why it is not Ready when required fields are missing.
3. A Ready task displays its acceptance criteria, assignee and exact resource scope before execution.
4. Manager plans and delegation proposals are visibly distinct from approved assignments and execution.
5. Task, workflow, run and attempt states are never conflated.
6. Every progress claim is labelled as agent-reported unless independently verified.
7. Every required acceptance criterion links to evidence or a clear missing-evidence state.
8. An independent reviewer can pass, fail or request changes with a recorded reason and identity.
9. An approval decision displays the exact action payload/target and cannot be reused for a changed payload.
10. Unauthorized users cannot access protected data or perform actions by manipulating UI state.
11. Empty, loading, error, stale, conflict, permission-denied and uncertain-outcome states are designed.
12. Core task, review and approval journeys work with keyboard and on mobile web.
13. No UI claims an external action succeeded until a provider receipt or reconciliation confirms it.

## 11. Unresolved decisions — do not silently assume

These require product/technical evidence or an explicit CEO decision before implementation:
- Final frontend framework and component library.
- Authentication provider and session model.
- Whether the first deployment is local/self-hosted or hosted.
- Exact project/department hierarchy needed for the first organization.
- Which task fields are mandatory beyond the existing domain contract.
- Whether task discussion/comments are required in v0.1 or can remain out of scope.
- Which notifications are in-app only versus email/chat integrations.
- Final visual brand tokens and light/dark theme requirements.
- Whether CEO can delegate task creation/approval authority to another human and under what limits.
- Exact policy for branch creation and draft PR creation in the staging repository.

## 12. Next design/implementation gate

1. Review this blueprint against the existing domain, state-machine and authorization contracts.
2. Produce low-fidelity wireframes for Overview, Task detail, Execution workspace, QA review and Approval detail.
3. Map each interaction to the existing logical API contract and identify missing request/response schemas.
4. Resolve only implementation-blocking decisions; record material choices as ADRs.
5. Implement the first complete path in this order: authenticated shell → project/task read models → task create/detail → execution timeline → QA/evidence review → approval detail.
6. Do not begin broad design-system/component expansion or virtual-office UI before this path works end to end.

This blueprint is a proposed specification. It does not certify that any screen, API, authorization integration or product workflow has been implemented.
