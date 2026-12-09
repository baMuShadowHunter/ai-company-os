# PostgreSQL application access contract v1

- Date: 2026-12-03
- Status: Proposed implementation contract; narrow tenant transaction helper implemented, aggregate repositories/migrations not implemented
- Scope: safe application access to PostgreSQL for the first coding-task vertical slice
- Related: PostgreSQL tenant proof v0.1, database schema blueprint v0.1, RLS contract, identity/authorization contract, execution lease/fencing contract, reliable event delivery contract, ADR 0005, ADR 0006, ADR 0008

## 1. Purpose

The disposable PostgreSQL proof establishes that the chosen principal/subtype, membership, composite-FK and RLS patterns can work on PostgreSQL 18.7. This contract defines the application boundary needed to use those properties safely.

It does not select a hosting provider, connection pooler, authentication provider, ORM, query builder or final migration tool. It does not claim a production database adapter exists.

## 2. Provisional driver and query approach

Driver prototype: `pg` / node-postgres 8.23.1 (MIT), pinned in `package.json` and `package-lock.json`; the tenant transaction helper passes PostgreSQL 18.7 integration tests. Production adoption remains subject to dependency audit, connection/pooler configuration and broader persistence tests.

Initial query approach:
- parameterized SQL through the driver;
- hand-reviewed SQL as the canonical database schema/migration source;
- no ORM in the first persistence increment;
- no direct worker database access;
- no database credentials in prompts, model context or agent tools.

Why:
- the current schema uses PostgreSQL-specific deferred constraint triggers, RLS, composite FKs, partial unique indexes, row locks and transaction-local context;
- direct SQL keeps the exact security and concurrency behavior inspectable;
- an ORM/query builder can be reconsidered after actual query patterns and migration behavior are benchmarked.

The driver and TypeScript packages are exact-version pinned in the committed lockfile. The migration package remains unselected and must be pinned only after its locking/recovery behavior is tested.

## 3. Connection and role boundaries

Separate roles by capability:
- schema/migration owner: owns schema objects and applies reviewed migrations; never used by the running application;
- tenant application role: non-superuser, non-table-owner, NOLOGIN/NOBYPASSRLS where possible through a narrowly scoped login/role arrangement;
- identity service role: explicit access to the global principal registry and authentication mappings; not exposed to general tenant request handlers;
- reporting role: read-only, explicitly scoped;
- execution workers: no PostgreSQL credentials or network route to the control-plane database.

Exact login-role inheritance and service separation must be proven with PostgreSQL role tests. Do not use superuser, table-owner or BYPASSRLS credentials for normal requests.

The generic tenant runtime role must not gain broad access to global principal identity tables merely because tenant-owned tables reference them through FKs.

## 4. Pool and transaction contract

- One configured pool per application process, not a new pool per request.
- Pool size is an operational setting derived from total replica count, database connection budget and measured workload. Do not guess a production max size.
- All statements in one transaction must use the same checked-out client.
- Never use `pool.query` for statements that are meant to participate in an existing transaction.
- Transactions must be short. Never call an LLM, GitHub, a browser, a remote agent runtime or any other network provider while holding a database transaction open.
- A checked-out client is released in a finally path. If rollback or connection protocol state fails, discard the client rather than returning a potentially poisoned connection to the pool.
- Bound transaction duration with explicit statement/lock/idle-in-transaction timeout policies after workload measurement.

Implemented prototype: [tenant PostgreSQL transaction helper v0.1](../implementation/tenant-postgresql-transaction-helper-v0.1.md) and [source](../../src/infrastructure/postgres/tenant-transaction.ts). The outline below describes the required behavior; the production-grade repository boundary is not complete.

Conceptual transaction helper:

