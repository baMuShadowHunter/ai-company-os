# Identity verification boundary v0.1

- Date: 2026-12-03
- Status: Application ports implemented; provider and database adapters not implemented
- Branch: `dev`

## Implemented

- `IdentityAuthenticationPort` accepts a credential extracted by the HTTP adapter and returns a canonical active/inactive principal only after a trusted adapter verifies it.
- `OrganizationMembershipReader` looks up membership for the exact verified principal and requested organization.
- `resolveCredentialOrganizationContext` sequences credential verification, principal status check, membership lookup and fail-closed organization context resolution.
- Infrastructure errors propagate; they are not disguised as an unauthenticated response.
- Unit tests cover valid membership, absent/invalid credential, inactive principal, organization mismatch, duplicate membership and membership-store failure.

## Security boundaries

- The request's organization ID is a selector, never proof of membership.
- The principal ID must come from the trusted credential verifier, not request JSON, headers other than the credential itself, URL claims or model output.
- Membership lookup is deliberately exact: `principal_id + requested organization_id`. Do not enumerate and return every organization membership when one selected organization is enough.
- Membership is resolved before ordinary tenant-scoped transactions. The production adapter therefore needs an explicit identity lookup path/role that can verify the exact principal-organization pair before tenant RLS context exists. Do not bypass RLS using the generic tenant application pool or grant broad principal-registry access to request handlers.
- The identity lookup adapter must use parameterized SQL or a reviewed provider API, and return only the fields required for the decision.
- The `server_verified` marker is an application contract, not cryptographic proof. Only trusted infrastructure wiring may construct the corresponding identity snapshot.

## Not implemented

- Authentication provider, credential format, login/session lifecycle and credential revocation.
- HTTP authentication plugin or protected business routes.
- PostgreSQL membership lookup adapter and its narrowly scoped database role/policy.
- Production identity migrations, authorization service and resource-level policy enforcement.

## Next gates

1. Choose and review the authentication deployment model/provider before implementing credential verification.
2. Prove exact membership lookup under the intended identity DB role without granting broad tenant or principal-table access.
3. Wire verified context into Fastify request lifecycle.
4. Add resource-level authorization before project/task persistence.
5. Test revocation, suspended membership, stale session and database outage behavior against real adapters.
