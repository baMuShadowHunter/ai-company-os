# Local Supabase runtime setup v0.1

The workspace remains usable in local-only mode with no cloud credentials. Supabase identity mode is optional and activates only when all three variables are configured together.

## Database role

A dedicated `company_os_backend` login has been created in the AICompany database. It has `NOINHERIT` and no direct table grants. It is a member of two non-login roles:

- `company_identity_reader` — the Auth verifier and membership reader switch to this role inside read-only transactions.
- `company_os_runtime` — tenant repositories switch to this role inside organization-scoped transactions.

The backend role is a non-inheriting login. Its connection password is never included in source code or `.env.example`; review or set the credential through a secure Supabase database-role control before connecting. Do not paste it into ChatGPT, source code, GitHub, or issue logs. The runtime role is not the Supabase `service_role` API key.

## Environment

Copy `.env.example` to `.env` and configure:

- `DATABASE_URL`: PostgreSQL connection string for `company_os_backend`, with TLS enabled (`sslmode=require` or stronger) for remote connections.
- `SUPABASE_URL`: AICompany project URL.
- `SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key. It is not a service-role secret.

All three are required together. If all are blank, the server remains in local-only mode. A partial configuration is rejected instead of silently pretending cloud identity is available.

## Start and verify

```sh
npm start
```

- `GET /health/live` checks process liveness.
- `GET /health/ready` checks PostgreSQL reachability when cloud mode is configured.
- `GET /api/v1/identity/context` requires a bearer token and `x-organization-id`; the organization selector is never accepted as proof of membership.

This milestone wires identity verification and membership lookup into the HTTP app. It does not yet provide a sign-in UI, project/task cloud APIs, browser cloud sync, or a connected AI model/agent execution runtime.
