# PostgreSQL principal and tenant proof v0.1 — implementation record

- Date: 2026-12-03
- Status: Disposable integration proof passes on PostgreSQL 18.7; not production migrations
- Branch: `dev`
- Schema proof: `db/proof/001-principal-tenant-proof.sql`
- Seed data: `db/proof/002-seed.sql`
- Assertions: `db/proof/003-assertions.sql`
- Negative cases: `db/proof/negative/**`
- Runner: `scripts/test-postgres-proof.sh`
- CI: `.github/workflows/domain-core.yml`

## 1. What the proof exercises

### Principal registry and typed subtypes
- One `principals` registry with closed principal kind/status enums.
- Four typed subtype tables: human_users, agent_identities, service_principals and runtime_workers.
- Deferred constraint triggers verify exactly one subtype row exists and that its subtype matches the registry kind.
- Subtype updates check both old and new principal references.
- Principal deletion is restricted by subtype FKs; lifecycle changes use status/revocation instead.

### Organization membership and tenant-safe resource references
- Organizations have stable UUID identities.
- Principal membership is unique per organization/principal pair.
- Membership validity and revocation fields have check constraints.
- Projects carry organization_id and owner_principal_id.
- A composite FK requires the owner to have a membership row in the same organization.

### Row-level security
- RLS is enabled and forced on organizations, principal_memberships and projects.
- Policies use transaction-local `app.organization_id`.
- A non-login, non-superuser, non-BYPASSRLS runtime role is tested.
- A separate non-login, non-superuser table-owner role verifies that FORCE ROW LEVEL SECURITY applies to the owner.
- No tenant context returns no organization-scoped rows.
- Org one and org two see only their own rows.
- Cross-tenant writes are rejected.
- A reused psql connection does not retain the previous transaction's SET LOCAL tenant context.
- The generic tenant runtime role is not granted access to the global principals registry.

## 2. Negative database cases

The CI runner expects each of these SQL transactions to fail for the specific constraint reason:
1. Principal inserted without any subtype.
2. Second subtype added to an existing principal.
3. Subtype kind does not match registry kind.
4. Required subtype deleted.
5. Principal registry kind changed without matching subtype.
6. Subtype row reparented, leaving the old principal without a subtype and the new principal with a mismatch.

The shell runner verifies the expected PostgreSQL error message, rather than treating any SQL failure as a passing negative test.

## 3. Important findings

- A foreign key proves that a membership row exists; it does not prove that the membership is currently active. A revoked membership can remain referenced by an existing project. Every authorization decision must evaluate current membership status and validity.
- Composite tenant FKs prevent cross-organization relationships even if an application query forgets a tenant predicate.
- RLS with a transaction-local custom setting protects against accidental unscoped queries and pooled-connection context leakage. Because the application role can set custom GUC values, this mechanism alone does not defend against a fully compromised application process. The server must derive the setting from authenticated server-side identity and keep SQL access narrow.
- Global principal identity is not the same as tenant membership. The generic tenant runtime role is deliberately not granted direct access to the global registry in this proof.
- Runtime workers are not inserted as ordinary workforce memberships in the seed data. Their authority must remain attempt-bound.

## 4. Verification evidence

GitHub Actions run #48 completed successfully for schema/assertion commit `6f0ec9bdcc93cd8c60d15fa21401eab3d3870cf4`:
- Node.js 26.14.0 setup passed.
- TypeScript 7.0.2 strict type-check passed.
- All 93 domain tests passed; 0 failed.
- PostgreSQL 18.7 service initialized successfully.
- Schema and seed transactions passed.
- Tenant RLS, table-owner FORCE RLS, composite FK, membership uniqueness, pooled context reset and all six expected-failure subtype cases passed.

Workflow:
https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47084016363

## 5. What this proof does not implement

- It is not a production migration set.
- It does not implement the actual authentication provider or human identity mapping.
- It does not implement organization invitations, membership history events, roles, permissions, resource grants or delegation.
- It does not implement task/execution/approval tables.
- It does not implement a PostgreSQL application connection pool or transaction helper.
- It does not prove cross-process claim races, row-locking, lease renewal, fencing or transactional outbox/inbox.
- It does not implement production database roles, secrets management, backups, restore tests or operational monitoring.
- It does not establish multi-organization SaaS readiness.

The schema is a focused proof of principal subtype integrity, membership references and tenant RLS behavior only.

## 6. Next implementation gate

1. Define production database roles and grants from the full authorization matrix.
2. Add a provider-neutral PostgreSQL connection/transaction boundary using the selected `pg` driver.
3. Generate and commit a deterministic package lockfile before introducing runtime dependencies.
4. Implement production migration tooling only after the raw SQL proof is reviewed.
5. Add task, execution-run, attempt, approval, audit and outbox tables with tenant-safe composite FKs.
6. Implement an atomic claim/reclaim transaction using database row locking or compare-and-swap, and test two concurrent workers against PostgreSQL.
7. Prove transactionally coupled aggregate state + audit + outbox writes and duplicate inbox delivery.
8. Run the same database suite against PostgreSQL 19 before promoting it from compatibility lane to default.
9. Revisit principal identity scope, multi-organization deployment, RLS context trust and membership rejoin semantics before production.

This proof reduces uncertainty; it is not production security certification.
