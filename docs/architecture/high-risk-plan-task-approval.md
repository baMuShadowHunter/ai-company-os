# High-risk plan-task approval: next milestone

This document records the next design boundary after approved-plan draft-task conversion. It is a design proposal, not an implemented workflow.

## Verified existing approval capabilities

- The approval aggregate supports `draft`, `requested`, `approved`, `rejected`, `changes_requested`, `expired`, `revoked` and `consumed` states.
- Approval requests bind an exact action type, target resource, payload hash, policy version and expiry.
- Decisions are human-only; the requester cannot decide their own request. Rejection and requested changes require reasons, and requested changes require actionable findings.
- Consumption requires an exact match of action type, target and payload hash, and an unexpired approved request.
- The application service permits consumption only from a service or runtime-worker principal.
- The PostgreSQL approval repository currently persists each approval transition in its own tenant transaction.
- The task service now blocks `mark_ready` when immutable manager-plan provenance says `requires_ceo_approval=true`.

## Recommended direction

Reuse the existing approval aggregate and CEO inbox rather than inventing a second approval table, subject to the transaction design below.

A manager should request approval for the exact task contract. The request should target resource type `task` and the task ID, and bind a canonical payload hash over at least the task ID, source plan/work-item IDs, expected task version, deliverable, acceptance criteria, evidence requirement, risk and accountable owner. The snapshot should make the CEO review understandable without trusting mutable UI state.

A CEO decision should only authorize the exact requested readiness action. It must not assign a specialist, dispatch a worker, start execution or authorize unrelated external actions.

## Critical transaction requirement

The current `ApprovalService.transition(consume)` opens its own transaction. Calling it separately from a task update would permit an approval to be consumed while the task transition fails, or a task to transition without a successfully consumed approval.

Before enabling high-risk readiness:
1. Add a transaction-aware repository operation (or audited database function) that locks the task and exact approved approval request.
2. Revalidate the active service/runtime-worker principal and its consume permission inside that transaction.
3. Recheck task version, plan provenance, action type, target, payload hash and approval expiry.
4. Consume the approval, append its immutable event, transition the task to Ready and append the task event in one transaction.
5. Roll back all changes if any validation or write fails.

The consuming actor must be a configured server-side service/runtime-worker principal. Never accept executor identity from the browser.

## Execution boundary

A successful `task.ready` approval and transition still does not start work. Existing `execution.admit` authorization and the separate execution-run admission flow remain required. Specialist assignment, worker dispatch, external effects and independent review stay separate.

## Acceptance tests

- A human CEO can approve; a requester cannot approve their own request.
- Expired, revoked, rejected, mismatched-target and mismatched-payload approvals cannot authorize readiness.
- A stale task version cannot consume an approval.
- Concurrent readiness attempts consume the approval at most once.
- A failure while writing either the task event or approval event rolls back both.
- A non-service executor cannot consume approval; a browser-supplied principal ID is ignored.
- High-risk tasks remain Draft until the atomic approval-and-readiness operation succeeds.
- Ready state does not imply assignment, execution admission or completion.
