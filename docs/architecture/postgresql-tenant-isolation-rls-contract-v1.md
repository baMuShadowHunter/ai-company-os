# PostgreSQL tenant isolation and RLS implementation contract v1

- Date: 2026-12-03
- Status: Proposed implementation contract; validate against the selected PostgreSQL version, driver and pooler before migrations
- Related: ADR 0005, authorization-matrix-v1.md, logical-entity-relationship-model-v1.md, threat-model-v1-2026-12-03.md

## 1. Purpose and security claim

Use PostgreSQL Row-Level Security (RLS) as defense in depth for organization-scoped rows. RLS is not the authorization system by itself: the control plane must authenticate the principal, resolve active organization membership and resource scope, and make an explicit policy decision before executing a command.

The database boundary should make accidental omission of an organization predicate fail closed for ordinary application roles. It must not imply that a compromised application role, database owner, superuser or role with BYPASSRLS is contained by RLS.

## 2. Recommended role separation

| Role | Purpose | Required restrictions |
|---|---|---|
| schema_owner | Owns schemas/tables and runs controlled migrations | NOLOGIN; not used by application |
| app_runtime | Serves authenticated control-plane requests | NOBYPASSRLS; not table owner; no superuser; no DDL |
| worker_runtime | Reads/writes only worker-facing execution records through narrowly granted interfaces | NOBYPASSRLS; no access to general company or knowledge tables |
| ingestion_runtime | Runs connector ingestion and ACL synchronization | No broad user impersonation; source-specific installation grants |
| reporting_runtime | Runs explicitly approved aggregate/reporting queries | Read-only and separately scoped; no implicit RLS bypass |
| break_glass_admin | Emergency operator access | Disabled/short-lived, strongly authenticated, separately audited |

Do not grant membership in the owner or bypass roles to runtime roles. Avoid SECURITY DEFINER helpers unless their owner, search path, exposed arguments and privilege effects are reviewed.

## 3. Transaction-local organization context

At the start of every database transaction, trusted server-side code must set the authenticated organization context using a transaction-local setting:

    BEGIN;
    SELECT set_config('app.current_organization_id', $1, true);
    -- all tenant-scoped queries for this request/operation
    COMMIT;

The third argument to set_config makes the setting local to the transaction. The value must come from the server's verified membership/authorization result, never directly from a request body, URL parameter, prompt or agent-generated tool argument.

Use a fail-closed expression for missing or malformed context. Example policy expression:

    organization_id =
      NULLIF(current_setting('app.current_organization_id', true), '')::uuid

A missing setting evaluates to NULL and therefore does not match a tenant UUID. Validate UUID input before setting it; malformed values should fail the transaction rather than trigger a fallback tenant.

Do not use session-level SET for request identity when transaction pooling is possible. Do not execute tenant-scoped SQL outside the transaction that establishes its context. A connection checkout must not inherit a previous request's tenant.

## 4. Table policy pattern

For each tenant-owned table:

1. Add non-null organization_id.
2. Enable RLS.
3. Force RLS where owner access must also be subject to policies.
4. Add explicit command policies, including both row visibility and write checks.
5. Grant SQL privileges separately; RLS does not grant table privileges.
6. Ensure composite foreign keys include organization_id so a row cannot reference another tenant's parent.
7. Add automated tests for each table and each supported operation.

Illustrative baseline (not a complete migration):

    ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
    ALTER TABLE projects FORCE ROW LEVEL SECURITY;

    CREATE POLICY projects_tenant_scope
    ON projects
    FOR ALL
    TO app_runtime
    USING (
      organization_id =
        NULLIF(current_setting('app.current_organization_id', true), '')::uuid
    )
    WITH CHECK (
      organization_id =
        NULLIF(current_setting('app.current_organization_id', true), '')::uuid
    );

Use explicit TO app_runtime (and other intended roles) rather than accidentally exposing policies to PUBLIC. Review policy composition carefully: PostgreSQL permissive policies combine with OR; restrictive policies combine with AND. A permissive “allow all” policy can defeat a tenant filter if policy composition is misunderstood.

RLS does not protect operations such as TRUNCATE or REFERENCES; restrict those privileges independently. Referential-integrity checks bypass row security and may create side channels, so avoid exposing raw constraint errors that reveal the existence of cross-tenant identifiers.

## 5. Important limitation: custom GUC is not a hostile-client identity boundary

A custom setting such as app.current_organization_id is useful to prevent accidental query omissions by trusted application code. It is not cryptographic proof of the caller: a database role that can issue arbitrary SQL can generally set a custom configuration parameter itself.

