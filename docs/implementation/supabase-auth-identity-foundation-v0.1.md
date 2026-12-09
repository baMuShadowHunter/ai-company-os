# Supabase Auth and canonical identity foundation v0.1

- Status: migration and server-side verifier implemented; runtime wiring and Founder onboarding are not enabled
- Supabase project: AICompany (`maibjtwdqsjxpprpdcma`)
- Auth provider: Supabase Auth
- Canonical identity: `public.principals`
- Human mapping: `public.human_users`
- Organization access: `public.principal_memberships`

## Implemented

- Stable organization UUID, unique slug, display name and lifecycle status.
- Distinct human, agent, service and runtime-worker principal types.
- Explicit unique mapping from Supabase Auth user ID to canonical human principal.
- Explicit time-bounded organization membership, unique per principal/organization.
- No organization, Founder, human mapping or membership is seeded. The existing Auth user is not assumed to be the CEO.
- RLS is enabled on all four tables; `anon` and `authenticated` receive no table privileges.
- A non-login `company_identity_reader` role has scoped SELECT access. Its RLS policies require transaction-local verified Auth-user or canonical-principal context.
- A server-only verifier validates bearer tokens through Supabase Auth `/auth/v1/user`, then resolves the canonical mapping. It does not trust browser-supplied principal IDs or decode unverified JWT claims.
- Both identity adapters switch to `company_identity_reader` inside read-only transactions.

## Required before login is usable

1. Provision a dedicated backend LOGIN role and grant it membership in `company_identity_reader`.
2. Configure a server-only PostgreSQL pool and Supabase URL/publishable key. Never expose database credentials or secret keys in browser code or chat.
3. Add an explicit, audited Founder onboarding operation that creates the organization, human principal, Auth-user mapping and initial membership atomically. Do not infer which existing Auth user is the Founder.
4. Wire the verifier and membership reader into the Fastify organization-context guard.
5. Add resource-level grants and authenticated project/task APIs. Organization membership alone does not authorize every project, task or artifact.
6. Add a secure account/login UI and local environment setup.

This is an identity foundation, not an active Founder account, complete login system or production authorization sign-off.
