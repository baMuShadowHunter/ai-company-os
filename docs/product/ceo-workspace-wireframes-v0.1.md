# CEO Workspace low-fidelity wireframes v0.1

- Date: 2026-12-03
- Branch: `dev`
- Status: Structural wireframe specification; not visual mockups or implemented UI
- Parent: `docs/product/ceo-workspace-ux-blueprint-v0.1.md`

These wireframes define information hierarchy and interaction placement only. They intentionally use placeholder content and do not invent live business data, metrics, agent names or statuses. They must be validated against the API/read models before frontend implementation.

## 1. Shared application shell

Desktop structure:

```text
┌──────────────────────────────────────────────────────────────────────┐
│ AI Company OS     Search tasks...             Notifications   Profile│
├───────────────┬──────────────────────────────────────────────────────┤
│ Overview      │ Breadcrumb                                           │
│ Projects      │ Page title                         Primary action     │
│ Tasks         │                                                      │
│ Workforce     │ Main page content                                    │
│ Approvals     │                                                      │
│ Activity      │                                                      │
│ Settings      │                                                      │
│               │                                                      │
│               │                                                      │
└───────────────┴──────────────────────────────────────────────────────┘
```

Rules:
- Navigation entries are permission-filtered, but server-side authorization remains mandatory.
- Search results must not reveal inaccessible task names or snippets.
- Notifications link to the relevant task, approval or reconciliation record.
- On mobile, navigation collapses; the page content remains the priority.

## 2. Overview — CEO command center

Primary question: what needs attention?

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Overview                                           [Create task]     │
│ Your organization's current work and decisions                       │
├──────────────────────────────────────────────────────────────────────┤
│ ATTENTION                                                             │
│ ┌───────────────────────┐ ┌───────────────────────┐                  │
│ │ Pending approvals     │ │ Blocked tasks         │                  │
│ │ Count from API        │ │ Count from API        │                  │
│ │ [Review approvals]    │ │ [View blocked]        │                  │
│ └───────────────────────┘ └───────────────────────┘                  │
│ ┌───────────────────────┐ ┌───────────────────────┐                  │
│ │ Ready for QA          │ │ Failed executions     │                  │
│ │ Count from API        │ │ Count from API        │                  │
│ │ [Open reviews]        │ │ [Investigate]         │                  │
│ └───────────────────────┘ └───────────────────────┘                  │
├───────────────────────────────────────┬──────────────────────────────┤
│ ACTIVE PROJECTS                       │ RECENT ACTIVITY               │
│ Project | Owner | Status | Tasks      │ Time | Actor | Event          │
│ ...                                   │ ...                          │
│ [View all projects]                   │ [View activity]               │
└───────────────────────────────────────┴──────────────────────────────┘
```

Behavior:
- Counts are server-derived and each count links to a filtered list.
- If a data source fails, show a section-level error; never render the failure as zero.
- If no projects/tasks exist, show a concise empty state and the authorized next action.
- No charts or performance scores in the first version unless a reliable metric definition and source are agreed.

## 3. Task detail — source of truth for one unit of work

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Projects / [Project] / Tasks / [Task]                                 │
│ [Task title]                                      [Status] [Actions ▾]│
│ Responsible manager: [identity]   Priority: [if present]             │
├──────────────────────────────────────────────────────────────────────┤
│ Brief | Plan | Execution | Evidence | History                         │
├──────────────────────────────────────────────────────────────────────┤
│ BRIEF                                                                 │
│ Description / expected outcome                                        │
│                                                                        │
│ ACCEPTANCE CRITERIA                                                   │
│ ○ Criterion A                                      Evidence: pending  │
│ ○ Criterion B                                      Evidence: linked   │
│                                                                        │
│ EXECUTION SCOPE                                                       │
│ Project: [project]    Repository: [exact granted repo or none]        │
│ Target branch policy: [policy summary]                                │
│                                                                        │
│ ASSIGNMENT                                                            │
│ Manager: [identity]   Specialist: [if assigned]                       │
│                                                                        │
│ [Edit] [Assign] [Request execution]                                   │
└──────────────────────────────────────────────────────────────────────┘
```

Behavior:
- Tabs are deep-linkable only after the underlying access check succeeds.
- The action menu contains only currently available actions; server validates every action again.
- A Draft task shows exactly which required fields prevent Ready.
- A task cannot be shown as Completed unless the completion policy is satisfied.
- Assignment and scope changes are recorded in history.

## 4. Execution workspace — plan, timeline and attempt facts

```text
┌──────────────────────────────────────────────────────────────────────┐
│ [Task title]   Task: In Progress    Run: Running    Attempt: Running │
├───────────────────────────────┬──────────────────────────────────────┤
│ TASK / ACCEPTANCE             │ CURRENT ATTEMPT                      │
│ Description                   │ Attempt ID: [id]                     │
│ Criteria                      │ Generation: [n]                      │
│ Scope                         │ Worker/runtime: [reference]          │
│                               │ Lease: [valid/expired/unknown]        │
├───────────────────────────────┴──────────────────────────────────────┤
│ ACTIVITY TIMELINE                                                     │
│ [time] Manager plan proposed                           [Reported]     │
│   └─ Specialist delegation proposed                    [Proposed]     │
│ [time] Delegation admitted by control plane             [Recorded]    │
│ [time] Worker attempt started                           [Recorded]    │
│ [time] Progress update                                  [Agent-reported]│
│ [time] Artifact uploaded                                [Unverified]   │
│                                                                        │
│ [Open manifest scope] [View logs] [View artifacts]                    │
└──────────────────────────────────────────────────────────────────────┘
```