```ts
const client = await pool.connect();

try {
  await client.query("BEGIN");

  // Derive organizationId from authenticated server-side context.
  // set_config(..., true) makes the value transaction-local.
  await client.query(
    "SELECT set_config('app.organization_id', $1, true)",
    [verifiedOrganizationId],
  );

  const result = await work(client);

  await client.query("COMMIT");
  return result;
} catch (error) {
  // Attempt rollback; if rollback fails, discard the client.
  throw error;
} finally {
  // Release exactly once; destroy the client if protocol state is uncertain.
  client.release();
}
```

This is a conceptual outline, not a complete production database adapter. The prototype helper preserves original/rollback errors, releases or discards the client once, treats COMMIT failure as unknown, and has live PostgreSQL pool-reuse tests. Connection loss during COMMIT still requires application-level idempotency reconciliation.

## 5. Tenant context and RLS

- Authenticate the request first.
- Resolve the principal and active organization membership from trusted server-side records.
- Authorize the requested action and resource before issuing the command.
- Begin a transaction and set tenant context transaction-locally using a parameterized `set_config('app.organization_id', $1, true)` call.
- Perform all tenant-scoped reads/writes on that same client/transaction.
- Commit/rollback; transaction-local context must reset automatically.
- Never accept organization_id as proof of identity or authorization.
- Never use session-level tenant settings in a pooled application connection.
- Missing tenant context must return no tenant-owned rows under RLS.
- Background jobs, webhook handlers and scheduled tasks must resolve and validate organization scope independently; they do not inherit browser request context.

Important security limit: a custom PostgreSQL setting can be set by a database session. RLS based on this setting protects against accidental missing tenant predicates and connection-context leakage, but it does not contain a fully compromised application process that can set another tenant ID. Application authorization, narrow roles, broker boundaries, audit and credential isolation remain necessary.

Global identity operations use a separate, explicit identity-service boundary; they must not silently bypass tenant authorization from ordinary request code.

## 6. Atomic aggregate transition pattern

For every mutable aggregate:
1. Start a transaction.
2. Set verified tenant context if tenant-scoped.
3. Load the aggregate under tenant scope.
4. Compare expected version and allowed current state.
5. Apply deterministic domain transition.
6. Update the aggregate with a version compare-and-swap predicate.
7. Insert audit record and outbox event in the same transaction.
8. Commit.
9. Publish outbox events asynchronously after commit.

The application must not write the new aggregate state and then separately attempt to write audit/outbox records.

For example, an update must be guarded by both identity and expected version:
`UPDATE ... SET version = version + 1 WHERE organization_id = $1 AND id = $2 AND version = $3`.
Zero updated rows means conflict/not found under tenant scope; reload and re-evaluate rather than replaying a stale command.

## 7. Execution claim, lease and fencing transaction

A future claim transaction must:
- lock the TaskExecutionRun ownership row or use an equivalent atomic compare-and-swap;
- verify the run is Queued, not cancelled, within attempt budget and within concurrency policy;
- allocate a generation strictly greater than the last committed generation;
- create the ExecutionAttempt and bind the worker identity;
- persist only a token digest, not the raw claim token;
- calculate lease expiry from the database clock;
- update run current-attempt/current-generation state;
- append audit and outbox records;
- commit before the worker receives a usable claim response.

Renewal must validate attempt ID, worker ID, token digest, current generation, active state and unexpired lease. A stale generation cannot renew after a successor wins.

Do not use an application-host timestamp as the authority for lease expiry. PostgreSQL `now()`/`CURRENT_TIMESTAMP` is fixed at transaction start; compare the semantics of `clock_timestamp()` and transaction duration before choosing the database-time expression for claim/renew. The claim/renew transaction must remain short.

Fencing a row does not kill the old process. Runtime containment/workspace isolation is a separate requirement before a new writer reuses any workspace.

## 8. External side effects and event delivery

- Never perform GitHub merge, deploy, email, payment or other external side effects inside a database transaction and assume the operation is atomic with PostgreSQL.
- Persist an ExternalAction proposal/authorization/idempotency key before dispatch.
- The broker rechecks principal, membership, resource grant, delegation, approval payload hash, current generation and budget immediately before dispatch.
- Provider timeout or connection loss enters reconciliation; do not blindly retry.
- State change + audit + outbox is one database transaction.
- Outbox delivery is at-least-once; inbox consumers deduplicate by event ID.
- Do not claim exactly-once delivery.

