# Identity provider selection research — 2026-12-03

- Status: Comparative research; no provider selected or deployed
- Scope: Authentication for the AI Company OS control plane
- Existing application boundary: `IdentityAuthenticationPort`
- Existing internal authority: PostgreSQL `principals` and `principal_memberships`

## Requirements derived from the current architecture

1. Support browser-based human authentication using standard OIDC.
2. Avoid implementing password storage, MFA, passkey ceremonies, recovery and session security inside the business API.
3. Support machine/service identities without conflating them with AI AgentIdentity or ephemeral RuntimeWorker records.
4. Work with the existing internal UUID principal model. Provider `issuer + subject` must map to an internal principal ID.
5. Keep organization membership and resource authorization in the AI Company OS database. Provider claims are identity evidence, not final project/task authorization.
6. Be self-hostable and compatible with a Node.js/Fastify API through standard protocols.
7. Review license obligations before adopting or modifying a provider.

## Candidate comparison

| Candidate | Open-source license | Relevant capabilities | Important trade-off |
|---|---|---|---|
| Keycloak | Apache-2.0 | OIDC, OAuth 2.0, SAML, passkeys, user federation, service accounts, Organizations feature | Adds a separate IAM server and its operational lifecycle |
| ZITADEL | AGPL-3.0-only for server; selected client/docs paths have other licenses | Native organizations, multi-tenancy, delegated access, event/audit stream, passkeys, OIDC | AGPL obligations need explicit legal review; don't assume all repository paths share one license |
| Ory OSS | Apache-2.0 for core Ory OSS services | Kratos identity/session management, Hydra OIDC/OAuth2, Keto relationship-based authorization | Modular stack; Ory's current docs list B2B organizations and some multi-tenant/SSO features as enterprise capabilities for self-hosted Kratos |

## Evidence

### Keycloak

- The project repository declares Apache License 2.0.
- The current server administration documentation describes OIDC and SAML, user federation, authentication flows, passkeys and service accounts.
- The Organizations feature supports organization members, groups, invitations, identity brokering, organization-specific login and organization claims.
- Keycloak's documentation warns against Resource Owner Password Credentials / Direct Grant; use browser authorization-code flows rather than collecting user passwords in the business API.

Sources:
- https://github.com/keycloak/keycloak
- https://www.keycloak.org/docs/latest/server_admin/
- https://www.keycloak.org/securing-apps/oidc-layers

### ZITADEL

- Current repository licensing states AGPL-3.0-only for the server, with path-specific exceptions for selected client libraries and documentation.
- Organization documentation describes isolation, delegation, projects and users within one instance.
- The license is a material product/legal consideration, not merely a technical preference.

Sources:
- https://github.com/zitadel/zitadel
- https://zitadel.com/docs/guides/manage/console/organizations-overview
- https://zitadel.com/docs/guides/manage/console/users-overview

### Ory

- Ory Open Source core services are Apache 2.0 and modular.
- Kratos owns identity and user/session management; Hydra provides OAuth2/OIDC; Keto provides relationship-based permissions.
- Ory's current Kratos documentation distinguishes open-source capabilities from enterprise capabilities and lists B2B organizations, multi-tenancy and SAML among enterprise additions.

Sources:
- https://www.ory.com/docs/oss/getting-started
- https://www.ory.com/docs/oss/open-source
- https://www.ory.com/docs/kratos

## Recommendation — proposed, not approved

Use Keycloak as the first provider candidate for the initial human authentication integration.

Reasons:
1. Apache-2.0 license is compatible with our permissive-reuse preference, subject to normal notices and attribution.
2. Standard OIDC keeps Fastify and the application domain provider-neutral.
3. Its current feature set covers passkeys, MFA, user federation and organization-related identity workflows.
4. It avoids assembling several separate identity services for the first implementation.

Keep the following boundaries:
- Keycloak authenticates the user and provides a verifiable issuer/subject identity.
- Our internal identity adapter maps issuer/subject to a stable internal principal UUID.
- Our PostgreSQL membership reader remains authoritative for current organization membership and status.
- Our authorization engine remains authoritative for resource grants, approvals and action policies.
- An AI AgentIdentity is not a Keycloak human user; machine credentials must map to internal service/agent principals under explicit policy.
- RuntimeWorker remains attempt-scoped and must not receive durable broad identity.

## Not decided

- Whether Keycloak Organizations will be enabled or whether internal organization membership alone is sufficient.
- Realm topology, tenant boundaries and user federation policy.
- Token format, introspection versus local signature validation, session revocation behavior and key rotation.
- Browser callback URLs, cookie policy, CSRF protection and frontend integration.
- Service-account provisioning and agent credential lifecycle.
- Deployment topology, backups, upgrades, monitoring and secrets management.

No Keycloak container, SDK or provider-specific dependency has been added. Approval is required before implementation.