Behavior:
- The three lifecycle labels (task, run, attempt) are always visible and distinct.
- Timeline ordering uses control-plane received/recorded time; worker timestamps may be shown as untrusted metadata.
- Manager proposals, control-plane admissions and worker-reported events have distinct labels.
- Manifest view is read-only and permission-filtered. Never reveal secret values.
- Cancellation/retry controls appear only when valid for the current state and caller permission.
- A stale or fenced attempt is visibly prevented from further authorized actions.

## 5. QA / evidence review — verify before completion

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Review submission: [Task title]                    [Awaiting review] │
│ Reviewer: [independent reviewer identity]                             │
├──────────────────────────────────────┬───────────────────────────────┤
│ ACCEPTANCE CRITERIA                  │ CHANGE SUMMARY                 │
│ [Criterion A]                        │ Base: [commit]                 │
│   Evidence: [artifact/check link]    │ Head: [commit]                 │
│   Result: [pass/fail/missing]        │ Diff: [open diff]               │
│                                      │ Repository: [granted repo]     │
│ [Criterion B]                        │                               │
│   Evidence: [artifact/check link]    │ CHECK RECEIPTS                 │
│   Result: [pass/fail/missing]        │ [check] [exit status] [logs]   │
│                                      │ [check] [exit status] [logs]   │
├──────────────────────────────────────┴───────────────────────────────┤
│ REVIEW FINDINGS                                                       │
│ [Finding input / severity / evidence reference]                       │
│                                                                        │
│ [Pass review] [Request changes] [Fail review]                          │
└──────────────────────────────────────────────────────────────────────┘
```

Behavior:
- Each criterion has an explicit evidence state: verified, failed or missing.
- Check receipts link to captured execution evidence, not free-text claims.
- Reviewer identity must be independent from the implementation identity where required.
- Pass is disabled or rejected by the server while required evidence is missing.
- Request changes/fail requires actionable findings and a recorded reason.

## 6. Approval detail — exact action before decision

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Approval request                                      [Pending]      │
│ Requested by: [principal]   Related task: [task]                      │
├──────────────────────────────────────────────────────────────────────┤
│ ACTION                                                                │
│ [Action type and plain-language intent]                                │
│                                                                        │
│ TARGET                                                                │
│ Repository: [exact repository]                                        │
│ Branch / PR / commit / environment: [exact target fields]              │
│                                                                        │
│ CONSEQUENCES AND RISK                                                 │
│ [What this action will change and what it will not do]                │
│                                                                        │
│ AUTHORIZATION                                                         │
│ Policy version: [version]   Expires: [timestamp]                      │
│ Payload fingerprint: [short fingerprint + inspect details]           │
│ Current grant: [verified / revoked / needs revalidation]              │
│ Separation of duties: [satisfied / not satisfied]                     │
│                                                                        │
│ Decision reason: [input]                                               │
│ [Reject]                                             [Approve exact action]│
└──────────────────────────────────────────────────────────────────────┘
```

Behavior:
- The exact action, target and payload binding are visible before the decision.
- If the request has expired, been revoked, changed or is no longer authorized, approval is unavailable and the reason is shown safely.
- No bulk approval.
- The UI confirms only that a decision was recorded. It does not claim the external action happened.
- The broker revalidates approval and current authorization immediately before execution.

## 7. Shared component inventory

Build only components needed by the screens above:

- ApplicationShell, SidebarNavigation, Header, Breadcrumbs.
- PageHeader, PermissionAwareActionMenu, EmptyState, ErrorState, LoadingSkeleton.
- StatusLabel (typed by lifecycle family), Timestamp, ActorIdentity.
- AttentionItem, ActivityTimeline, DataTable, FilterBar.
- TaskBrief, AcceptanceCriterionRow, AssignmentSummary.
- AttemptSummary, ManifestScopePanel, EvidenceArtifactRow, CheckReceipt.
- ReviewFindingEditor, ApprovalPayloadSummary, DecisionReasonInput.
- ConfirmationDialog, InlineValidationSummary, StaleDataNotice, ReconciliationNotice.

Do not create a large generic component library before validating these actual flows.

## 8. Open questions before high-fidelity design

- Actual information density and table columns should be validated using realistic synthetic tasks and evidence.
- Final typography, color tokens, icon set and component library remain undecided.
- Exact mobile approval interaction and evidence preview behavior need usability review.
- Live progress transport (polling, server-sent events or another mechanism) remains a technical decision; the wireframe does not assume one.
- The app shell must be tested with permission-filtered navigation and direct URL access, not just visual states.

## 9. Exit gate

These wireframes are ready for high-fidelity design when:
- Product owner confirms the task/approval/review journeys.
- Each displayed field maps to an existing domain object or an explicitly identified API gap.
- All action controls map to a permitted state transition and server-side permission.
- Empty, error, stale, denied, conflict and uncertain-outcome states are included in the design.
- No unsupported metric, fabricated identity or unverified status is presented as fact.
