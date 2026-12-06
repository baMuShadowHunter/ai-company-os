# High-risk plan-task readiness approval

**Implementation status:** Implemented on `feat/atomic-high-risk-task-readiness-approval`; full configured CI and PostgreSQL integration verification passed on commit `0660edbb64a284b34c83f8332a32b9274624e2af` (CI #47638025801). Independent code review, merge and target-environment acceptance remain pending. The feature remains opt-in behind explicit server-side policy/expiry configuration. No production configuration, live database write or deployment has been performed. The feature remains opt-in behind explicit server-side policy/expiry configuration. No production configuration, live database write or deployment has been performed.

## Verified existing approval capabilities

- The approval aggregate supports `draft`, `requested`, `approved`, `rejected`, `changes_requested`, `expired`, `revoked` and `consumed` states.
- Approval requests bind an exact action type, target resource, payload hash, policy version and expiry.
- Decisions are human-only; the requester cannot decide their own request. Rejection and requested changes require reasons, and requested changes require actionable findings.
- Consumption requires an exact match of action type, target and payload hash, and an unexpired approved request.
- The application service permits consumption only from a service or runtime-worker principal.
- Generic approval transitions use a tenant transaction. The `task.ready` approval path now invokes a task transition applier inside that same transaction.
- The task service now blocks `mark_ready` when immutable manager-plan provenance says `requires_ceo_approval=true`.
- Migration `20261206001000_task_readiness_decision_authorization.sql` adds a narrowly scoped `SECURITY DEFINER` helper. The runtime role receives only `EXECUTE`; the helper revalidates membership and locks active human executive assignments and `approval.decide` permission rows without granting broad RBAC-table update privileges.
- Existing migration `20261205000200_company_approval_foundation.sql` already registers `approval.decide` and grants it to the Founder & CEO. The main PostgreSQL proof must apply this existing durable approval migration before task/approval repository integration tests; it must not invent a duplicate permission migration.

## Implemented direction

Reuse the existing approval aggregate and CEO inbox rather than inventing a second approval table. A task readiness request is version-bound and idempotent for the exact task snapshot. The requester must be the task accountable owner. Pending snapshots lock task revisions; after changes are requested or rejected, the owner must revise the task before resubmitting. Expired requests can be replaced with a fresh snapshot.

A manager should request approval for the exact task contract. The request should target resource type `task` and the task ID, and bind a canonical payload hash over at least the task ID, source plan/work-item IDs, expected task version, deliverable, acceptance criteria, evidence requirement, risk and accountable owner. The snapshot should make the CEO review understandable without trusting mutable UI state.

A CEO decision should only authorize the exact requested readiness action. It must not assign a specialist, dispatch a worker, start execution or authorize unrelated external actions.

## Atomic decision boundary

For `task.ready`, the human CEO decision is the readiness action itself; no separate service consumer is needed. The repository operation:
1. Locks the approval request row; reads the payload snapshot without a row lock because the snapshot is append-only, protected by immutable triggers and unavailable for runtime UPDATE/DELETE.
2. Calls the narrowly scoped SECURITY DEFINER authorization helper to revalidate active human membership, an active executive role assignment and the `approval.decide` permission inside the transaction; the helper locks the relevant rows while the runtime role retains SELECT-only RBAC table access.
3. Locks the task, its acceptance criteria, approved plan link and referenced manager/specialist profiles.
4. Rechecks task version, exact canonical payload hash, plan provenance, action type, target and approval expiry.
5. Applies the domain `mark_ready` transition and updates the task version in the same transaction as the approval decision.
6. Writes the immutable approval event with the applied task ID, plan/work-item IDs and before/after versions.
7. Rolls back both the approval decision and task update if any validation or write fails.

The approval remains in the `approved` state because the human approver applied the exact state transition as part of the decision. The task version/state change prevents replay; this is not a reusable approval token.

Because the CEO is applying this exact readiness state transition as part of the approval action, this path does not use the generic service-only `approval.consume` operation. Any later external effect or worker execution must use a separate server-side service/runtime-worker principal and its own exact approval/admission gate. Never accept executor identity from the browser.

## Execution boundary

A successful `task.ready` approval and atomic transition still does not start work. Existing `execution.admit` authorization and the separate execution-run admission flow remain required. Specialist assignment, worker dispatch, external effects and independent review stay separate.

## Acceptance tests

- Only the accountable task owner can request readiness approval; the request is bound to the immutable task/provenance snapshot.
- Duplicate concurrent submissions for the same snapshot return the existing request; a different pending snapshot conflicts.
- Task edits are blocked while a readiness request is pending; changes-requested/rejected tasks must be revised before resubmission.
- A human executive with `approval.decide` can approve; the requester cannot approve their own request and non-executives are denied.
- Expired requests cannot be approved; expired requests can be replaced with a fresh snapshot.
- A stale task version or changed plan/profile provenance rolls back the decision and leaves the approval request pending.
- The task and approval event commit atomically; the event records the applied task ID and version transition.
- High-risk tasks remain Draft until the atomic approval-and-readiness operation succeeds.
- Ready state does not imply assignment, execution admission or completion.
