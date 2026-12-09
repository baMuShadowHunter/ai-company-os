# Private access deployment guide — no Company OS login

**Status:** a Vercel Production deployment record exists, but delivery of the current Company OS app is not verified  
**Target:** one Founder, one private application instance, one canonical database  
**Application login:** none in the current phase  
**Remote access:** private network gateway only; no public unauthenticated endpoint

## Vercel deployment verification — 2026-12-09

The Founder supplied a Vercel screenshot and connected the Vercel account for read-only inspection.

### Production deployment supplied by the Founder

- Vercel project: `ai-company-os` (project ID `prj_1M65m5s2ouwuSdu2qE9PfrS87RwR`).
- The dashboard screenshot labels a deployment **Production / Ready** on `main@478f145`.
- The exact deployment is `dpl_Ew4oCCcbygtj8cgdaUtRetMafSt6`, sourced from `main@478f1452f121252d2519d3e7aa63d0b8bd2fee5e`.
- The supplied production alias `https://ai-company-os-kappa-three.vercel.app/` returned HTTP 404 `NOT_FOUND` when checked through the connected Vercel access tool.
- GitHub's complete tree at that main commit contains only seven files (README, docs and one PostgreSQL test); it has no frontend, backend source, `package.json` or Vite configuration.
- The production deployment log shows Vercel ran its build from repository root but immediately produced `/vercel/output` in 31ms without dependency installation or a build command. No app build occurred for that deployment.

**Conclusion:** the Vercel production deployment record is real and marked Ready, but the production alias supplied by the Founder is currently returning 404 and is not serving the Company OS app. Do not treat this as a working production application.

### Founder feature-branch Preview

The connected Vercel project automatically creates Preview deployments for feature branches. The following were verified:

