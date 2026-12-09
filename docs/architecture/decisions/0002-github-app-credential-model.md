# ADR 0002: GitHub App as the Repository Credential Broker

- **Status:** Proposed; requires GitHub App registration and permission review
- **Date:** 2026-12-03

## Context

The AI Company OS needs to inspect repositories, create task branches, commit changes and open draft pull requests. A founder's personal PAT or SSH key would grant persistent authority that is difficult to scope to a task and would make attribution and revocation harder.

GitHub Apps support three distinct authentication identities:
- App identity, used to manage the app and mint installation tokens.
- Installation identity, used for automation on behalf of an installation; activity is attributed to the app.
- User access token, used when an action should be performed on behalf of a particular user; access is constrained by both app and user permissions.

Installation tokens expire after one hour and can be narrowed to selected repositories and a subset of the app's granted permissions. User access tokens are a separate delegated-user flow and, by default, expire after eight hours under GitHub's documented default behavior.

## Decision

For autonomous repository automation, use a dedicated GitHub App installed only on repositories explicitly approved by the human.

The private key remains server-side in a credential broker. Workers never receive it.

The broker:
1. Verifies task, company, repository grant, action policy and current lease generation.
2. Mints or reuses a valid installation token scoped to the exact repository and minimum permission subset.
3. Delivers the token only to the task runtime step that needs it.
4. Records repository, permission subset, token expiry metadata (never token value), task/run/generation and purpose.
5. Revokes the token when practical after task completion or cancellation; expiry is not treated as a substitute for incident response.
6. Denies token minting for stale task generations, revoked grants or unapproved actions.

Use installation identity for autonomous app actions. Use user access tokens only when product semantics explicitly require the action to be performed on behalf of a specific user and the user has authorized that delegated flow.

Do not use a personal access token or GitHub password as the permanent service credential. A temporary manual bootstrap may be used during local development, but it must not become the production architecture or be exposed to the agent.

## Initial permission tiers (validate endpoint-by-endpoint)

| Workflow | Candidate permission | Policy |
|---|---|---|
| Read repository metadata and source | Metadata read + Contents read | Default initial grant |
| Create branch / push commits | Contents write | Separate task approval or pre-authorized policy |
| Open/update draft PR | Pull requests write; possibly Contents read/write depending on workflow | Separate action scope; test exact endpoints |
| Read CI status/checks | Checks read and/or Actions read as required | Add only when CI integration is implemented |
| Merge PR | Contents/Pull requests permissions may enable merge depending on endpoint | Prohibited to agent by policy; human approval required |
| Deploy/release | Deployments/Actions/Environments permissions as applicable | Not in v1; human approval and separate policy |

This table is a permission-planning guide, not a final GitHub permission matrix. GitHub Apps have no permissions by default; request only the minimum required. For HTTP-based Git access, GitHub documents Contents permission; editing `.github/workflows` additionally requires Workflows permission. Some endpoints require multiple permissions or one of several alternatives. Confirm every exact REST/GraphQL endpoint and Git operation during a broker prototype, and inspect GitHub's `X-Accepted-GitHub-Permissions` response header when a request is denied. Never grant Actions, Workflows, Administration, Deployments or Environments merely because they may be useful later.

## Consequences

Positive:
- Narrow, expiring credentials reduce the impact of a compromised worker.
- Installation actions are attributed to the app.
- Repository selection is explicit and revocable.
- The same broker can later support multiple GitHub organizations/repositories.

Costs:
- Requires GitHub App registration, installation flow, private-key storage and token broker.
- Some endpoints may not accept installation tokens or may require additional permissions.
- Human-attributed actions need a separate OAuth/user-token design.

## Alternatives considered

- **Founder PAT:** rejected as permanent credential due to scope, duration, attribution and blast-radius concerns.
- **Classic PAT:** rejected.
- **Fine-grained PAT:** possible temporary local bootstrap only; not the default service architecture.
- **GitHub App user access token for every action:** rejected as default because autonomous actions should be attributed to the app; use user identity only when action is intentionally performed on behalf of a human.

## Security requirements

- Private key encrypted at rest and accessible only to broker.
- No token values in prompts, shared memory, database audit rows, logs, traces or artifacts.
- Token cache keyed by installation + repository set + permission subset; expiry checked before use.
- Installation revocation/repository grant removal blocks subsequent token minting.
- Webhooks validate signature, installation identity, repository identity and delivery ID.
- Merge, release, deployment and permission expansion require separate human approval bound to exact action payload.

## References

- [GitHub App authentication models](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app)
- [Installation access tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation)
- [User access tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app)
- [GitHub App best practices](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app)
