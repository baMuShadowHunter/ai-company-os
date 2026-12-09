# Tenant-scoped import principal directory reader v0.1

- Date: 2026-12-05
- Status: Read-only application port and PostgreSQL adapter with unit tests; not yet wired into an import HTTP route or approval service.
- Source: `src/application/imports/import-principal-directory.ts`, `src/infrastructure/postgres/postgres-import-principal-directory-reader.ts`
- Tests: `test/postgres-import-principal-directory-reader.test.mjs`

## Security contract

- Organization scope is passed by the authenticated server-side caller; the adapter rejects malformed UUIDs before acquiring a connection.
- Uses the restricted `company_os_runtime` database role through the existing tenant transaction helper.
- Uses a read-only repeatable-read transaction and transaction-local `app.organization_id` RLS scope.
- Returns only principals whose organization membership is active and within its validity window, and whose canonical principal status is active.
- Never accepts organization or principal identity from arbitrary request-body fields.
- Duplicate, malformed or unexpectedly inactive rows fail closed and roll back the read transaction.

## Deliberate limitation

The adapter returns canonical IDs and active status only. It does not infer human-readable labels or use workforce profile names as identity. A later UI may display verified profile metadata as a convenience, but the selected mapping must remain bound to the canonical principal UUID. The authenticated caller must enforce the appropriate import/mapping permission before exposing this directory.

## Not yet complete

This read port does not create or approve mappings, does not prove the actor is the Founder, and does not write cloud data. It must be connected to a permission-checked import application service and the immutable approval snapshot. The same active-membership check must be repeated inside the atomic import transaction to close the time-of-check/time-of-use gap.
