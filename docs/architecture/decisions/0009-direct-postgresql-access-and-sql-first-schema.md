# ADR 0009: Direct PostgreSQL access and SQL-first schema for the first persistence slice

- Date: 2026-12-03
- Status: Proposed — requires review before production adoption
- Decision owners: Founder/CEO approval; implementation owner to validate with CI evidence
- Related: ADR 0005, ADR 0006, ADR 0008, PostgreSQL application access contract v1, PostgreSQL principal/tenant proof v0.1, first executable stack compatibility research

## Context

The first PostgreSQL proof now demonstrates:
- principal registry plus typed subtype integrity through deferred constraint triggers;
- organization membership and tenant-safe composite foreign keys;
- RLS under a non-superuser runtime role;
- FORCE RLS for a non-superuser table owner;
- transaction-local tenant context and pooled-session reset;
- negative tests for missing/duplicate/mismatched/deleted/reparented subtype rows.

The production schema will also require PostgreSQL-specific constraints, row locking, atomic generation allocation, RLS, audit/outbox transactions and provider-action reconciliation. No ORM or query builder has been proven to improve this work without obscuring the exact SQL semantics.

## Proposed decision

For the first application persistence increment:

1. Use node-postgres (`pg`) as the PostgreSQL protocol driver, with exact package version and transitive dependencies committed in a lockfile before application use. A narrow tenant transaction helper now demonstrates this boundary.
2. Use hand-reviewed SQL as the canonical source for schema and migration changes.
3. Do not introduce an ORM in the first persistence increment.
4. Keep the query layer direct SQL initially. Benchmark Kysely later if typed query composition materially improves safety or maintainability.
5. Use one checked-out PoolClient for each transaction; do not mix `pool.query` into an active transaction.
6. Set tenant context transaction-locally from authenticated server-side context, never from model/worker/user claims.
7. Keep schema ownership/migrations separate from application runtime; runtime roles are non-superuser and non-BYPASSRLS.
8. Keep workers away from the control-plane database; all worker state changes pass through authenticated control-plane APIs/brokers.
9. Do not choose the production pooler, hosting provider, pool size, API framework or migration runner in this ADR.

The package `pg` 8.23.1 is now pinned in the committed lockfile and the tenant transaction helper passes PostgreSQL 18.7 integration tests. This validates a narrow prototype, not the complete database access decision. TypeScript 5.9.3 is pinned for the current prototype. PostgreSQL 19 compatibility remains a later gate.

## Alternatives considered

### Kysely
MIT-licensed typed SQL query builder. It remains the first query-layer candidate if handwritten query mapping becomes error-prone. It does not eliminate raw SQL for advanced PostgreSQL DDL/RLS/trigger definitions. Its migration/locking behavior must be tested against the selected pooler.

### Drizzle
Apache-2.0 typed ORM/query builder with PostgreSQL support. Current stable and 1.0 RC APIs must not be conflated. RLS API/version maturity and generated migration output need a separate compatibility proof.

### Prisma
Mature developer experience, but the current Prisma 8 line is a release candidate in this research snapshot. It is not the baseline for the first security-sensitive PostgreSQL proof.

### Full ORM-first schema
Rejected for the first persistence increment because the canonical schema needs explicit deferred constraint triggers, custom policies, composite FKs, partial indexes and locking semantics. Re-evaluate only with evidence.

## Consequences

Positive:
- Exact SQL behavior is inspectable and reviewable.
- RLS, triggers, FKs and lock semantics remain first-class.
- No ORM schema drift or generated DDL is introduced before the schema stabilizes.
- The domain core stays independent of database libraries.
- A small adapter boundary can be tested against PostgreSQL 18 and 19.

Costs:
- More explicit SQL and row mapping.
- Type safety for query result shapes must be maintained deliberately.
- Migration lifecycle, schema drift checks and query conventions require discipline.
- The application must not bypass the shared transaction helper.

## Required proof before adoption

1. Exact `pg` and TypeScript dependencies are pinned in a committed npm lockfile; `npm ci` is verified in CI.
2. A narrow transaction helper with rollback/discard semantics and same-client guarantees is implemented.
3. Transaction-local tenant context, pool reuse, rollback and RLS are tested on PostgreSQL 18.7.
4. Still required: expected-version updates and concurrent task-execution claims with real PostgreSQL.
5. Still required: transactional state + audit + outbox proof.
6. Still required: application-level SQLSTATE mapping and uncertain COMMIT reconciliation by command ID.
7. Add PostgreSQL 19 compatibility before promoting 19.
8. Complete package license/dependency/security-advisory review.
9. Benchmark direct SQL against Kysely using representative queries before deciding whether to add a query builder.

## Not decided

- Production migration runner (node-pg-migrate remains a candidate).
- Database hosting, pooler and pooling mode.
- Connection pool sizing/timeouts.
- API framework and service topology.
- PostgreSQL 19 promotion.
- Whether the final product is single-company or hosted multi-organization SaaS.

This ADR remains proposed. The driver and a narrow transaction helper are implemented as a prototype, but the full persistence adapter and production database operations are not approved or complete.
