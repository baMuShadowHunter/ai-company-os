# ADR-0011: Keycloak as proposed authentication provider

- Status: Proposed — CEO approval required
- Date: 2026-12-03
- Decision owner: Founder & CEO
- Related research: [Identity provider selection research](../../research/identity-provider-selection-2026-12-03.md)

## Context

The API has a provider-neutral `IdentityAuthenticationPort`. The application also has an internal PostgreSQL principal registry, a dedicated pre-tenant membership lookup role and a tested `OrganizationMembershipReader`.

A production authentication provider is still unselected. We must not implement credential validation, session handling or token trust based on an assumed provider.

## Proposed decision

Adopt Keycloak as the first candidate for human authentication, using standard OpenID Connect. This proposal does not authorize deployment or provider-specific code yet.

## Reasons

- Keycloak's repository declares Apache License 2.0.
- Current Keycloak documentation covers OIDC, SAML, passkeys, user federation, service accounts and an Organizations feature.
- Standard OIDC keeps provider details behind `IdentityAuthenticationPort`.
- ZITADEL is technically strong for multi-tenancy, but its server repository is AGPL-3.0-only; that requires a separate license decision.
- Ory OSS is modular and Apache 2.0, but its current self-hosted Kratos documentation places some B2B organization/multi-tenancy capabilities in enterprise offerings.

## Consequences if approved

- Add a Keycloak OIDC verifier adapter behind the existing port.
- Map verified `issuer + subject` to an internal UUID principal; never trust a client-supplied principal ID.
- Continue to resolve current membership through the dedicated PostgreSQL identity lookup pool.
- Keep internal authorization, resource grants, approvals and audit records in AI Company OS.
- Use authorization-code flow with PKCE for browser sign-in; do not use Resource Owner Password Credentials.
- Keep service accounts and AI agents distinct from human principals and ephemeral runtime workers.

## Rejected shortcuts

- Building password storage and login flows directly inside the Fastify API.
- Treating an organization ID or organization claim in a token as proof of current membership.
- Giving the general tenant pool access to the global principal registry.
- Reusing a human session as an AI agent or runtime-worker credential.
- Adding provider-specific SDKs before the decision is approved.

## Approval gate

This ADR remains Proposed. Do not add Keycloak deployment files, secrets, provider SDKs or production auth routes until the CEO approves the provider and deployment model.
