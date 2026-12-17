> **Direction update — 2026-12-09:** This guide records the legacy Supabase Auth / organization-membership implementation, not the target architecture. The Founder has clarified that the Company OS is a private single-owner system, not a product for sale or a multi-tenant SaaS. Do not set up new customer identity/RBAC or deploy the old model as the target. See [ADR 0020](../architecture/decisions/0020-founder-only-personal-company-os.md) and [Founder-only product scope](../product/FOUNDER-ONLY-PRODUCT-SCOPE.md). The legacy code and configuration steps below remain historical until the single-owner login and data path are implemented.

# Local Supabase runtime setup v0.1

The React Founder workspace remains usable in browser-local mode. Supabase Auth sign-in is configured separately from the authenticated Company OS database API.

## Public browser configuration

Copy `.env.example` to `.env`. It contains the AICompany project URL and publishable key. These values are intended for browser use; they are not database passwords or service-role secrets.

With only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, the API serves public sign-in configuration and the React panel can sign in the existing Founder account. The Supabase SDK persists and refreshes its browser session. The sign-in interface has been browser-tested with mocked Auth responses, but a live sign-in to the owner's account has not yet been verified.

## Database role

A dedicated `company_os_backend` login exists in the AICompany database. It has `NOINHERIT` and no direct table grants. It is a member of two non-login roles:

- `company_identity_reader` — Auth verification and current organization membership lookups.
- `company_os_runtime` — tenant-scoped application repositories.

The restricted `company_os_backend` login has a password configured in the live AICompany database. On 2026-12-08, the live-role check confirmed it is `LOGIN NOINHERIT NOBYPASSRLS` and a member of only `company_identity_reader` and `company_os_runtime`. The password itself was not retrieved. Set `DATABASE_URL` in the local `.env` or deployment secret using the restricted login and TLS (`sslmode=require` or stronger). Never paste the credential into ChatGPT, source code, GitHub or issue logs. Never use the `postgres` or `service_role` credential.

All three runtime values are required before authenticated organization/API routes become available: `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Supabase URL + publishable key without DATABASE_URL enables sign-in only and does not claim database APIs are connected. In that state, the panel will explain that organization membership and database API access are unavailable until the restricted connection is configured.

## Current database credential prerequisite

The AICompany database was rechecked on 2026-12-08. The `company_os_backend` role exists, has `LOGIN NOINHERIT NOBYPASSRLS`, belongs to `company_identity_reader` and `company_os_runtime`, and has a password configured. The password is not available from this workflow and must remain a private secret.

Use a trusted terminal or the hosting provider's secret manager to configure the restricted connection string. Copy the Session Pooler host/port from the Supabase Dashboard and use the configured `company_os_backend` password:

```dotenv
DATABASE_URL=postgresql://company_os_backend.maibjtwdqsjxpprpdcma:<URL_ENCODED_PASSWORD>@<SESSION_POOLER_HOST>:5432/postgres?sslmode=require
```

Replace the placeholders locally. URL-encode special characters in the password. Keep `.env` private (on macOS/Linux, `chmod 600 .env`); never commit it or send the connection string to ChatGPT. If the password is unknown, rotate it in the Supabase Dashboard and update the local/deployment secret. Do not disclose it in chat.

## Start and verify

For local development, start both processes with one command:

```sh
npm ci
npm run dev:workspace
```

Open `http://127.0.0.1:4317/app/`. The launcher starts Vite on port 4317 and the API on port 4318; Ctrl+C stops both. `npm run dev` still starts only the browser-local Vite workspace.

Use `http://127.0.0.1:4317/app/` for the React workspace. For a production-style local run, use `npm run build && npm start`.

- `GET /api/v1/client-config` exposes only the public Supabase URL and publishable key, or `authConfigured: false`.
- `GET /api/v1/identity/organizations` requires a verified bearer token and returns current active memberships from the restricted identity reader.
- `GET /api/v1/identity/context` additionally requires `x-organization-id`; the selector is never proof of membership.
- `GET /health/live` checks process liveness; `GET /health/ready` checks PostgreSQL reachability when configured.

## Data boundary

Signing in verifies identity only. It does not migrate, upload, merge, overwrite or synchronize `company-os.local.v1`. Browser-local records and cloud API records remain separate until an explicit cloud workspace/sync workflow is designed and verified.

CI run #268 passed the mocked browser sign-in and organization verification flow, plus the backend identity tests. Live sign-in and the live PostgreSQL membership lookup remain unverified until the owner configures the local database connection. After a verified organization context, the React panel now performs read-only project/task list requests and displays them separately from local records. It does not create/update/delete cloud records or synchronize local data. CI run #271 passed the mocked browser read-only snapshot flow; live database reads remain unverified until the restricted connection is configured. Conflict-safe synchronization, offline reconciliation, Gemini runtime calls and AI employee execution remain unimplemented.


## Personal Planner cloud sync — implementation checkpoint

The React Founder workspace at `/app/` now includes a private cloud-backed Personal Planner in draft PR #22, stacked on the existing local Planner foundation. The feature stores a versioned document containing tasks, events, reminders and notes in `public.personal_planner_documents`, scoped to the authenticated principal and organization. PostgreSQL RLS is enabled and forced, and the authenticated API uses the restricted backend connection and Founder RBAC permissions.

- Cloud edits use an expected version, so an older device receives a conflict instead of overwriting a newer document.
- Existing browser-local entries are not uploaded during sign-in. The signed-in Planner offers a reviewed import that preserves the browser copy and does not replace cloud entries with matching IDs.
- The older Planner at `/` remains browser-local; its UI links to `/app/` for the cross-device Planner.
- Exact implementation head `4e7dedb44c82b814efc501654fedaab097838533` passed the full configured CI workflow: [run #48054852616 (#523)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48054852616).

**This is not live in Supabase yet.** The live AICompany project still has only the first eight identity/RBAC migrations; neither `personal_planner_documents` nor the work-management `projects`/`tasks` tables are present. No production migration or user data upload was performed. The Planner migration remains repository code awaiting review and explicit deployment approval.

**Public/mobile deployment is also not ready.** The HTTP server currently rejects non-loopback bind addresses. Before accessing the same deployed instance from a phone over the internet, choose a hosting target and configure a secure HTTPS/reverse-proxy deployment that exposes the API without bypassing the existing identity and tenant boundaries. Configure `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as private deployment settings. No hosting provider or deployment target has been configured by this checkpoint.

Not included: background reminders/notifications, recurring schedules, offline write queues, real-time push updates, automatic Google Calendar sync or cross-timezone conversion.
