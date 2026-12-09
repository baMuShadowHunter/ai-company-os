# Private HTTPS deployment guide

**Status:** deployment template added; do not expose a live server yet  
**Target:** one Founder account, one shared personal workspace, one always-on application instance  
**Access:** laptop and phone through one private HTTPS domain

## Deployment topology

`Laptop / phone → HTTPS domain → Caddy → private Fastify app container → Supabase PostgreSQL over TLS`

- Caddy is the only service with host-published ports (80/tcp, 443/tcp and 443/udp). It obtains and renews the HTTPS certificate.
- The Fastify app listens on port 4317 inside the Docker network. The app port is not published on the host.
- The application server uses a restricted `company_os_backend` PostgreSQL login. The browser never receives a database URL, Supabase service key, model key or owner password.
- The database remains hosted on Supabase for this phase. The hosting provider for the application server and the domain have not been selected.
- The same app instance and database are used by both devices. No multi-user, customer, membership or tenant setup is being deployed.

## Files added

- `Dockerfile`: Node 26 production image; type-check, frontend build and unit/API tests run in the image build stage.
- `compose.yaml`: private app network, reverse proxy, published HTTPS ports, health checks and container hardening.
- `Caddyfile`: HTTPS reverse proxy and security headers.
- `.env.production.example`: placeholder template only; contains no usable passwords or provider secrets.
- `scripts/generate-owner-password-hash.mjs`: masked terminal prompt that generates an Argon2id hash without printing the password.

## Host preparation

1. Provision one always-on Linux VM with Docker Engine and the Compose plugin. Use a provider and region selected by the Founder; no provider is assumed here.
2. Register or use a domain controlled by the Founder. Create an A record to the VM's public IPv4 address. Create an AAAA record only when IPv6 is correctly configured end-to-end.
3. Configure the host firewall to allow inbound TCP 80 and 443, plus UDP 443 for HTTP/3. Do not open 4317 or PostgreSQL to the public internet.
4. Ensure outbound access from the app container to the Supabase database endpoint and any approved AI provider endpoints.
5. Clone the repository branch only after the code review and required CI checks are complete.

## Configure the owner login

Run this on a trusted local machine with the repository and Node 26.14+:

```bash
node scripts/generate-owner-password-hash.mjs
```

The script prompts twice without displaying the entered password and prints one Argon2id PHC hash. Copy only that hash into the host's private `.env.production` file. The password previously shared in chat is exposed; do not reuse it.

Copy the template on the host:

```bash
cp .env.production.example .env.production
chmod 600 .env.production
```

Set these values privately:

- `APP_DOMAIN`: the real domain whose DNS points to the VM.
- `DATABASE_URL`: Supabase's server-side connection URL using the restricted `company_os_backend` role and TLS. Prefer `sslmode=verify-full` with the current Supabase CA certificate mounted read-only into the app container. `sslmode=require` is the minimum accepted by the current runtime check, but it does not validate the server hostname.
- `OWNER_EMAIL`: the one owner sign-in email.
- `OWNER_PASSWORD_HASH`: the newly generated Argon2id hash, never a plaintext password.
- `OWNER_WORKSPACE_ID` and `OWNER_PRINCIPAL_ID`: the current single personal workspace and Founder actor IDs from the live database. Resolve them with a read-only query and confirm exactly one active result; do not accept IDs from a browser request.
- `GEMINI_API_KEY` and `GEMINI_MODEL`: only when the relevant AI capabilities are ready and explicitly configured.

Do not put `.env.production` in Git, GitHub Actions variables that are visible to build logs, a Docker image layer, browser code or an agent workspace. Use a host secret manager where available.

## Database and migration gates

The live AICompany database currently has only the initial eight identity/RBAC migrations. It does not yet have the current Planner, project/task, approval or owner-session tables required for the complete shared workspace. This deployment template does not apply any migration.

PR #22's old `20261208000100_personal_planner_cloud_sync.sql` and the old organization/RBAC implementation were built for the earlier multi-tenant assumption. Do not apply or merge that stack as-is. The current code still has compatibility dependencies on the seeded `personal-company` organization, Founder principal and membership record; that internal schema needs a deliberate Founder-only migration plan before live use.

The new `20261209000100_founder_owner_sessions.sql` adds only the private session table. It must be reviewed and proven in an isolated database first. Before any production migration, also complete the one-owner schema/API conversion for Projects, Tasks, approvals and Planner; preserve existing local IDs and data; run migrations against a backup or isolated branch; inspect Supabase security/performance issues; and get explicit approval for production writes.

## Launch checks

Do not run `docker compose up -d` on a public host until all of the following are true:

- The single-owner sign-in page, Argon2id verification, server-side sessions, logout/revocation and login throttling pass CI.
- Same-origin checks block cross-site state-changing requests; the secure cookie has HttpOnly, Secure, SameSite=Strict, Path=/ and no Domain attribute.
- Only Caddy publishes 80/443; the app port is private; the host firewall is verified.
- The database migrations for every enabled API have passed isolated proofs and have a reviewed production order.
- A recent backup exists and a restore drill has succeeded.
- The new owner password is different from the one shared in chat.
- Agent execution remains isolated and destructive, external, financial or irreversible actions still require owner approval.

## Start / inspect

Once those gates are satisfied and the Founder approves deployment:

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
docker compose logs --tail=100 caddy app
```

Check the site at `https://APP_DOMAIN/` from both devices. Confirm HTTP redirects to HTTPS, the sign-in page is shown before login, logout invalidates the session, and a Planner edit on one device appears on the other. Keep the app's own port unpublished.

## Current limitation

This is a deployment architecture and container skeleton, not a deployed service. There is no domain, DNS zone, VM, host firewall or live application migration configured by this branch. The main Projects, Tasks, workforce profiles, plans and local decisions in the React workspace still use browser-local storage; only the Planner/approval API slice is being converted to server-backed owner sessions here. Those records need a separate non-destructive cloud migration before the entire workspace can be considered device-independent.
