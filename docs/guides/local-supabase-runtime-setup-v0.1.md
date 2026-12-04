# Local Supabase runtime setup v0.1

The React Founder workspace remains usable in browser-local mode. Supabase Auth sign-in is configured separately from the authenticated Company OS database API.

## Public browser configuration

Copy `.env.example` to `.env`. It contains the AICompany project URL and publishable key. These values are intended for browser use; they are not database passwords or service-role secrets.

With only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, the API serves public sign-in configuration and the React panel can sign in the existing Founder account. The Supabase SDK persists and refreshes its browser session. The sign-in interface has been browser-tested with mocked Auth responses, but a live sign-in to the owner's account has not yet been verified.

## Database role

A dedicated `company_os_backend` login exists in the AICompany database. It has `NOINHERIT` and no direct table grants. It is a member of two non-login roles:

- `company_identity_reader` — Auth verification and current organization membership lookups.
- `company_os_runtime` — tenant-scoped application repositories.

Set `DATABASE_URL` in the local `.env` using the restricted `company_os_backend` login and TLS (`sslmode=require` or stronger). Set its password through a secure local/Supabase workflow; do not paste it into ChatGPT, source code, GitHub, or issue logs. Never use the `postgres` or `service_role` credential.

All three runtime values are required before authenticated organization/API routes become available: `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Supabase URL + publishable key without DATABASE_URL enables sign-in only and does not claim database APIs are connected. In that state, the panel will explain that organization membership and database API access are unavailable until the restricted connection is configured.

## Start and verify

For local development, run Vite and the API in separate terminals:

```sh
npm run dev
npm run dev:api
```

Use `http://127.0.0.1:4317/app/` for the React workspace. For a production-style local run, use `npm run build && npm start`.

- `GET /api/v1/client-config` exposes only the public Supabase URL and publishable key, or `authConfigured: false`.
- `GET /api/v1/identity/organizations` requires a verified bearer token and returns current active memberships from the restricted identity reader.
- `GET /api/v1/identity/context` additionally requires `x-organization-id`; the selector is never proof of membership.
- `GET /health/live` checks process liveness; `GET /health/ready` checks PostgreSQL reachability when configured.

## Data boundary

Signing in verifies identity only. It does not migrate, upload, merge, overwrite or synchronize `company-os.local.v1`. Browser-local records and cloud API records remain separate until an explicit cloud workspace/sync workflow is designed and verified.

CI run #268 passed the mocked browser sign-in and organization verification flow, plus the backend identity tests. Live sign-in and the live PostgreSQL membership lookup remain unverified until the owner configures the local database connection. After a verified organization context, the React panel now performs read-only project/task list requests and displays them separately from local records. It does not create/update/delete cloud records or synchronize local data. CI run #271 passed the mocked browser read-only snapshot flow; live database reads remain unverified until the restricted connection is configured. Conflict-safe synchronization, offline reconciliation, Gemini runtime calls and AI employee execution remain unimplemented.
