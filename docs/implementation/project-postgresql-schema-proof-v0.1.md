# Project PostgreSQL schema proof v0.1

- Date: 2026-12-03
- Status: Disposable PostgreSQL proof only; not a production migration
- Domain contract: [Project lifecycle v0.1](project-domain-lifecycle-v0.1.md)
- Schema fixture: `db/proof/001-principal-tenant-proof.sql`
- Seed: `db/proof/002-seed.sql`
- Assertions: `db/proof/003-assertions.sql`

## Schema exercised

The disposable project table now matches the proposed Project domain's core fields:
- organization-scoped UUID identity;
- stable key and display name;
- owner and creator principal references;
- active/archived status;
- optimistic version;
- creation/update timestamps.

Constraints prove:
- project key uniqueness is scoped to organization;
- key and name formats are bounded;
- version is non-negative;
- owner and creator must have membership rows in the same organization;
- existing forced tenant RLS continues to isolate projects.

## Important distinction

The membership foreign keys prove relational membership-row existence only. They do not prove that membership is currently active. The application must check current membership status at command time. A revoked membership does not delete or invalidate historical project ownership.

The fixture's project schema is a contract proof, not an approved migration. The existing MVP documents still require a migration runner decision, application repository/use cases, atomic audit/outbox writes and real route authorization before project persistence can be called implemented.
