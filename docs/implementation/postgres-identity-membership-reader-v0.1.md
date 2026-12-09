# PostgreSQL identity membership reader v0.1 — implementation record

- Date: 2026-12-03
- Status: Implemented and CI-verified against disposable PostgreSQL 18.7; not production deployment
- Branch: `dev`
- Source: `src/infrastructure/postgres/organization-membership-reader.ts`
- Integration test: `test/postgres/identity-membership.integration.test.mjs`
- Role/RLS fixture: `db/proof/001-principal-tenant-proof.sql`
- CI run: [#151](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47119486081)

## Implemented

- Dedicated `company_os_identity_login` login inherits the narrowly scoped `company_os_identity_runtime` role.
- Role is non-superuser and does not have BYPASSRLS.
- Identity role can SELECT membership rows only when transaction-local `app.authenticated_principal_id` is set.
- Identity role cannot read the global principal registry, organizations or projects and cannot write memberships.
- Reader validates principal and organization UUID inputs before acquiring a connection.
- Reader starts a read-only transaction, sets principal context with `set_config(..., true)`, and queries the exact principal + organization pair.
- Active memberships outside their validity window are not returned.
- Transaction-local context is tested against a reused one-connection pool.
- Rollback and uncertain COMMIT outcomes discard unsafe connections rather than returning them to the pool.

## CI evidence

Run #151 completed successfully:
- TypeScript type-check passed.
- Domain and HTTP tests passed.
- Principal/tenant and identity lookup SQL proof passed.
- WorkerInstance and authorization SQL proofs passed.
- PostgreSQL tenant transaction and identity membership integration tests passed.
- Dependency audit passed.

## Limitations

- This is a test role and disposable proof, not production role provisioning or migrations.
- No production authentication provider is selected.
- No credential verifier is implemented.
- The custom GUC is trusted server-side context, not a cryptographic boundary against a compromised process or arbitrary SQL execution.
- No protected business HTTP routes or resource-level authorization are wired.
- No production secrets, pool sizing, rotation, backups or operational controls are configured.

## Next gate

Select and approve an authentication provider. Then implement a provider-specific verifier that maps verified issuer/subject to an internal principal UUID, wire the verified request context into Fastify, and add resource-level authorization before project/task persistence.