Therefore:
- Never expose arbitrary SQL execution to end users, agents or runtime workers.
- Use parameterized queries and fixed query paths.
- Keep execution workers away from the control-plane database where possible.
- For higher-risk boundaries, use distinct database credentials/roles and a narrowly scoped broker or service API rather than trusting a caller-controlled GUC.
- RLS tests must run as the actual runtime role, not only as a migration/table-owner role.

## 6. Connection pool and transaction rules

- Every tenant-scoped operation runs inside an explicit transaction.
- Set tenant context as the first statement in that transaction.
- Use transaction-local settings only; never rely on connection state surviving checkout.
- Do not return a connection to the pool with an open transaction.
- Ensure rollback on every error path.
- Test with the production pooler mode (session, transaction or statement) and actual driver.
- If code performs nested work, pass a transaction handle; do not silently open a second connection without setting context.
- Background jobs must derive organization scope from a persisted, authenticated job record and re-check that the grant is still active.
- Cross-organization administrative tasks use a separate reviewed code path, not a magic empty tenant or wildcard.

## 7. Authorization remains layered

RLS can enforce tenant row boundaries. It does not fully express role and position semantics, project/task/repository-specific grants, delegation ceilings, approval requirements, execution-attempt fencing generation, source-system document ACLs, or environment, budget, time and data-classification restrictions.

The policy decision service must evaluate these dimensions before the data operation or external side effect. The database query should receive only a server-resolved scope. For knowledge retrieval, apply authorization before returning candidate content and revalidate ACL freshness according to the source's revocation SLA.

## 8. Required automated security tests

Run these against a real PostgreSQL instance and the exact runtime roles/pool configuration:

| Test | Setup | Expected result |
|---|---|---|
| Missing tenant context | Query protected table without setting GUC | No tenant rows visible; writes rejected |
| Tenant A isolation | Context A queries rows A and B | Only A visible |
| Cross-tenant insert | Context A inserts row with organization B | Rejected by WITH CHECK |
| Cross-tenant update | Context A changes row A's organization to B | Rejected |
| Cross-tenant foreign key | Tenant A child references tenant B parent | Rejected by composite FK |
| Pool reuse | A transaction for A followed by B on same pooled connection | B sees only B; no context bleed |
| Rollback path | A transaction fails, connection reused by B | No stale A context |
| Owner behavior | Table owner queries with FORCE RLS | Subject to policies unless explicit bypass path |
| Runtime role flags | Inspect current_user and role attributes | Not superuser, not owner, no BYPASSRLS |
| Policy composition | Add a second policy in test fixture | No permissive policy can broaden tenant access unexpectedly |
| Untrusted GUC attempt | Exercise only supported app API; arbitrary SQL unavailable | Caller cannot choose tenant identity |
| Background job revocation | Revoke grant after job enqueue, before execution | Job is denied or narrowed on re-check |
| Administrative path | Exercise break-glass path | Separate identity, explicit audit, bounded scope |

Also test tenant isolation across caches, search indexes, object storage, logs, exports, analytics and generated reports. RLS only governs PostgreSQL row access.

## 9. Operational requirements

- Monitor denied queries and policy errors without logging secrets or document contents.
- Keep schema migrations and runtime credentials separate.
- Backups/restores must be performed with an explicitly authorized role and verified for completeness; RLS must not silently omit rows.
- Add a policy inventory check so every tenant-owned table is either RLS-protected or has a documented reason and compensating control.
- Review new tables in CI for missing organization scope, composite FKs and RLS policies.
- Treat superuser/bypass access as a controlled operational exception.

## 10. Decision gates before implementation

1. Pin the PostgreSQL major version and supported pooler mode.
2. Choose driver and transaction propagation pattern.
3. Decide whether worker and ingestion processes need direct DB access at all.
4. Prototype the baseline with real roles and FORCE RLS.
5. Run the test matrix under connection reuse and failure paths.
6. Review cross-tenant FK errors and any SECURITY DEFINER functions.
7. Only then encode the pattern in migrations and shared repository helpers.

## References

- PostgreSQL Row Security Policies: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- PostgreSQL CREATE POLICY: https://www.postgresql.org/docs/current/sql-createpolicy.html
- Microsoft PostgreSQL RLS gotchas reference: https://github.com/microsoft/postgres-skills/blob/main/plugin/skills/postgresql-best-practices/references/postgresql-row-level-security.md
- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html

The Microsoft checklist is a secondary implementation reference, not a substitute for PostgreSQL's version-specific documentation and tests.
