# ADR 0021: Private HTTPS deployment for the Founder workspace

- Status: Accepted deployment direction; infrastructure provisioning not yet approved
- Date: 2026-12-09

## Context

The Founder needs one always-on AI Company OS instance that can be opened securely from a laptop and phone anywhere. The system stores private personal projects, plans, products, notes, decisions, knowledge and AI-workforce activity. The existing Fastify server is deliberately loopback-only and the live Supabase project is a database, not an application host.

## Decision

- Run one application instance on a small always-on internet server or VM. The hosting provider is not selected by this ADR.
- Use a domain controlled by the Founder, pointed to the host with DNS A/AAAA records.
- Put Caddy (or an equivalent maintained reverse proxy) at the public edge to obtain and renew HTTPS certificates and redirect HTTP to HTTPS.
- Publish only the reverse-proxy ports 80 and 443. Keep the Fastify app on an internal container network and publish no direct application port. Do not expose PostgreSQL to the public internet.
- Use the existing Supabase Postgres project as the canonical database for the initial deployment. The application connects directly from the server using the restricted `company_os_backend` role and TLS. Never place a database password, Supabase secret key or provider key in browser code.
- The application authenticates the one owner with a configured email and Argon2id password hash. Use opaque random server-managed sessions, store only the session-token hash in a private schema, and issue an HttpOnly, Secure, SameSite cookie with expiry and revocation.
- Trust proxy headers only from the reverse proxy on the private container network. Reject cross-origin state-changing requests.
- Keep health checks intentionally minimal; do not expose diagnostics, logs, environment values or private database state.
- Back up the database and test a restore before storing irreplaceable personal records.

## Request and data path

`Laptop / phone → HTTPS domain → Caddy → private Fastify container → Supabase Postgres over TLS`

The browser talks only to the HTTPS application origin. The application server owns authentication, sessions, database access, model-provider credentials and integrations.

## Future extension boundary

This deployment is a single instance and single owner. It does not add customer accounts, memberships, multiple tenants or enterprise RBAC. Future evolution can replace the one-owner identity/workspace resolver behind application interfaces without changing the public network topology. Any future multi-user deployment must receive a new threat model and explicit data-isolation design.

## Deployment gates

Do not expose the server publicly until all of these have been completed and verified:

1. Owner login, server-side session validation, logout/revocation, login rate limiting and CSRF/origin checks are implemented and tested.
2. The chat-shared password has been rotated; only a newly generated Argon2id hash is configured privately.
3. Secrets are injected through the host's private environment/secret store, not GitHub source or client-visible build variables.
4. Caddy HTTPS, host firewall and private app networking are tested.
5. The live database session-table migration and all required application migrations are reviewed and approved.
6. A database backup and restore drill have succeeded.
7. Agent execution remains isolated and sensitive actions still require explicit owner approval.

No host, DNS zone, domain, database schema or production service is provisioned by this ADR alone.
