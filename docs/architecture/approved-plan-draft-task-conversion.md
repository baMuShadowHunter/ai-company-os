# Approved manager-plan to draft-task conversion

This branch implements the conversion milestone on top of the CEO decision lifecycle. It is still subject to full CI and review; no live migration or production write has been performed.

## Verified current contracts

- `TaskState` already includes `draft`.
- `createDraftTask` creates a version-zero draft with an accountable owner when supplied, an optional resource scope, acceptance criteria and a null assignee.
- `PostgresTaskRepository.create` inserts the task and its ordered acceptance criteria in one tenant transaction.
- `mark_ready` currently requires a title, description, accountable owner, non-empty resource scope and unique acceptance criteria.
- The current task table does not have structured columns for required capability, deliverable, evidence requirement, dependency links, risk level or proposed specialist.
- Manager-plan work items contain those planning fields, including an accountable manager profile ID and a suggested specialist profile ID.

## Required conversion behavior

Conversion must be a separate explicit action after the plan is in `approved`. Recording approval alone must not create tasks.

For each work item:
1. Resolve its accountable manager profile to the canonical principal ID and revalidate active profile and tenant membership while holding the appropriate locks.
2. Create one task in `draft` state, with the CEO as creator, the accountable manager as owner, no assignee, a plan-scoped resource reference and all acceptance criteria.
3. Preserve deliverable, evidence requirement, required capability, proposed specialist profile, risk level, CEO-approval requirement and dependency mapping in structured provenance metadata.
4. Translate work-item dependencies into task IDs only after every task ID has been allocated.
5. Commit every task, criterion, provenance record and plan conversion marker in one transaction. Any failure must roll back the entire batch.
   The database trigger verifies the link count and confirms every created task is still Draft, unassigned, accountable and scoped to its source plan before the marker can be committed. The marker is immutable afterward.

## Idempotency and authorization

- The explicit `POST /api/v1/manager-plans/:planId/draft-tasks` action is separate from plan approval.
- The separate `workflow.plan.tasks.create` permission is granted to the Founder & CEO role and revalidated in the transaction.
- A unique tenant-scoped key for each `(plan_id, work_item_id)` conversion makes retries idempotent; a repeated request returns the existing task IDs without creating duplicates.
- Require an explicit `workflow.plan.tasks.create` permission for a verified active human executive.
- Revalidate the active membership and permission inside the same transaction as the task inserts.
- Use an expected plan version and a locked approved plan row.
- Preserve immutable plan snapshots and append a conversion event to plan history.
- The suggested specialist is metadata only; the task assignee remains null.

## Critical execution boundary

The current `mark_ready` transition checks task fields but does not inspect manager-plan risk metadata or a separate high-risk approval record. Therefore, merely creating a complete draft task is not enough to guarantee that later readiness is safe.

This branch adds a server-side readiness gate: a plan-linked task whose immutable provenance says `requires_ceo_approval=true` cannot be marked ready. The separate task-level CEO approval endpoint is not implemented yet, so such tasks deliberately remain in Draft until that later workflow exists. Do not rely on a hidden UI button or a missing assignee as a security boundary.

Specialist assignment, execution admission, external actions and independent review remain separate future capabilities.

## Acceptance tests required before implementation is considered complete

- A non-approved plan cannot be converted.
- A plan proposer or agent cannot invoke CEO-only conversion.
- A revoked membership or permission race cannot authorize conversion.
- Concurrent retries create one task per work item.
- Failure midway leaves no partial tasks, criteria, metadata or conversion marker.
- Every created task is `draft`, unassigned, and retains its accountable manager.
- Dependencies resolve to the correct created task IDs.
- Required high-risk approval blocks readiness until separately granted.
- Repeated requests return the original conversion result without duplicate work.
