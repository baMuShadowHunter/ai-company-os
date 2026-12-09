# Source import identity and replay decision — implementation record v0.1

- Date: 2026-12-05
- Status: Pure domain implementation and unit tests plus verified append-only PostgreSQL ledger schema; read-only repository and reconciliation API are implemented; transactional target writer is not implemented
- Branch: `dev`
- Source: `src/domain/source-import-identity.ts`
- Tests: `test/source-import-identity.test.mjs`
- Related: ADR 0018, approval domain core, tenant PostgreSQL transaction helper

## Implemented

- Validates the source identity tuple: organization UUID, persisted source workspace ID, source record kind (`project` or `task`) and source record ID.
- Normalizes organization UUID casing and rejects whitespace-ambiguous or oversized source identifiers.
- Canonicalizes JSON source payloads with deterministic object-key ordering while preserving array order.
- Rejects unsupported values rather than silently omitting/coercing them: undefined, non-finite numbers, cycles, sparse arrays, accessors, symbols and non-plain objects.
- Computes a SHA-256 fingerprint on the server-side from canonical source content plus the mapping-contract version.
- Decides whether an existing identity/request key is a safe replay, a new insert candidate or a conflict requiring review.
- Treats changed content under an existing source identity as a conflict; it does not create a second target.
- Treats an idempotency key reused for a different identity or payload as a conflict.

## Explicit boundaries

This is pure domain logic plus an append-only database schema and read-only reconciliation repository, not yet a target-write persistence guarantee. A future transaction writer must:
1. Load identity and idempotency-key matches inside one tenant-scoped transaction.
2. Enforce unique constraints on both organization-scoped keys in PostgreSQL; the pure lookup cannot prevent concurrent races.
3. Insert the target and ledger row in the same transaction.
4. Reconcile unknown COMMIT outcomes from the durable ledger before retrying.
5. Store the exact preview hash and a verifiable approval record, not an arbitrary client-supplied approval ID.
6. Revalidate the cloud target version and current authorization immediately before writing.
7. Keep the migration write API disabled until approval persistence, approver authorization and audit evidence are implemented and verified.

The module does not create cloud records, trust client fingerprints, authenticate users, authorize tenants, verify approvals or claim exactly-once external execution.

## Verification target

GitHub Actions must run the new source-identity tests and the existing full domain/API, type-check, build, browser and PostgreSQL proof suite. This record will be updated with the exact run evidence after CI completes.

## Read-only PostgreSQL reconciliation adapter

A tenant-scoped read adapter now loads both source-identity and idempotency-key matches from the immutable ledger in one repeatable-read transaction. The pure replay decision function can therefore reconcile a previously committed result or fail closed when the two unique-key lookups resolve to different rows. This adapter does not insert targets or ledger rows and does not enable sync.
