# Tenant PostgreSQL transaction helper v0.1 — implementation record

- Date: 2026-12-03
- Status: Source and tests committed; PostgreSQL integration CI passed
- Branch: `dev`
- Source: `src/infrastructure/postgres/tenant-transaction.ts`
- Unit tests: `test/tenant-transaction.test.mjs`
- PostgreSQL integration tests: `test/postgres/tenant-transaction.integration.test.mjs`
- Runtime driver: `pg@8.23.1`
- TypeScript compiler: `typescript@5.9.3`
- Lockfile: `package-lock.json`

## 1. What exists

`withTenantTransaction(pool, organizationId, work)`:
- validates the organization ID as a UUID before acquiring a connection;
- checks out one PoolClient;
- begins a transaction on that client;
- switches to the non-login `company_os_runtime` role using `SET LOCAL ROLE`;
- sets `app.organization_id` with parameterized `set_config(..., true)`, making the setting transaction-local;
- runs callback queries on that same client;
- commits on success;
- rolls back on work failure;
- releases the client exactly once;
- discards the client if rollback fails;
- reports `TransactionRollbackError` with both original and rollback errors;
- treats any failed COMMIT response as `CommitOutcomeUnknownError` and discards the client, requiring reconciliation before retry.

The callback type exposes only the query surface at compile time. It must not issue transaction-control statements, release the client, call external services or bypass the shared transaction boundary.

## 2. Verification

GitHub Actions run #67 completed successfully for commit `95e4bd55c0c15e4e9246d9401a1c3dba67ea1e8c`:
- `npm ci --ignore-scripts --no-audit --no-fund` passed using the committed lockfile;
- TypeScript 5.9.3 strict type-check passed;
- all 98 domain/unit tests passed;
- PostgreSQL 18.7 principal/tenant SQL proof passed, including six expected-failure subtype cases;
- all 6 live PostgreSQL transaction-helper integration tests passed.

Workflow:
https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47085861430

## 3. What the tests prove

Unit tests:
1. Same client is used for BEGIN, tenant set_config, work and COMMIT.
2. Tenant UUID validation happens before connection acquisition.
3. Work failure rolls back and preserves the original error.
4. Rollback failure discards the client and preserves both errors.
5. COMMIT failure becomes an unknown outcome and the connection is discarded.

Live PostgreSQL integration tests:
1. The application login is neither superuser nor BYPASSRLS.
2. Org one sees only its own project inside a tenant transaction.
3. Org two sees only its own project.
4. Transaction-local tenant context does not leak when the same pooled connection is reused.
5. Rollback resets tenant context on the same pooled connection.
6. Cross-tenant writes are rejected by RLS through the application login.

## 4. Security and correctness limits

This helper does not:
- authenticate a user or prove the caller is entitled to the organization ID;
- enforce role/resource grants, delegation or approval;
- protect against a fully compromised application process that can set another custom GUC;
- implement a production pool factory, connection limits, TLS or pooler configuration;
- implement identity/global-principal access;
- implement migrations or schema version management;
- implement aggregate repositories, optimistic concurrency or task/attempt claim locking;
- atomically persist aggregate state, audit and outbox records;
- reconcile an unknown commit by itself;
- prevent a callback from performing external network calls at runtime.

The connection pool must authenticate as a restricted login that is a member of `company_os_runtime`; the helper switches to that non-login role for each transaction. The caller must pass an organization ID resolved from authenticated server-side authorization. A failed commit must be reconciled using a durable command/idempotency ID before any retry. RLS remains defence in depth, not the entire authorization system.

## 5. Next gate

Build the first repository/transaction service for TaskExecutionRun + ExecutionAttempt:
- version-checked aggregate reads/writes;
- atomic claim/reclaim and monotonic generation allocation;
- task/run/attempt/audit/outbox writes in one transaction;
- real two-connection concurrency tests;
- stale generation rejection;
- commit ambiguity reconciliation by command ID.

Do not connect coding agents or GitHub provider credentials until these database invariants pass.
