# Atomic workspace import executor contract v0.1

- Date: 2026-12-06
- Status: Implemented on the feature branch; CI #428 passed. PostgreSQL-clock expiry hardening added 2026-12-08 and awaits fresh exact-head CI. Live Supabase deployment and production service-principal provisioning remain gated
- Branch: `feat/import-principal-approval-binding`
- Scope: one tenant-scoped PostgreSQL transaction for the exact human-approved workspace import

## Existing contracts inspected

- `withTenantTransaction` checks out one client, begins one transaction, sets `company_os_runtime`, applies transaction-local `app.organization_id`, and commits once. A failed COMMIT response raises `CommitOutcomeUnknownError`; the connection is released with the error and work must not be replayed blindly.
- `approval_requests` carries state, version, action, target, payload hash, policy version and expiry. `approval_payload_snapshots` is immutable. `approval_events` is append-only. `PostgresApprovalRepository.transition` already locks the approval row with `FOR UPDATE`, applies the pure lifecycle transition and writes the state change and event together.
- `workspace_import_ledger` is append-only and RLS-scoped. It uniquely constrains (organization, source workspace, source kind, source ID) and (organization, idempotency key). It binds each outcome to an approval request and payload hash. The schema comment explicitly requires target creation and ledger insertion in the same transaction.
- Project rows use `version`, owner/creator principal IDs and active/archived status. Task rows use `version`, project ID, creator/accountable owner, state and a separate ordered acceptance-criteria table.
- Existing project/task adapters each open their own tenant transaction. They cannot be composed for an all-or-nothing import. The executor must issue all SQL through the one client supplied by `withTenantTransaction`.

## Required public boundary

The browser/CEO interaction and the database consumer are two different principals:

- The authenticated human CEO may request execution only through a separately authorized application command. Human approval of the immutable import payload is necessary but is not itself permission to execute it.
- The command must not accept an organization, executor principal, target principal, payload hash, snapshot, plan or source inventory from the browser. Organization and human identity come from the verified session.
- The transaction executor must run as a server-configured, organization-member service principal. The service principal ID is resolved from trusted server configuration and verified against the database; it is never accepted from request JSON or model output.
- The service principal must be active, have an active tenant membership and hold an explicit approval.consume grant for the exact approval request. The CEO's role must not receive approval.consume.
- The CEO's permission to invoke this operation is the explicit critical permission `workspace_import.execute`, added to the permission catalog and granted to the active Founder CEO role by migration `20261206000100_workspace_import_execution_authorization.sql`. The human role does not receive `approval.consume`. The server-configured service principal must be separately provisioned as an active tenant member and receive a resource-scoped `approval.consume` grant for the exact approval request; test provisioning exists, but live organization provisioning is still a deployment prerequisite.
- The application service must re-check the human invocation permission and the service principal's approval.consume grant. The database transaction must lock/revalidate the service principal's active membership and the relevant grant so revocation cannot race the write.
- The execution command accepts only the authenticated human context and approval request ID/expected version. The service principal is derived server-side and passed internally to the executor.

The executor must load the approval and immutable snapshot from PostgreSQL inside the transaction. It must not accept a caller-constructed VerifiedWorkspaceImportApproval as authoritative.

## Transaction protocol

1. Start `withTenantTransaction(pool, context.organizationId, ...)`. Use one client only; do not call project/task repositories, open nested transactions or perform network calls in the callback.
2. Lock the exact `approval_requests` row by organization and request ID using `FOR UPDATE`. Require state `approved`, the expected version, action `company.workspace_import.commit`, the exact organization/workspace target and a future expiry according to PostgreSQL `clock_timestamp()`; the final consume UPDATE must recheck `expires_at > clock_timestamp()` after writes and immediately before recording consumption.
3. Load the immutable `approval_payload_snapshots` row for that approval. Recompute and verify the canonical snapshot, action/target/hash, preview hash, mapping contract, source fingerprints and reviewed decisions using the existing domain verifier. Require the approval row and snapshot columns to agree.
4. The application boundary re-checks the human `workspace_import.execute` permission and requires a verified human principal. Inside the transaction, lock and verify the configured service principal, its exact `approval.consume` resource grant, and every distinct mapped owner principal required by create actions. Use `company_os_lock_active_tenant_principals(organization_id, principal_ids)`, which calls `company_os_lock_active_tenant_memberships` to take sorted membership `FOR SHARE` locks and then sorted principal registry locks. Membership predicates include `status='active'`, `valid_from <= CURRENT_TIMESTAMP`, and `valid_until IS NULL OR valid_until > CURRENT_TIMESTAMP`. Do not rely on preview-time membership.
5. Reconcile ledger rows for the approval/source workspace before attempting writes. An existing complete set with matching source fingerprints, mapping version, preview hash, approval hash, idempotency keys, outcomes and target IDs is a replay result. Any partial, conflicting or mismatched set is a hard conflict; do not repair by overwriting immutable evidence.
6. Lock and validate every reused project/task target in the same organization. Require the reviewed target ID, expected version, permitted status and task parent relationship to match the approved plan. Never resolve a foreign-tenant UUID through an unscoped query.
7. Insert newly approved projects first. Validate active owner and creator memberships in this transaction. Use version zero and the approved mapped fields only. Record the generated IDs in an in-memory source-project-to-target map.
8. Insert newly approved tasks after their parent projects exist. Resolve parent IDs only from the just-validated existing project or the transaction-created map. Insert tasks in `draft`, with approved creator/accountable owner and supported description/title fields. Insert ordered acceptance criteria through `task_acceptance_criteria` using the same client and transaction.
9. For every project/task source record—including `skip` and `reuse` outcomes—append exactly one `workspace_import_ledger` row. Use the plan's deterministic idempotency key, source fingerprint, mapping contract version, preview hash, approval ID/hash, reviewed decision and actor. For reused records, expected and committed target versions must be identical. For created records, expected version is null and committed version is the inserted row version. Skips have no target/version fields.
10. Apply the approval `approved -> consumed` transition with the exact action, target and payload hash, increment the locked version, set consumer/time and insert the corresponding append-only `approval_events` row. The consume event reason must describe this atomic import commit, not provider reconciliation.
11. Commit once through `withTenantTransaction`. Any error before COMMIT rolls back target rows, criteria, ledger and approval consumption together.

