# Workforce profile PostgreSQL persistence v0.2

- Status: tenant-scoped PostgreSQL repository adapter implemented; disposable schema proof retained as a test fixture.
- Runtime role: `company_os_runtime`.
- Persistence boundary: one tenant transaction per repository operation.

## Implemented

- Create, exact-profile read and deterministic directory listing.
- Persist a workforce position and its initial charter-history row in one transaction.
- Require active organization membership for the acting principal and any assigned principal.
- Revalidate reporting-manager existence, active status, eligible role level and cycle-free ancestry inside the persistence transaction.
- Serialize hierarchy writes per organization with a transaction-scoped advisory lock.
- Use expected-version compare-and-swap for profile updates.
- Append a charter-history version in the same transaction as a profile update, attributed to the acting principal supplied by the application service.
- Keep charter history append-only for the runtime role: it receives SELECT/INSERT, not UPDATE/DELETE.
- Preserve tenant RLS context through `withTenantTransaction`.

## Verification

PostgreSQL integration coverage includes create/read/list, tenant invisibility, active actor membership, cross-organization manager rejection, initial charter attribution, charter revision, stale-write rejection and rollback when charter version advancement is invalid.

## Boundaries not yet implemented

- This is a repository adapter and disposable schema proof, not a production migration framework.
- The service still depends on an injected authorization port; no production policy evaluator or authenticated workforce HTTP routes are wired.
- Department identifiers are bounded text references, not a managed Department aggregate with lifecycle and ownership.
- No event outbox, audit stream, model-backed AI employee or orchestration runtime is implied.
