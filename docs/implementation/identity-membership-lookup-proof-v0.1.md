# Identity membership lookup proof v0.1

- Date: 2026-12-03
- Status: Disposable PostgreSQL role/RLS proof; not production migrations
- Scope: Verify membership for a credential-authenticated principal before ordinary tenant context exists

## Why this proof exists

Organization membership must be checked before the application can trust a requested organization ID as tenant context. The ordinary tenant runtime role uses organization-scoped RLS and must not be repurposed as a broad identity lookup mechanism.

## Proof design

- A dedicated `company_os_identity_runtime` role receives SELECT on `principal_memberships` only.
- Its RLS policy filters rows by a transaction-local `app.authenticated_principal_id` value established by trusted server-side identity verification.
- The tenant membership policy is explicitly scoped to `company_os_runtime`; the identity role does not inherit that policy.
- The identity role receives no SELECT access to the global principal registry, organizations or projects, and no membership write privileges.
- The application query must additionally filter by both verified `principal_id` and the requested `organization_id`, returning only the membership fields needed for authorization.

## Assertions added

1. No principal context yields zero visible membership rows.
2. A verified principal context yields only that principal's membership.
3. Another principal's membership is not visible.
4. The requested organization selector does not reveal that principal's membership in a different organization.
5. The identity role cannot read principals, organizations or projects.
6. The identity role cannot insert/update/delete membership records.

## Security limitation

The custom GUC is set by a trusted server process and is not a cryptographic boundary against a compromised process or arbitrary SQL execution. The role and query path reduce accidental over-broad access; they do not replace credential verification, application authorization, parameterized SQL or process isolation. The production design must preserve this limitation explicitly.

## Not implemented

- No production identity role, grants or migrations.
- No provider-specific credential verifier.
- No PostgreSQL membership repository adapter.
- No protected Fastify routes or full resource authorization.

The SQL files under `db/proof` are disposable CI fixtures, not deployment migrations.
