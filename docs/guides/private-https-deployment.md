# Private access deployment guide — no Company OS login

**Status:** a Vercel Production deployment record exists, but delivery of the current Company OS app is not verified  
**Target:** one Founder, one private application instance, one canonical database  
**Application login:** none in the current phase  
**Remote access:** private network gateway only; no public unauthenticated endpoint

## Current verified release state — 2026-12-09, after main CI run #715

This status supersedes the older deployment snapshots below.

- Founder MVP PR #39 and migration-history reconciliation PR #40 are merged to main. Main commit is 3b8ab83400199b0e123f8281bfa60788b8ab78aa.
- Exact-head CI run #714 passed before merge; post-merge main CI run #715 also passed: https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48283365513.
- The live Supabase project still has only eight applied migration versions. Main contains the exact eight applied baseline files plus four pending Founder/security migrations. No migration has been applied to live.
- Vercel's latest inspected Production alias serves the React UI (root and /app return 200), but the workspace, Planner and approvals APIs return 503 FOUNDER_DATABASE_NOT_CONFIGURED. No server-only DATABASE_URL exists in Vercel. The UI is not a persistent private workspace.
- Live permission_catalog RLS remains disabled. The runtime-only forced-RLS fix is merged and isolated-CI-tested, but not applied live.
- Free-plan backup and restore, restricted host database URL, Windows Docker startup, Tailscale device policy and remote laptop/phone tests remain incomplete. Do not enter private Founder records in Vercel or apply live DDL until those gates pass.

Use the new [Free-plan backup and restore runbook](free-plan-backup-restore.md), [restricted database connection guide](restricted-database-connection.md), and [private host launch checklist](private-host-launch-checklist.md). The read-only migration preflight is scripts/check-supabase-migrations.ps1.

Historical records below are retained for investigation context. They may describe older commits and deployment URLs and must not override the verified status above.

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

[ADR 0024](../architecture/decisions/0024-private-founder-runtime-tailscale-serve.md) proposes **Tailscale Serve** for the production gateway: run the Fastify/Docker app on an always-on host, keep its app port on host loopback, and let Tailscale Serve provide HTTPS to enrolled tailnet devices. The host, tailnet, ACLs and device enrollment have not been configured or acceptance-tested. Until they are, the app must stay local-only.

## Vercel Preview is not the production private gateway

The current Vercel project has Vercel Authentication with scope `all_except_custom_domains`; Trusted IPs and Password Protection are disabled. Current custom domains are excluded from that SSO protection. Vercel Trusted IPs are Enterprise-only and operate on top of Vercel Authentication/Password Protection, so this configuration does not provide the required no-Company-OS-login, device-only boundary. Keep Vercel for Preview/staging; do not publish private Founder data there.

References: [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection), [Trusted IPs](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments/trusted-ips).

## Non-negotiable boundary

- Do not expose the app through a public Caddy reverse proxy, public tunnel or publicly reachable DNS endpoint while Company OS login is absent.
- Do not enable Tailscale Funnel or any equivalent public-sharing mode.
- Keep the app bound to host loopback. The current Docker compose template should publish only `127.0.0.1:4317`, not `0.0.0.0:4317`.
- If a private gateway is not installed and verified, use the app locally on its host only.
- HTTPS is transport encryption, not a substitute for access control.
- A private network identity check is not a Company OS login. It controls which devices can reach the app; once admitted, those devices operate as the Founder.

## Runtime configuration

The Founder workspace and actor IDs are **not** deployment environment variables. The server resolves the one active Founder context through the private `company_os.bootstrap_founder_context()` database function. Never configure or accept `FOUNDER_WORKSPACE_ID`, `FOUNDER_PRINCIPAL_ID`, client-supplied workspace IDs, or principal/membership aliases in the current runtime.

The server requires only `DATABASE_URL` for persistence, using the restricted `company_os_backend` login with TLS (`sslmode=require` or stronger). This infrastructure credential must remain in the server-side secret store and must never be sent to the browser or exposed through a `VITE_*` variable. The new runtime rejects legacy Founder ID aliases and Company OS login/browser-auth variables. Optional AI provider credentials, when introduced, must also remain server-side.

There must be no active `OWNER_EMAIL`, `OWNER_PASSWORD_HASH`, `SESSION_TTL_HOURS`, Supabase browser-auth config, or Company OS app-login flow in this phase.

## Host deployment sequence — only after implementation review

1. Select an always-on host and private-network gateway; no provider is assumed.
2. Install the gateway on the host and the Founder’s own laptop/phone.
3. Configure the gateway's private access policy for only those devices. Do not use public sharing/Funnel.
4. Bind the app to host loopback. Keep PostgreSQL and container-only ports unpublished.
5. Configure only the restricted TLS-protected `DATABASE_URL` in a host-only secret/config file with restrictive permissions. The database bootstrap function supplies workspace and actor IDs; do not configure legacy ID variables.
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
- The server resolves the singleton Founder workspace and actor through the private database bootstrap; no organization or principal-membership rows are used by current Founder routes.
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