## Lock ordering and concurrency

All executor instances must lock in the same order: approval row; executing/mapped principal membership rows sorted by principal UUID; reused project rows sorted by UUID; reused task rows sorted by UUID; then writes and ledger inserts. This avoids avoidable deadlocks between imports.

The approval row serializes concurrent attempts for one approval. Unique constraints on source identity and idempotency key are the final race guards across different approvals. Translate uniqueness violations into a typed import conflict only after the transaction has rolled back. Never treat a duplicate-key exception as proof that the prior operation matches this approval; read and compare the full ledger evidence in a fresh tenant transaction.

## Unknown COMMIT and replay recovery

If `CommitOutcomeUnknownError` is raised, return an outcome-unknown response containing only the approval/request correlation ID. Do not issue a second write attempt automatically.

A separate read-only reconciliation path must query the tenant ledger and approval state in a fresh transaction:
- all expected ledger rows match and approval is consumed with the expected payload hash: report committed;
- no ledger rows and approval remains approved at the original version: report not committed and allow an explicitly retried command;
- any partial set, conflicting fingerprint, consumed approval without the full ledger set, or ledger set without matching consumed approval: report an integrity conflict and require operator review.

The reconciliation read must not mutate or complete a partial import.

## Required error categories

- unauthorized actor / inactive executor membership;
- approval missing, wrong tenant, not approved, expired, revoked or consumed;
- approval version conflict or payload/snapshot mismatch;
- inactive/missing mapped owner membership;
- reused target missing, cross-tenant, wrong version, wrong status or wrong parent;
- duplicate source identity / idempotency conflict;
- unsupported approved data shape;
- transaction rollback;
- unknown COMMIT outcome;
- ledger/approval integrity conflict during reconciliation.

Do not expose SQL text, foreign-tenant existence, or provider credentials in HTTP errors.

## Verification gate before enabling the route

PostgreSQL integration tests must prove:
- successful mixed create/reuse/skip import with parent projects before tasks and ordered criteria;
- rollback after each injected failure point, including after project insert, task insert, criteria insert, ledger insert and approval event insert;
- two concurrent executions of one approval produce one committed result and one replay/conflict result, never duplicate writes;
- two different approvals racing for the same source identity or idempotency key cannot both commit;
- stale approval version, expired approval, revoked approval and wrong hash cannot write;
- membership revoked before execution blocks the import;
- reused project/task version drift, archived/inactive parent and cross-tenant targets block the import;
- complete replay returns the original outcome without mutation;
- partial/conflicting ledger evidence is never silently repaired;
- unknown COMMIT recovery covers committed, not-committed and integrity-conflict outcomes;
- RLS prevents cross-tenant reads/writes even when a foreign UUID is supplied.

CI #428 passed type-check, frontend build, domain/API tests, browser interaction/accessibility, PostgreSQL tenant/RLS proofs, migration verification, the real workspace-import execution integration proof, worker-instance and authorization-transaction proofs, and the PostgreSQL repository/transaction suite. The real integration proof covers atomic create with dependent task/criteria, concurrent execution/replay, rollback on injected ledger failure, active membership revocation and inactive principal status. Mocked repository tests additionally cover unknown-COMMIT reconciliation when committed, not committed and integrity cannot be proven. Remaining verification includes failure injection at every individual write stage, import-specific reused-target drift and cross-tenant negative cases, and independent security review. The endpoint remains disabled unless the runtime has a valid server-side executor principal configured; no production migration or live Supabase write is implied by CI.


### Runtime membership locking

Membership checks must call `company_os_lock_active_tenant_principals(organization_id, principal_ids)`. This narrowly scoped `SECURITY DEFINER` function verifies the transaction-local `app.organization_id`, calls `company_os_lock_active_tenant_memberships` to lock active membership rows in stable principal-ID order, then locks principal registry rows and confirms active status. The outer function returns a boolean; the inner function returns only matched membership IDs. The `company_os_runtime` role retains read-only membership privileges; do not grant it `UPDATE` merely to make `FOR SHARE` work.


### PostgreSQL clock expiry hardening — 2026-12-08

The executor now obtains both its initial verification timestamp and final consumption timestamp from PostgreSQL `clock_timestamp()` inside the same tenant transaction. It no longer relies on the Node.js process clock for the import execution decision. The approval consume UPDATE independently requires `expires_at > clock_timestamp()`; if the request expires while the target/ledger work is being prepared, the UPDATE returns no row and the transaction rolls back every target, criterion, ledger and approval change.

A PostgreSQL integration case creates an approval whose controlled request/decision timestamps are valid but whose expiry is already in the past according to the database clock. Execution must reject it and leave the approval at its original version with zero target and ledger rows. The success case also asserts the recorded `consumed_at` precedes `expires_at`. This change requires a fresh full CI run on the updated PR head; the earlier CI #428 does not cover it.
