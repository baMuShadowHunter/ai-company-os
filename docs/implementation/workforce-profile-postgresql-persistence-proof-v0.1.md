# Workforce profile PostgreSQL persistence proof v0.1

- Status: disposable PostgreSQL schema proof; not a production migration
- Tenant boundary: organization-scoped keys and foreign keys, plus FORCE RLS on profile and charter-history tables

## Schema contract proved

- Workforce positions are separate from canonical human/AI principals.
- Profiles record department, executive/manager/specialist level, reporting-line reference, assignment, lifecycle status, charter JSON, charter version and optimistic version.
- Composite foreign keys prevent reporting-line references and assigned principal memberships from crossing organizations.
- Charter history is stored as separate versioned records with an attributable organization member.
- Profile and charter history use transaction-local organization RLS context.
- SQL proof checks schema constraints, tenant visibility and cross-tenant reference rejection.

## Important limitations

This is a disposable proof schema, not a production migration. The application repository adapter is not yet implemented. Active membership, manager eligibility and reporting-cycle validation must also be enforced by the application transaction; the foreign keys alone do not prove those properties. The authorization matrix remains proposed, and no authenticated workforce HTTP API or AI runtime is implied.