## 9. Error and retry handling

- Preserve PostgreSQL SQLSTATE and constraint names in internal structured errors.
- Map expected domain conflicts to safe application error codes; do not expose raw SQL or protected resource existence to unauthorized callers.
- Retry serialization/deadlock/connection failures only through a bounded, idempotent retry policy.
- Do not blindly retry unique violations, FK violations, RLS denials, check violations or authorization failures.
- For uncertain commit outcomes, reconcile by command/idempotency ID before replay.
- A client connection with uncertain protocol state is discarded from the pool.

## 10. Migration and pooler boundary

Canonical schema changes are reviewed SQL files. The current candidate migration runner is node-pg-migrate 9.0.0, but it is not selected until its lock/recovery behavior is tested.

- Migrations run using a dedicated migration role and a direct connection or pooler mode that preserves the runner's advisory-lock assumptions.
- Do not run migrations through transaction pooling if the runner relies on session-level advisory locks.
- Application runtime roles have no DDL privileges.
- Migration execution is serialized and audited.
- Non-transactional migration steps require explicit justification and recovery instructions.

## 11. Required integration tests

Before the database adapter is considered usable:
1. A transaction uses one checked-out client for BEGIN, set_config, query and COMMIT.
2. Tenant context is reset after COMMIT and ROLLBACK on a reused pooled connection.
3. Missing context returns no tenant rows.
4. Cross-tenant read/write is denied under the exact runtime role.
5. Table owner and runtime roles are non-superuser/non-BYPASSRLS and RLS is forced where required.
6. Cross-tenant composite FKs reject inconsistent relationships.
7. Revoked/expired membership is denied by application authorization even while its row remains referenced.
8. Two simultaneous workers cannot claim one execution run generation.
9. Renewal racing reclaim cannot revive a stale generation.
10. Cancel racing completion produces one serialized valid outcome.
11. Aggregate state, audit and outbox either all commit or all roll back.
12. Duplicate outbox delivery is safe.
13. Provider timeout after success is reconciled without a duplicate external action.
14. Connection loss during COMMIT is reconciled by idempotency key.
15. Worker cannot connect directly to the database.

Use PostgreSQL integration tests, not mocks, for these guarantees.

## 12. Unresolved operational choices

- database hosting/provider and failover topology;
- direct connection versus PgBouncer/other pooler and pooling mode;
- connection budget and per-process pool size;
- TLS/certificate rotation;
- statement, lock, idle-in-transaction and connection timeouts;
- backup/restore and point-in-time recovery objectives;
- PostgreSQL 18 baseline and PostgreSQL 19 compatibility promotion criteria;
- migration runner final selection;
- application and identity service deployment separation.

These decisions are not needed to keep the pure domain core independent. They are required before production connection configuration.

## 13. References

- node-postgres transaction semantics: https://node-postgres.com/features/transactions
- node-postgres pooling: https://node-postgres.com/features/pooling
- PostgreSQL row security: https://www.postgresql.org/docs/18/ddl-rowsecurity.html
- PostgreSQL SET / SET LOCAL: https://www.postgresql.org/docs/18/sql-set.html
- PostgreSQL configuration functions / set_config: https://www.postgresql.org/docs/18/functions-admin.html
- PostgreSQL date/time functions: https://www.postgresql.org/docs/18/functions-datetime.html
- PostgreSQL explicit locking: https://www.postgresql.org/docs/18/explicit-locking.html
- PostgreSQL transaction isolation: https://www.postgresql.org/docs/18/transaction-iso.html
- node-pg-migrate migrations and locking: https://salsita.github.io/node-pg-migrate/migrations/

This is an implementation contract. A narrow transaction helper is implemented and integration-tested; aggregate repositories, production migrations, connection operations and full authorization enforcement are not implemented.