- Previous preview `dpl_HHsDQRwvwhfrfG6nvf2UMy8JnuXE` used `feat/founder-no-app-login@51501de2a6d3bfb91c409251c68e7c615189600e`. Its root returned HTML 200, but its HTML referenced `/app/assets/...` while the built static files were available at `/assets/...`; the referenced JS/CSS paths returned 404.
- Fixed Vite's deployment asset base from `/app/` to `/` on the Founder feature branch in commit `288c07747fd371b6a603fdd15746344cc96fbd4d`.
- New preview `dpl_815X1Gwk8G1k4Py6eLwPab7PWNL3` is **Ready** for that exact commit: [https://ai-company-pbibp9o1y-bamu2.vercel.app/](https://ai-company-pbibp9o1y-bamu2.vercel.app/).
- Its root returns HTTP 200 and references `/assets/index-Dm7bhuKb.js` and `/assets/index-Cs6VlnLB.css`; both asset paths return HTTP 200. The previous `/app/assets/...` paths are no longer referenced by the new build.
- This verifies static HTML and asset delivery only. It is not a full browser-rendering, API, database or remote-device acceptance test.

### Runtime and persistence gaps in the Preview

Inspection of the deployed feature-branch JavaScript bundle confirms:

- Main workspace records still use browser storage key `company-os.local.v1`; UI strings say `Local workspace` and `Saved in this browser.`
- Planner attempts `GET /api/v1/personal-planner` and `PUT /api/v1/personal-planner`.
- On the new preview, `/api/v1/personal-planner`, `/api/v1/health` and `/health` each return HTTP 404 `NOT_FOUND`.
- The Vercel build log runs `npm run build` → `vite build`, which outputs the static frontend. It does not deploy the Fastify server from `src/interfaces/http/server.ts` as a Vercel function. The server source remains a loopback-bound Node process intended for local/container hosting.
- Therefore this Vercel Preview can serve the static Founder UI after the asset-path fix, but it does not currently provide the backend APIs or full database persistence. Projects/tasks/people/decisions/plans remain browser-local; Planner cloud calls have no deployed API target.

The Preview build also emits an `EBADENGINE` warning: `package.json` requires Node `>=26.14.0 <27`, while the Vercel build image reports Node `v26.13.1`. The build completed successfully despite the warning; align the supported Node version before treating this as a clean release build.

### Vercel access protection observed

The project settings returned:

- SSO protection: enabled with deployment mode `all_except_custom_domains`.
- Password protection: disabled.
- Trusted IP restriction: disabled.
- No test has yet established that a non-enrolled device is denied or that both Founder devices are accepted under the intended policy.

Record these settings as observed configuration only; do not infer that they meet the private-device access requirement. A working private gateway/device acceptance test is still required. The Vercel project is not yet accepted as the private access boundary for Founder data.

### Release boundary

- Do not change the Production Branch, promote a Preview, or reassign production aliases until the single-workspace backend architecture and access boundary are reviewed.
- Do not store private Founder/company records in the current Preview: the main data is browser-local, the API routes return 404, and access protection has not been validated against the required device policy.
- No Vercel project setting, Production alias, production branch, production database, DNS record or application data was changed during this inspection.
- The only code change was the Vite asset-base fix on `feat/founder-no-app-login`; it created a Preview deployment and did not alter Production.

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


### Follow-up: route fix and runtime connection verification — 2026-12-09

- The first asset-path experiment changed Vite `base` to `/`, which broke the existing HTTP integration test that requires the React workspace under `/app/`. That failing run was identified and not ignored.
- Corrected the approach: restored Vite `base` to `/app/` and added root `vercel.json` rewrites:
  - `/app/assets/:path*` → `/assets/:path*`
  - `/app/` → `/`
  - `/app` → `/`
- The current Vercel Preview for `feat/founder-no-app-login@6999ce0049fb1d523ae4fa9ba66c38e75a8c2218` is [https://ai-company-r30ub4y1p-bamu2.vercel.app/](https://ai-company-r30ub4y1p-bamu2.vercel.app/), deployment `dpl_J5vdEhqMsvqpQn9s6aeR1aaqWumq`, state **READY**.
- Verified on that deployment: `/`, `/app`, `/app/`, `/app/assets/index-Dm7bhuKb.js` and `/app/assets/index-Cs6VlnLB.css` return HTTP 200. This restores static asset delivery without changing the app's intended `/app` base or test contract.
- GitHub Actions validation run [#48233354156](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48233354156) completed **successfully** on the exact code SHA `6999ce0049fb1d523ae4fa9ba66c38e75a8c2218`; type-check, build, all domain/HTTP tests, browser/accessibility tests and isolated PostgreSQL proof jobs passed. A temporary validation-only PR #27 was closed unmerged after the result. PR #25 remains open/draft/unmerged.
- The earlier failed CI run [#48232854142](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48232854142) was caused by the temporary `base: "/"` experiment; it is superseded by the passing validation of the restored `/app/` base.

### Runtime connections remain unresolved

- The current Preview's `/api/v1/personal-planner`, `/api/v1/health` and `/health/live` endpoints return HTTP **404 NOT_FOUND**. Vercel is building/deploying the static Vite output only; it is not deploying the Fastify server.
- A read-only Vercel project environment-variable inventory returned `envs: []` and `hiddenProductionEnvCount: 0`. No runtime `DATABASE_URL`, Founder workspace/principal IDs or AI-provider runtime configuration is configured in this Vercel project.
- Supabase connector/API checks succeed. Project `AICompany` (`maibjtwdqsjxpprpdcma`) reports `ACTIVE_HEALTHY`; migration inventory returns the eight initial identity/workforce/RBAC migrations. A read-only SQL connection check succeeded. This confirms the database control connection is reachable, not that the Vercel application is connected.
- The production alias `https://ai-company-os-kappa-three.vercel.app/` remains on the older `main@478f145` deployment and returns HTTP 404. It has not been changed or promoted.
- Supabase security advisor still reports critical RLS disabled on `public.permission_catalog`; leaked-password protection is also reported disabled as a warning. No SQL, schema, RLS policy or Auth setting has been changed.
- Thus, the current Preview is a statically served frontend only. Projects/tasks/people/decisions/plans still use browser storage; the Planner's cloud API has no deployed route. Do not enter private Founder data into this Preview or Production alias.

The three application/infrastructure connections are not disconnected: GitHub repository operations, Vercel project/deployment reads, and Supabase project/schema/read-only SQL reads all succeeded. The unresolved issue is app-to-database/backend runtime wiring and the unfinished single-workspace schema, not connector OAuth. Do not add database secrets to Vercel or wire the old membership-scoped database as a shortcut.
