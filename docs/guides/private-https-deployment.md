# Private access deployment guide — no Company OS login

**Status:** a Vercel Production deployment record exists, but delivery of the current Company OS app is not verified  
**Target:** one Founder, one private application instance, one canonical database  
**Application login:** none in the current phase  
**Remote access:** private network gateway only; no public unauthenticated endpoint

## Vercel deployment observation — 2026-12-09

The Founder supplied a Vercel Deployments screenshot and the URL `https://ai-company-os-kappa-three.vercel.app/`.

- The screenshot labels a deployment **Production / Ready** on branch `main`, commit `478f145`.
- GitHub confirms that `main` points to `478f1452f121252d2519d3e7aa63d0b8bd2fee5e`.
- The full Git tree at that commit has only seven blobs: the README, documentation files and one PostgreSQL test. It has no `frontend/`, `src/`, `package.json`, `index.html`, `Dockerfile` or app build configuration.
- The application code is on `dev` and newer feature branches; PR #25 is not merged into `main`.
- Direct external retrieval of the supplied Vercel URL was unsuccessful in this verification session. Therefore the visible page, deployed artifact contents, API behavior, access restrictions and database connectivity remain unverified.

**Interpretation:** the Vercel dashboard's Ready status proves that Vercel recorded a successful deployment for that commit; it does not prove that the current Company OS application was built and served. The deployment may be using an unexpected root/build configuration or may serve no application. Inspect the Vercel project's Git connection, Production Branch, Root Directory, Build Command and Output Directory before changing settings.

Do not switch the Production Branch to `dev` or a feature branch until the no-login access boundary, single-workspace persistence gap and public exposure risk have been reviewed. Do not enter private Founder data into the public URL until app access control and data persistence have been verified.

## Required topology

`Founder laptop / phone → private network gateway with HTTPS → loopback-only app port → Fastify app → Supabase PostgreSQL over TLS`

A private overlay such as Tailscale Serve is one candidate for the gateway. It is not currently configured or selected. The Founder must be able to approve the device membership/access policy before remote access is enabled.

## Non-negotiable boundary

- Do not expose the app through a public Caddy reverse proxy, public tunnel or publicly reachable DNS endpoint while Company OS login is absent.
- Do not enable Tailscale Funnel or any equivalent public-sharing mode.
- Keep the app bound to host loopback. The current Docker compose template should publish only `127.0.0.1:4317`, not `0.0.0.0:4317`.
- If a private gateway is not installed and verified, use the app locally on its host only.
- HTTPS is transport encryption, not a substitute for access control.
- A private network identity check is not a Company OS login. It controls which devices can reach the app; once admitted, those devices operate as the Founder.

## Runtime configuration

The app must receive the Founder context privately from the server environment. These are identifiers, not user credentials:

- `FOUNDER_WORKSPACE_ID`
- `FOUNDER_PRINCIPAL_ID`

The server also requires `DATABASE_URL`, using the restricted `company_os_backend` database role with TLS. This DB credential is infrastructure access and must remain in the host secret store; it is not sent to the browser. Optional AI provider credentials are also server-only.

There must be no active `OWNER_EMAIL`, `OWNER_PASSWORD_HASH`, `SESSION_TTL_HOURS` or app login flow for this phase.

## Host deployment sequence — only after implementation review

1. Select an always-on host and private-network gateway; no provider is assumed.
2. Install the gateway on the host and the Founder’s own laptop/phone.
3. Configure the gateway's private access policy for only those devices. Do not use public sharing/Funnel.
4. Bind the app to host loopback. Keep PostgreSQL and container-only ports unpublished.
5. Configure the restricted DB connection and Founder context in a host-only secret/config file with restrictive permissions.
6. Verify from a non-enrolled network/device that the app cannot be reached; verify from each approved device that the HTTPS private endpoint works.
7. Verify no login page or password prompt appears. A direct visit should render the app only after the private gateway permits the request.
8. Complete database backup/restore and migration acceptance before importing personal records.

## Database readiness

The live AICompany Supabase project currently has only eight applied migrations, all from the initial private storage / identity / workforce / RBAC foundations. It does not yet have the complete personal Projects/Tasks/Planner schema needed for cross-device record persistence. No migration is applied by this guide.

Before any production migration:
- design a Founder-first schema for projects, products, plans, tasks, notes, schedules, decisions, knowledge and activity/audit history;
- trace existing repository foreign-key/RLS assumptions on the legacy organization/principal/membership tables;
- add migration and real PostgreSQL integration/owner-boundary/concurrency tests;
- inspect Supabase security advisories and fix the existing critical RLS warning on `public.permission_catalog` only through a reviewed policy design;
- back up and prove restore;
- get explicit approval before applying anything to the live database.

Do not auto-upload browser-local data. First produce a preview, validate IDs/relationships, export a backup, and require the Founder to approve the import.

## Existing unmerged work

- PR #22 is built around Supabase Auth, organization membership and tenant/RBAC Planner storage; do not merge or apply it as-is.
- The founder-private-HTTPS branch contains an owner email/password login and server-side session implementation. This is deferred and must not be enabled in the current phase.
- Its owner-session migration has not been applied to the live database.
- No public host, domain, DNS or private gateway has been configured.

## Acceptance checks

- `docker compose config` resolves with the app host port restricted to loopback.
- No public port 80/443 proxy is enabled by the Company OS compose file.
- Health checks expose only minimal liveness/readiness.
- Device allowlist works as intended; a non-approved device cannot reach the service.
- App pages and state-changing APIs work without Company OS credentials inside the private network.
- Project/task/Planner records save to PostgreSQL and changes made on one device are visible on the other.
- Sensitive AI/external/destructive actions still pause for explicit owner approval.