## 2026-12-09 correction — Founder Planner API function is now deployed in Preview

This section supersedes the earlier statements above that the Founder Preview's Planner API returns 404 or that Vercel deploys only static Vite output.

### Verified current Preview

- Current Founder feature branch: `feat/founder-no-app-login`.
- Exact code commit: `2e879142849398e689d808ae8d2e8e3cef96c3f4`.
- Vercel deployment: `dpl_CnmMwnBu7VA2PxV53QsEkohde7iv`, state **READY**.
- Preview URL: [https://ai-company-nc8nvyj13-bamu2.vercel.app/](https://ai-company-nc8nvyj13-bamu2.vercel.app/).
- GitHub Actions run [#48236393727](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48236393727) completed **successfully** on that exact commit. It passed runtime verification, dependency audit, TypeScript checks, Vite build, domain/HTTP tests, browser interaction/accessibility tests, the new Founder singleton-schema/RLS migration proof, and all existing isolated PostgreSQL proofs.

### Current live HTTP checks

- `/`: HTTP 200.
- `/app/`: HTTP 200.
- The actual HTML-referenced JS asset `/app/assets/index-jqvtL-zg.js`: HTTP 200.
- The actual HTML-referenced CSS asset `/app/assets/index-Cs6VlnLB.css`: HTTP 200.
- `/api/v1/personal-planner`: HTTP **503**, JSON error `FOUNDER_DATABASE_NOT_CONFIGURED`.

**Interpretation:** this is a real deployed Vercel Preview containing both the static Founder UI and a Node.js Planner API function. The function is executing and returning the intended safe failure when the private database connection is absent. This is no longer a Vercel 404/function-discovery issue.

### Why Planner persistence still does not work

- Vercel project environment inventory remains `envs: []` and `hiddenProductionEnvCount: 0`.
- No server-side `DATABASE_URL` is configured in Vercel, so the function cannot connect to Supabase.
- No database credential was created, rotated, copied into Vercel or exposed to browser code during this work.
- The API accepts no Company OS app password/session. It resolves the one Founder workspace and actor through the private `company_os.bootstrap_founder_context()` database function.
- Planner writes require same-origin requests and the Vercel deployment's outer protection session. This is a CSRF safeguard; it is not a substitute for a verified private device/network boundary.
- The new database migration exists in the feature branch and has passed isolated PostgreSQL CI, but it has **not** been applied to live Supabase.
- Main projects, tasks, workforce, decisions and plans still use the browser workspace store. The new API slice currently covers Personal Planner only.

### Safe next step for database connectivity

The Vercel project needs a server-only encrypted Preview environment variable named `DATABASE_URL` using the restricted `company_os_backend` login and TLS. Its value must never be pasted into chat, committed to Git, or exposed as a `VITE_*` variable. Do not set the credential until the live migration/backups and target environment are approved. After it is securely configured, the Preview must be retested for bootstrap, Planner GET/PUT, version conflicts and database outages before any Production environment variable or alias change is considered.

Production remains unchanged. The supplied production alias `https://ai-company-os-kappa-three.vercel.app/` still points at the old `main@478f145` deployment and has not been promoted or reassigned.


## 2026-12-09 latest validated Founder workspace sync Preview

This checkpoint is the newest state as of feature commit `7d15b1cb69fdaab37890ff91a6e261988e9613c6`.

### Implementation now present in the feature branch

- Added `supabase/migrations/20261209000200_founder_workspace_document.sql`: one versioned JSONB snapshot per singleton Founder workspace, storing the existing five collections `projects`, `tasks`, `people`, `decisions`, and `plans`. The payload preserves source IDs, timestamps, unknown properties and the browser's old `workspaceId` only as source provenance.
- Added a Founder-only domain validator, service, PostgreSQL repository, transaction-local workspace/actor context, and `/api/v1/workspace` Vercel Node function.
- Added a React cloud workspace status and explicit sync flow:
  - Existing browser data is not uploaded automatically. The initial upload requires an explicit Founder action, confirmation and a pre-import backup.
  - If an existing cloud snapshot differs from browser state, the app shows a conflict instead of picking a winner automatically.
  - The Founder can choose to use the cloud copy on this browser or replace cloud with the browser copy; each destructive direction downloads a backup first.
  - Linked workspace changes use expected-version compare-and-swap. Stale-device writes return a conflict and preserve the local copy.
  - If database connectivity is unavailable, the app states that it saved only in this browser; it does not claim cloud sync.
- Added browser tests for first upload, preservation of the five collections and unknown fields, no automatic overwrite of a different cloud copy, and versioned cloud-backed edits.

### Exact validation evidence

- Feature branch / PR #25 head: `7d15b1cb69fdaab37890ff91a6e261988e9613c6`.
- GitHub Actions [run #48238608767](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48238608767) completed **successfully** on this exact commit. Passed runtime verification, dependency audit, type-check, Vite build, API/domain tests, browser interaction/accessibility tests, the Founder singleton workspace/RLS migration proof, the workspace-document RLS/JSONB round-trip/CAS proof included in the same migration job, and all legacy isolated PostgreSQL proofs.
- Vercel Preview deployment `dpl_9GtRFd1BN7eZfP8hsDyLDrcJeYRk` is **READY** for the exact same commit: [https://ai-company-kxls54m6x-bamu2.vercel.app/](https://ai-company-kxls54m6x-bamu2.vercel.app/).
- Live Preview HTTP verification: `/` and `/app/` return 200; the current JavaScript `/app/assets/index-TGvvtMMl.js` and CSS `/app/assets/index-Cs6VlnLB.css` return 200.
- Both `/api/v1/personal-planner` and `/api/v1/workspace` execute as Vercel functions and return HTTP **503** with `FOUNDER_DATABASE_NOT_CONFIGURED`. This is expected until the restricted database URL is securely configured. They do not return 404.
- Read-only Vercel environment inventory is still `envs: []`, `hiddenProductionEnvCount: 0`; no secret has been added.
- Read-only live Supabase migration inventory remains exactly the eight original migrations from Dec 4, 2026. The two new Founder migrations exist only in GitHub and have **not** been applied to live Supabase.
- The production alias `https://ai-company-os-kappa-three.vercel.app/` remains on old `main@478f145`; it is not promoted or reassigned and still does not serve the current app.

### Not yet delivered

- No working cloud save until a restricted `DATABASE_URL` exists in Vercel Preview and the Founder-only migrations are reviewed/applied to the chosen database.
- No safe laptop/phone remote access acceptance has passed. The Preview is protected by Vercel SSO for non-custom domains, but this is not yet a tested allowlist of the Founder's enrolled devices. Private gateway/device acceptance remains a separate release gate.
- No personal browser data was imported into Supabase. The first upload action exists in the UI but cannot succeed until the backend database is configured.
- No production migration, production environment variable, alias promotion, production branch change, merge, DNS update or public access change occurred.
- Projects/tasks/workforce/decisions/plans now have a complete snapshot API/UI slice in the feature branch, but it must not be described as cloud-persisted in this Preview until the database connection and live migration are in place.

The next safe step is to review/approve the two new Founder-only migrations, create a backup and prove restore for the live Supabase project, and only then configure `DATABASE_URL` as a server-only Vercel Preview variable with the restricted `company_os_backend` role and TLS. Never paste the connection string into chat, Git or a `VITE_*` environment variable. Production must remain unchanged until Preview database access, backup/restore, conflict handling and approved-device access are verified.


## 2026-12-09 — Local Fastify and Vercel runtimes aligned; latest validation passed

This checkpoint supersedes any earlier note suggesting the local Fastify server still requires legacy `FOUNDER_WORKSPACE_ID` / `FOUNDER_PRINCIPAL_ID` values, or that only the Vercel functions implement the new persistence path.

### Runtime now uses the same Founder model

- `src/interfaces/http/server.ts` now reads `readFounderWorkspaceRuntimeConfig()` and accepts only the restricted TLS-protected `DATABASE_URL`. It no longer wires Project/Task/Workforce/Approval repositories through organization/principal memberships.
- The local Fastify app wires `PostgresFounderWorkspaceContextProvider`, `FounderWorkspaceDocumentService`, `PostgresFounderWorkspaceDocumentRepository`, `FounderPersonalPlannerService` and its Founder Planner repository.
- Local Fastify serves `GET/PUT /api/v1/workspace` and `GET/PUT /api/v1/personal-planner` through the server-derived singleton Founder context. Missing DB configuration returns an explicit HTTP **503** `FOUNDER_DATABASE_NOT_CONFIGURED`, not a 404 or a legacy-schema fallback.
- Vercel serves the same domain services from Node.js functions `api/v1/workspace.ts` and `api/v1/personal-planner.ts`.
- Workspace and Planner routes reject cross-origin state-changing requests; PostgreSQL RLS and transaction-local workspace/actor context remain the persistence boundary. Do not infer that CSRF protection itself is private device access.

### Latest validation and Preview evidence

- Latest fully validated application commit: `9f23b989d464bb5f8d065adff4c813e84db6d6db`.
- GitHub Actions [#48239390978](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48239390978) completed **successfully** on that exact SHA. TypeScript, build, domain/HTTP tests, browser/accessibility suite, Founder schema/document migrations and all isolated PostgreSQL proofs passed.
- Subsequent feature-branch commit `da80a9df42e45d24b9fa9e376eea167968236ac4` updates this deployment guide only; the application code remains the validated `9f23b989...` version.
- Vercel Preview `dpl_71GhmhEupTxZePDDRoDugaUyeWKG` is **READY** for `9f23b989...`: [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/).
- Read-only live HTTP checks: `/` and `/app/` return HTTP **200**; the actual referenced JS asset `/app/assets/index-DaZ4aoyF.js` and CSS asset `/app/assets/index-Cs6VlnLB.css` return HTTP **200**; `/api/v1/workspace` and `/api/v1/personal-planner` each return HTTP **503** with `FOUNDER_DATABASE_NOT_CONFIGURED`.
- The 503s confirm that both functions execute. They are expected until a restricted server-side database connection is configured; cloud writes and cross-device persistence are therefore **not yet available**.
- Vercel project environment inventory remains `envs: []` and `hiddenProductionEnvCount: 0`. No secret has been added.

### Access and production safety state

- Vercel SSO protection is enabled for `all_except_custom_domains`; trusted-IP restriction is disabled; password protection is disabled. This does **not** prove the requested private laptop/phone boundary, and custom domains are excluded from that SSO protection mode.
- No private device gateway or allowlist has been installed or acceptance-tested. Do not assign a public custom domain or treat the Preview as the private Founder service.
- Live Supabase still has the original eight initial migrations only. The new Founder migrations remain in the feature branch and have passed isolated PostgreSQL tests; they have not been applied to live Supabase.
- The critical `public.permission_catalog` RLS-disabled advisory is still unresolved. No RLS policy, schema, role, secret, data or Auth setting was changed.
- Production alias, Production branch, DNS and repository visibility remain unchanged. PR #25 remains open/draft/unmerged.

The next gate is private-network/device access design plus backup/restore and explicit review of the new migration against the live database. Only after those are accepted should a server-only `DATABASE_URL` be configured for Preview and the two APIs retested against the private database.


## 2026-12-09 sync concurrency and local-runtime validation

- The Founder feature branch now wires both the Vercel Node Functions and the local Fastify server to the same server-derived Founder workspace context provider, workspace document service/repository, and Planner service/repository. No browser-supplied workspace/actor IDs are used.
- Added concurrency guards for edits that happen while an upload, save, cloud replacement or backup restore is in flight. New local edits are retained and surfaced as a cloud/local conflict rather than being shown as synced.
- Added a browser regression that edits the local workspace while the first cloud upload is pending; the cloud stores only the captured snapshot and the newer local edit remains in the browser for review.
- Corrected an HTTP test fixture that previously referenced an unbound workspace-document service variable. The corrected route fixture is part of the successful validation.
- Latest code validation: [GitHub Actions run #48239390978](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48239390978), success on code commit `9f23b989d464bb5f8d065adff4c813e84db6d6db`. The later branch commits up to `746fc86b3d944d07456ffedfb1004c5be1ba0674` are documentation-only.
- The validated Preview is [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/). Root and `/app/` serve the app; current JS/CSS assets return HTTP 200; Planner and workspace endpoints execute and return the deliberate `503 FOUNDER_DATABASE_NOT_CONFIGURED` while no restricted DB URL is present.
- No production settings, secrets, live schema, data or aliases were changed. The eight initial Supabase migrations remain the only live migrations. The workspace and Planner migration files have only passed isolated PostgreSQL CI so far.

The next gate is Founder approval for backup/restore and live migration, followed by secure server-only Preview database configuration and two-device/private-access acceptance. Do not claim cross-device cloud storage until those steps pass.


## 2026-12-09 — Vercel deployment quota and approval-model gap

### Vercel Preview deployment quota

- Latest feature branch HEAD at this check: `6492b46835b425b8efcb0371d182e8a7b62f8453`.
- GitHub Actions run [#48240355153](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48240355153) succeeded on that exact branch-head commit. The preceding application/UI commit `1fe912740c3fcf0d99412641851c21763eb46ed9` also passed run [#48240001780](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48240001780).
- The most recent READY Preview is still deployment `dpl_71GhmhEupTxZePDDRoDugaUyeWKG` for earlier application SHA `9f23b989d464bb5f8d065adff4c813e84db6d6db`: [https://ai-company-5vc0i8d5l-bamu2.vercel.app/](https://ai-company-5vc0i8d5l-bamu2.vercel.app/).
- A manual Preview deployment attempt for current branch HEAD was rejected by Vercel with HTTP **402** `payment_required`, code `api-deployments-young-hobby-team-24h`, message `Resource is limited - try again in 24 hours`, `retryAfter=86400`.
- The available runtime has no Vercel CLI binary and no `VERCEL_TOKEN`, so no native CLI fallback is available. No quota/security/billing settings were changed. This is an account/team deployment quota, not a broken GitHub connection or build failure.
- Do not keep retrying new Vercel deployments until the quota has reset or the team resolves the plan/quota restriction. Do not bypass Deployment Protection or upgrade/spend without Founder approval.
- The earlier READY Preview remains a useful verified code checkpoint, but it does not include the latest one-line CEO Decisions approval-status notice or the final README corrections.

### CEO approval boundary

- The current React app previously hid the legacy Approval Inbox if `/api/v1/identity/context` failed, which is expected under the new Founder-only runtime because that route depended on principal/membership identity.
- A visible notice was added to CEO Decisions to explain that durable approval requests are not yet connected to the Founder/AI actor model. The legacy approval API is intentionally disabled in the new Founder server.
- Until the approval lifecycle is migrated to workspace/typed-actor identities, AI or external actions requiring durable approval must remain blocked. Do not route them through the old membership-based schema or bypass human review.
- Existing approval lifecycle requirements to preserve in the new design: immutable action payload snapshot/hash and exact target; explicit policy version and expiry; requester submission; Founder-human-only decision; self-approval prevention; rejection/changes-requested reason and findings; append-only transition events; optimistic version; exact action/target/hash match on consumption; service/system-only expiry/consumption after broker confirmation. Replace organization/principal IDs with workspace and typed actor IDs, with no configurable RBAC.

### Unchanged production boundary

- Vercel env inventory remains empty (`envs: []`, `hiddenProductionEnvCount: 0`); no `DATABASE_URL` was added.
- Live Supabase still contains only the eight initial migrations. Founder schema/document migrations remain un-applied.
- Tailscale Serve remains a proposed topology only; no host, tailnet, ACL or device enrollment was provisioned.
- The Production alias, DNS, Vercel settings, repo visibility, live DB data/schema/RLS, secret values and billing plan remain unchanged.


## 2026-12-09 — Founder actor approval lifecycle completed and CI green

This checkpoint supersedes earlier statements that the Founder/AI actor approval repository, inbox or API were still unimplemented. The code is implemented and fully CI-tested in the feature branch. It is **not yet operational against live Supabase**, because the Founder schema has not been applied and the server-only database credential is not configured.

### Implemented in the Founder-only branch

- Typed actor approval domain and service use only `founder`, `ai_employee` and `system` actor kinds with workspace scope. There are no organization IDs, principal IDs, memberships or configurable RBAC in the new approval lifecycle.
- AI employee actors may submit an immutable approval request through trusted internal application/service code. The browser cannot claim actor IDs, submit AI requests, consume or expire approvals.
- Founder-only inbox/history/read, decision and revocation APIs are exposed locally through Fastify and as the Vercel Node function `/api/v1/approvals`.
- The Founder inbox replaces the old principal-based Approval Inbox in CEO Decisions. It returns the server-derived Founder actor ID and shows the immutable action snapshot, SHA-256 digest, policy version, expiry and append-only history.
- An approval is a decision record only. It does not execute a provider action. The action broker must separately verify the exact action type, target and payload hash and confirm the provider result before a system actor records consumption.
- The API enforces same-origin HTTPS for browser writes, bounded request bodies, exact request/command keys, bounded reason/findings, Founder decision/revoke only, optimistic expected versions and explicit conflict/error responses.
- The PostgreSQL repository recomputes SHA-256 from canonical immutable snapshot JSON, writes snapshot/state/event in one transaction, uses row locking and version compare, and does not use the legacy public organization/principal tables.
- Database migration `20261209000300_founder_actor_approval.sql` adds the request, snapshot and event tables under `company_os`, typed actor FKs, RLS, immutable evidence triggers, actor-kind/state-transition triggers, exact-target/action/hash consumption evidence and a single internal system actor.
- AI employee RLS visibility is limited to the AI actor's own approval requests and associated snapshot/events. Founder and system actors can read workspace-wide approvals. A database proof confirms this boundary.
- The schema-owner RLS maintenance policies are limited to the NOLOGIN/NOBYPASSRLS `company_os_schema_owner` role, allowing only migration/bootstrap reads of the singleton workspace and maintenance of actor records. Backend/runtime/browser roles do not receive those policies.

### Exact verification

- Latest fully green GitHub Actions run [#48247459444](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48247459444) completed successfully on application/test commit `20209067df7676f5875ce273567df893f1f627cf`.
- Passed: dependency audit, TypeScript, frontend build, all domain/HTTP tests, all 19 browser interaction/accessibility tests, PostgreSQL principal/tenant regressions, Founder workspace/document schema and RLS proofs, Founder/AI/system approval lifecycle migration, immutable snapshot/event proofs, per-actor approval visibility, cross-workspace denial, work-management, Planner, durable approval/import-ledger, WorkerInstance, authorization transaction and PostgreSQL transaction helper proofs.
- The current feature branch has a later README-only documentation commit `13f0b0d08921d315e1cf42e1fda95b40a439a8b2`; the verified application/test commit remains `20209067...`.
- Main implementation PR [#25](https://github.com/baMuShadowHunter/ai-company-os/pull/25) remains open/draft/unmerged and targets `dev`.

### Live application and database connection status

- Latest available READY Vercel Preview: deployment `dpl_EZRk6BNDPAfbB2j6p2S4dtetdruN`, [https://ai-company-qgn8gnb3q-bamu2.vercel.app/](https://ai-company-qgn8gnb3q-bamu2.vercel.app/), built from earlier commit `4810df44b4856b42371c71a680d3cfae912f1185`. It is **not the latest branch head**; the branch-head CI run is green, but the subsequent latest API-validation/documentation changes have not been proven on a matching Preview.
- Preview read-only HTTP checks: `/` and `/app/` return HTTP 200. `/api/v1/workspace`, `/api/v1/personal-planner` and `/api/v1/approvals` all execute and return HTTP 503 `FOUNDER_DATABASE_NOT_CONFIGURED`.
- Vercel environment inventory remains `envs: []`, `hiddenProductionEnvCount: 0`; no `DATABASE_URL` is configured. The HTTP 503s are therefore expected and confirm function execution, not a disconnected connector.
- Supabase `AICompany` is reachable by the Supabase connector/read-only SQL. It still has exactly eight applied migrations, zero tables in schema `company_os`, and zero legacy `public.approval_%` tables from the check. The new three Founder migrations are isolated-CI-tested only and have not been applied to live Supabase.
- Roles still read `company_os_backend` LOGIN/NOBYPASSRLS, `company_os_runtime` NOLOGIN/NOBYPASSRLS, `postgres` LOGIN/NOBYPASSRLS false / BYPASSRLS true. No live role, grant, RLS or schema change was made.
- Tailscale Serve remains a proposal only. No host, tailnet, ACL, laptop/phone enrollment or non-enrolled-device denial test is complete.
- The GitHub, Vercel and Supabase connectors themselves are responding. The missing application connection is the unconfigured private database runtime plus un-applied Founder schema, not evidence of a broken OAuth/control-plane connector.

### Remaining gates

1. Back up live Supabase, prove restore, review all three Founder migrations and grants/RLS against the actual project; get explicit approval before applying any live DDL.
2. Select an always-on host, implement Tailscale Serve/HTTPS/ACL/device approval, and prove the enrolled laptop and phone can connect while a non-enrolled device is denied.
3. Only after those gates, configure the restricted TLS `DATABASE_URL` server-side in the approved environment and verify bootstrap, workspace, Planner and approval GET/POST paths.
4. Verify real cross-device save/load, optimistic conflicts, backup/restore and browser upload with an explicit Founder action.
5. Keep all high-impact AI/external execution disabled until an action broker exists, the approved payload is revalidated at execution time, and provider confirmation is recorded by the system actor.

No production domain/alias, Production environment variable, database secret, live migration, data import, RLS policy, role, DNS, billing plan, Tailscale host/device, or PR merge was changed in this checkpoint.


## Current Windows-host bootstrap (2026-12-09)

The following host-side helpers are now in `main`. They are deliberately separate so backup/export, host startup and private HTTPS exposure are distinct, reviewable stages:

1. `scripts/export-supabase-app-snapshot.ps1` — exports application schema, data and role SQL to a private Windows folder, creates SHA-256 hashes and records scope in a manifest. Supabase CLI is run locally; account/database passwords are entered at local prompts, never stored in the repository.
2. `scripts/start-private-host.ps1` — requires a clean checkout of `main`, Docker Desktop and a restricted `company_os_backend` TLS database URL. It stores that URL in gitignored `.env.production` with a current-user-only Windows ACL, verifies Docker maps only `127.0.0.1:4317`, starts the container and requires both database readiness and a working Founder workspace API. It does not run migrations.
3. `scripts/enable-private-serve.ps1` — requires the local database-backed workspace API to return HTTP 200, verifies loopback Compose binding and Tailscale connectivity, checks for a Funnel endpoint, then requires the operator to type `I CONFIRM PRIVATE DEVICE POLICY` before running Tailscale Serve. It never enables Funnel.

### Backup scope warning

The CLI export is an **application logical export**, not a full Supabase project backup or restore proof. Supabase CLI excludes the managed `auth`, `storage` and extension-managed schemas from ordinary database dumps. This matters for this existing project: live Auth contains one existing user/identity and Storage has a bucket, even though no Storage objects were observed. Do not run production migrations based only on this export. The current Free-plan project does not have automatic daily managed backups; obtain and verify an appropriate backup/recovery path for managed schemas before live DDL.

### Preconditions before running the host scripts

- The Founder-only migrations must have been reviewed and applied to the target project only after the approved backup/recovery gate. The host-start script intentionally fails before startup if `/api/v1/workspace` cannot read the canonical Founder database.
- The restricted `DATABASE_URL` is typed locally at a hidden prompt. Never send it in ChatGPT, put it in Git or expose it to browser/Vite variables.
- Configure the tailnet so only the approved Founder laptop and phone can reach the host; broad tailnet member/device grants are not acceptable. The Serve helper's confirmation is an operational checkpoint, not an automated proof that the ACL is correct.
- Verify from both approved devices over mobile data and verify denial from a non-approved device. Do not import personal records until those tests pass.

These helpers do not provision a paid VM, change the Supabase plan, apply a database migration, import personal browser data, configure Vercel Production, create public DNS, or enable Tailscale Funnel. The user must run them on the selected Windows host; no host or tailnet is remotely controlled by this repository.



## 2026-12-09 final release reconciliation — main merged; current Vercel app is visible but not persistent

This section supersedes earlier statements in this historical investigation that the current Vercel Production alias returns 404 or that Vercel has no API functions.

### Repository and CI

- Founder MVP merge PR [#39](https://github.com/baMuShadowHunter/ai-company-os/pull/39) was squash-merged into `main` at `60f421c8d8d1ccce59418541b96475a73dcf613e`. The clean snapshot avoids importing the divergent 800-commit old feature history. The old PR #25 was closed as superseded.
- Current application/test source is in `main`. Latest fully validated main application/security tree is `83b7cdd16690a77d55d0459fcba782f6fd2050da`; current main later adds documentation-only updates.
- GitHub Actions [run #48277345032 (run 710)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48277345032) completed successfully on exact SHA `83b7cdd...`. It passed dependency audit, TypeScript, React production build, all API/domain tests, 19 browser/accessibility specs, principal/tenant PostgreSQL proofs, the new forced-RLS permission-catalog proof, Founder schema/document/approval proofs, authorization races and PostgreSQL transaction tests.

### Current Vercel Production deployment — latest live read-only check

- Project: `ai-company-os`, `prj_1M65m5s2ouwuSdu2qE9PfrS87RwR`.
- Latest inspected Production deployment: `dpl_EtjrwsBcdXPRzDkPp4v7WBF8v1rp`, [deployment URL](https://ai-company-qc0rbp0tu-bamu2.vercel.app/), built from main commit `4af4567bad1419948b5aa097c0c5313f0346a32a`.
- Production aliases verified: `https://ai-company-os-kappa-three.vercel.app/`, `https://ai-company-os-bamu2.vercel.app/`, and `https://ai-company-os-git-main-bamu2.vercel.app/`.
- On the first two aliases, `/` and `/app/` returned HTTP **200**. The React UI assets are therefore being served. The three Node API routes `/api/v1/workspace`, `/api/v1/personal-planner` and `/api/v1/approvals` return HTTP **503** with `FOUNDER_DATABASE_NOT_CONFIGURED`. This is the expected fail-closed behavior while the server-only database URL is absent.
- The deployed commit and current validated main source tree differ only in metadata/docs, host/export helper scripts, the permission-catalog RLS migration, workflow and its proof tests; the application UI/API source files are unchanged.
- Vercel project metadata still reports `live=false`, environment inventory `envs=[]` / `hiddenProductionEnvCount=0`, SSO scope `all_except_custom_domains`, password protection disabled and trusted-IP restriction disabled.
- **Conclusion:** a Vercel Production target exists and the UI/API function routes are deployed. It is not a usable persistent workspace: API calls return 503, it is not the chosen private-device gateway, and neither the deployment's protection nor Vercel SSO has been acceptance-tested as the required laptop/phone allowlist. Do not enter private Founder data or promote this into the private-access role.

### Live Supabase and permission-catalog security

- Live project `AICompany` (`maibjtwdqsjxpprpdcma`) is healthy, Postgres 17, region `ap-southeast-2`, and still has exactly the original 8 applied migrations through `20261204100734 align_application_permissions`. No `company_os` schema or Founder workspace, Planner, document or approval tables are installed.
- The repository contains four new migrations: `20261209000100` Founder foundation, `20261209000200` workspace document, `20261209000300` typed-actor approval and `20261209000400` permission-catalog RLS hardening. None is applied to live Supabase.
- Live `public.permission_catalog` has RLS disabled and no policies. A fresh read-only privilege check confirmed SELECT is granted only to `company_os_runtime`; `anon`, `authenticated`, `service_role` and `company_os_backend` have no table privileges. The Supabase security advisor nevertheless flags the disabled RLS as critical. No direct browser read was demonstrated, but the missing RLS remains a defence-in-depth issue.
- The new migration `20261209000400_permission_catalog_rls_hardening.sql` enables **and forces** RLS, adds a SELECT-only `USING (true)` policy for the non-login `company_os_runtime` role, reasserts no direct grants for browser/service/backend roles, and preserves runtime read-only access.
- Isolated CI proof `scripts/test-permission-catalog-rls.sh` verifies that runtime can read, browser/service/backend login roles cannot read, and runtime cannot write. It passed in main CI run #48277345032. The live migration has not been applied; do not conflate isolated proof with live remediation.

### Backup scope and the Windows host helpers

- The Supabase organisation is on the Free plan. Supabase's current backup guide recommends CLI exports for Free projects; automatic daily managed backups are for paid plans. [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups).
- `scripts/export-supabase-app-snapshot.ps1` exports roles/schema/data with SHA-256 hashes to `$HOME\CompanyOS-Backups` and protects the directory/files with a current-user-only Windows ACL. The manifest deliberately says it is **not** a full physical Supabase project backup or restore proof.
- The Supabase CLI's documented `db dump` excludes the managed `auth`, `storage` and extension-created schemas. Live read-only inventory showed one existing Auth user and identity, one Storage bucket, and zero Storage objects. Those managed components are outside the helper's export; the helper alone is insufficient for calling backup/restore complete.
- No backup has yet been exported by the user, copied off-device, restored to a disposable database, or reconciled against live row counts. No production schema change has been performed.
- `scripts/start-private-host.ps1` requires Windows PowerShell 7, a clean checkout of `main`, Docker Desktop, and a locally entered restricted `company_os_backend` TLS database URL. It writes a gitignored `.env.production` with current-user-only ACL, proves Compose binds exactly `127.0.0.1:4317`, starts the container, and checks the Founder workspace API. It intentionally does not run migrations.
- `scripts/enable-private-serve.ps1` checks the live local workspace API, loopback port binding and Tailscale connection; it then requires the operator to confirm the private device policy before configuring Tailscale Serve. It never enables Funnel.
- These scripts have **not** been run on the user's PC. No Tailscale tailnet, device approval, ACL/grant, laptop/phone enrollment, non-approved-device denial or remote HTTPS acceptance test exists yet.

### Remaining order — no more speculative deployment retries

1. On the selected Windows host, export the application logical snapshot using the helper, then establish a complete recovery path for managed Auth/Storage schemas and any necessary object/config metadata. Retain a protected off-device copy and prove restore to a disposable target; a local hash alone is not a restore proof.
2. Independently review the four pending migrations against the now-confirmed live schema. After backup/recovery and explicit approval, apply only the intended additive Founder/security migrations. Verify live tables, RLS, grants, bootstrap and row counts.
3. Create/configure the restricted `company_os_backend` TLS URL locally (never in ChatGPT, Git or browser variables). Run `pwsh -File scripts/start-private-host.ps1` on the Windows host and verify the database-backed local API returns HTTP 200.
4. Configure Tailscale device approval and a least-privilege tailnet policy that allows only the Founder user and the approved host/laptop/phone devices. Then run `pwsh -File scripts/enable-private-serve.ps1`.
5. From both approved devices over mobile data, verify HTTPS and shared records. From an unapproved device, verify access is denied. Then test first import, GET/PUT, Planner writes, expected-version conflicts, approvals and backup/restore before normal use.

**Final status:** code is merged to `main` and the current main test pipeline is green. The latest Vercel Production URL serves the UI but has no database-backed persistence. Production service is not complete until the live DB schema/credential, full backup/restore and private Windows-host/Tailscale acceptance gates pass.


## 2026-12-09 — Supabase migration history reconciled with live project

The deployable migration directory has been normalized against the exact remote history, because the former local timestamps differed from the eight versions stored in `supabase_migrations.schema_migrations`. The CLI compares migration timestamps only; the previous local files therefore appeared as new migrations even though the related changes had already been applied.

- Eight baseline migration files now use the exact live version IDs and SQL statements read from the remote migration-history table.
- The former edited local versions and the four older tenant-scoped `20261205...` work-management/approval prototypes are preserved under `db/legacy-migrations/`, outside the CLI's deployable migration directory. Their remaining tests are explicitly isolated legacy proofs.
- The deployable directory now contains eight applied baseline versions plus only four intended pending Founder/security migrations (`20261209000100` through `20261209000400`). CI includes tests that enforce the exact directory contents, archive preservation and absence of stale deployable-path references.
- This is a repository migration-history reconciliation only. No live SQL, schema, table, role, grant or migration-history row was changed.

After initializing/linking the Supabase CLI locally, inspect `npx supabase migration list` and `npx supabase db push --dry-run`. Only the four Founder/security versions may be pending. Stop if any previous eight or archived `20261205...` migration appears. Do not run the actual `db push` until the managed-schema backup/recovery path has been proved and the live operation is explicitly approved. See [Supabase migration history reconciliation](../engineering/SUPABASE-MIGRATION-HISTORY.md).
