# Task application and PostgreSQL repository v0.1

- Date: 2026-12-04
- Status: Implemented prototype on `dev`; not a production migration or complete task API.
- Scope: Auth-context-bound create/read/transition use cases and a tenant-scoped PostgreSQL adapter.

## Implemented

- `TaskService` derives organization and creator identity from `OrganizationContext`; request payloads cannot choose either.
- Authorization is checked before resource lookup or mutation. Read checks the exact task resource.
- Permission mapping is explicit: create → `task.create`; read → `task.read`; assign → `task.assign`; cancel → `task.cancel`; start → `execution.admit`; other supported lifecycle changes → `task.update`.
- Task lifecycle rules remain in the pure `transitionTask` domain function.
- The service persists only a successful domain transition and reports compare-and-swap misses as version conflicts.
- `PostgresTaskRepository` uses the tenant transaction helper and relies on transaction-local RLS context.
- Create verifies that the parent project is active in the same organization and checks active membership for the creator and optional accountable owner.
- Update checks active membership for an accountable owner and assignee independently.
- Task rows and ordered acceptance criteria are written in one transaction; criteria are replaced atomically with the task aggregate.
- Updates use `WHERE organization_id = ... AND id = ... AND version = expectedVersion`; a missing returned row is a concurrency conflict.
- Tenant/project relationships and table/column names match the disposable SQL proof `db/proof/004-task-project-proof.sql`.

## Deliberately gated

- `submit_for_review` is not enabled: evidence references are not yet verified against an immutable evidence registry.
- `review` is not enabled: the proposed permission vocabulary has `task.review.submit` and `task.review.override`, but does not define an ordinary independent-review decision permission. The override permission is not silently repurposed.
- The repository does not create audit events or outbox events. ADR 0008 remains proposed and no approved write contract exists.
- Execution start requires `execution.admit`; this repository does not mint or validate an execution run. A caller must only issue this transition after a separately authorized/admitted run exists.
- Resource-level policy implementation is injected through the authorization port; this change does not claim a production policy engine exists.
- No authenticated HTTP routes or browser workspace integration are added in this increment.
- The SQL proof is disposable test schema only. No production migration is introduced.

## Verification boundary

The application service has focused unit tests for tenant/creator derivation, deny-before-read/write, resource authorization, valid transitions, stale versions, compare-and-swap misses, execution admission permission, and review gating. A dedicated PostgreSQL integration suite now exercises repository create/read, tenant isolation, compare-and-swap updates, active-membership/project checks and transaction rollback for invalid acceptance-criteria replacement. The suite runs through the existing `test:postgres` command after the disposable schema proof. CI is the authoritative verification for this suite.

## Next integration gate

Before exposing HTTP routes, add repository integration tests against the disposable schema, wire the authorization and identity dependencies, define safe error mapping, and test authenticated cross-tenant denial. Before enabling review, approve a distinct reviewer-decision permission and implement evidence artifact verification. Before claiming auditable lifecycle changes, approve and implement the transactional audit/event contract.
