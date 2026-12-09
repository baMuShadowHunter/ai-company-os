# Control-plane authorization evaluator v0.1

- Status: pure application-domain evaluator implemented; not yet connected to authenticated HTTP routes or a production grant repository
- Related: [authorization matrix](../architecture/authorization-matrix-v1.md), [identity and authorization contract](../architecture/identity-and-authorization-implementation-contract-v1.md)

## Implemented contract

The evaluator authorizes one direct grant only when all of the following match at decision time:

1. The principal and requested organization are valid and identical.
2. The principal is active and is not an ephemeral runtime worker.
3. Exactly one active membership exists for that principal and organization.
4. Exactly one active grant matches principal, permission, resource type, resource ID and environment.
5. Membership and grant validity windows include the evaluation timestamp and neither record is revoked.

Missing, expired, revoked, mismatched or ambiguous authority is denied. A role title, department, workforce level or agent persona does not grant permission.

## Deliberate boundaries

- The function is pure and consumes snapshots; it does not authenticate credentials or query PostgreSQL.
- It does not implement delegation, approval consumption, policy-version checks, budgets, audit persistence or external-action brokerage.
- Runtime workers remain on the separate attempt/generation-fenced authorization path.
- No HTTP route is enabled by this change. Existing authentication and organization-context resolution are not a substitute for this evaluator.
- The authorization matrix and identity contract remain proposed. This implementation covers only the narrow direct-grant rule and does not approve the broader policy model.

## Verification

Unit tests cover exact scope, active membership, principal status, grant validity/revocation, duplicate grants, malformed context and cross-organization requests.
