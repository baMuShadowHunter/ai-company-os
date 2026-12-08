# CEO manager-plan decision lifecycle

## State model

A manager proposal is immutable after it is submitted for review. Its only permitted transition is:

```text
awaiting_ceo_review
  ├── approved
  ├── rejected
  └── changes_requested
```

All three outcomes are terminal for that proposal. A manager must submit a new proposal after addressing requested changes; historical proposal snapshots are not edited in place.

Every decision:
- includes the expected plan version;
- requires a non-empty reason;
- requires at least one actionable finding for `changes_requested`;
- records the human principal, timestamp, outcome, reason and findings;
- increments the plan version exactly once; and
- appends a versioned snapshot to `company_work_plan_history` in the same transaction.

The proposing principal cannot decide its own proposal.

## Authorization and transaction boundary

The application checks the explicit `workflow.plan.decide` permission before loading a proposal. The database transaction is authoritative and rechecks all relevant conditions while holding locks:

1. Lock the target plan row and compare its current version and pending state.
2. Revalidate the active tenant membership and lock the membership/principal rows using the existing principal-lock helper.
3. Require an active human principal.
4. Require an active executive role assignment carrying `workflow.plan.decide`.
5. Lock the role assignment, role and permission rows against concurrent revocation.
6. Update the decision state and append the history snapshot atomically.

The permission is granted to the explicit Founder & CEO role. A job title, agent identity, browser-provided actor ID or service principal is not sufficient authority.

## UI behavior

The cloud manager-proposal panel shows the plan state and version. Decision controls are rendered only when the server reports the authenticated human principal has the explicit decision permission. The form captures a reason for all decisions and line-separated actionable findings for change requests.

A stale-version response triggers a refresh; the UI does not optimistically mark a plan approved. Recorded decisions show the outcome, reason, reviewer principal ID, timestamp and requested findings.

## Explicit non-goals

Approving a proposal records the CEO decision only. This lifecycle does **not**:
- create draft tasks;
- assign managers or specialists;
- dispatch an AI worker;
- execute work or external actions;
- bypass separate high-risk approvals; or
- enable live Supabase writes or deployment.

Atomic creation of unassigned draft tasks is a later milestone and must preserve each work item's accountable manager, deliverable, acceptance criteria, evidence requirement, dependencies and risk boundary.

## Verification added

- Pure domain tests for version conflicts, self-decision, terminal states and required findings.
- Application service tests for human-only access and explicit permission.
- HTTP schema and status-mapping tests.
- Browser interaction test for the CEO decision form and persisted review display.
- PostgreSQL repository integration tests for atomic decision/history writes, concurrent decisions and append-only history.
- Disposable PostgreSQL proof for active membership, human principal type, tenant binding and revoked-membership denial.
