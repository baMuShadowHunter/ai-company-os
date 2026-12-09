# Product scope: Founder-first personal Company OS

**Current owner:** one person — the Founder  
**Current purpose:** private personal operating system for projects, products, plans, tasks, notes, schedules, decisions, knowledge and AI employees  
**Current access:** direct app access; no Company OS login or password prompt in this phase  
**Current data target:** one canonical server-side database shared by laptop and phone  
**Remote access:** private network ingress only; not public unauthenticated internet access  
**Future direction:** wider use and app authentication remain possible future decisions, not current implementation requirements

## What we are building now

A personal AI Company OS for the Founder’s own work. It should help capture, organize and deliver projects and products; plan and track tasks; coordinate specialist AI employees; maintain persistent knowledge; review evidence; record decisions; and report progress.

The current operating model is one human owner, one personal workspace and one private application instance. There is no Company OS sign-in step in this phase. The owner opens the application directly through the approved private access path.

## Current-phase product rules

1. **One owner, one workspace.** All personal records belong to the Founder’s single workspace. Do not build customer/staff accounts, public registration, invitations, a user directory or account administration.
2. **No app login now.** Remove the Company OS email/password prompt, login page, password hash configuration and app session requirement from the current runtime. Keep a clean boundary where app authentication could be introduced later.
3. **Private remote access only.** No-login access must not be reachable from the public internet. Keep the app loopback/local-only until a private network ingress has been selected, configured and tested on the owner’s devices.
4. **One canonical database.** The target source of truth is server-side PostgreSQL. Laptop and phone read/write the same projects, products, plans, tasks, notes, schedules, decisions and knowledge records. Browser storage may be a temporary cache or explicit import source only.
5. **Server-owned Founder context.** The server resolves one trusted Founder/workspace context from private runtime configuration. Do not accept owner, workspace, organization or actor IDs from browser payloads or query parameters.
6. **Infrastructure secrets stay private.** The server still needs a restricted database connection credential and optional provider/API keys. These are not app-login credentials and must never be shipped to browser code, Git or agent workspaces.
7. **Future-capable boundaries, not premature features.** Keep access/identity, workspace context, action approval, persistence and agent execution as separate interfaces. Do not build account or membership features now.
8. **Data continuity.** Preserve IDs, timestamps, links, source provenance, versions and audit evidence. Import existing browser records only after a preview, backup and explicit owner action.
9. **AI employees remain controlled.** Managers and specialists may plan and execute bounded work. Destructive, external, financial or irreversible actions still require owner approval. Agent code/tool execution stays isolated from database and provider secrets.
10. **Build for the actual need.** Prefer the simplest reliable design for one owner. Add capabilities only when the Founder asks for them or real use demonstrates the need.

## Explicitly not implemented in this phase

- Company OS login, passwords, app sessions or account recovery.
- Customer or staff accounts, public registration, invitations or user administration.
- Organization creation, membership selection or membership lifecycle.
- Multi-tenant data isolation, customer provisioning, subscriptions or billing.
- Enterprise SSO or a broad role/permission matrix.
- Commercial launch or customer-facing onboarding.

These are deferred capabilities, not a decision that they can never exist.

## Architecture extension path

- Keep the private-ingress adapter separate from HTTP routes and domain services.
- Resolve incoming private requests to the one Founder workspace context on the server. Do not trust client-supplied owner/workspace/actor IDs.
- Keep repositories and domain services behind application contracts. A later login or additional workspace model can be added at these boundaries after explicit design and testing.
- Keep action approval distinct from browser/network access. Private network access does not automatically approve external, destructive or irreversible AI actions.
- Do not add dormant memberships, tenant IDs, signup or unused RBAC tables for speculative scale.

The live Supabase schema still has legacy organization/principal/membership/RBAC foundations from the previous prototype. Treat them as internal compatibility scaffolding while dependent services are being refactored. Do not expose them in the UI or remove them destructively without dependency analysis and migration proofs.

## Database and cross-device requirement

The same always-on app server and same PostgreSQL database serve both devices. Changes made on the laptop must be visible on the phone after refresh, and vice versa. Each API write must validate input, derive the trusted Founder context server-side, use transaction/version safeguards and return a clear conflict when a stale device attempts to overwrite a newer record.

This is a product requirement, not a claim that cloud sync is already running. Current Projects/Tasks/notes and Planner UI records remain browser-local until the corresponding schema, APIs, migration, backup and device-to-device tests have passed.

## Security and deployment boundary

- Use a server-only least-privilege PostgreSQL connection over TLS.
- Expose no database port and no public Supabase service key.
- Keep the app bound to loopback on the host. A private overlay network (for example, Tailscale Serve) may be evaluated for laptop/phone access without adding a second Company OS login. It is a candidate only; it has not been selected or configured.
- Do not use a public reverse proxy, public DNS endpoint or tunnel that makes the app internet-reachable while it has no app login.
- Back up the database and prove restore before importing irreplaceable personal data.
- Preserve approval gates and isolated agent execution.

## Existing implementation warning

PR #22 was built under the previous multi-tenant assumption using Supabase Auth, organization selection, membership checks, principal-scoped Planner data and RBAC. Keep it unmerged as a reference. Rework the data/persistence boundary to the Founder-first model before merging or applying its migration. The owner email/password session implementation on the founder-private-HTTPS branch is also deferred for this phase. No production migration, deployment or browser-data import is authorized by this document alone.

## Current persistence correction — 2026-12-09

The no-app-login direction is only one part of the Founder-first design. The current repository still contains organization/principal/membership dependencies in its work-management and Planner persistence migrations. These must be replaced in the current application data path by the single-workspace model described in ADR 0023 and FOUNDER-SINGLE-WORKSPACE-DATA-MODEL.md.

Do not treat a single seeded organization and membership as an acceptable substitute for the requested architecture. Do not merge PR #25 or apply its Planner migration to production until the authorization, transaction, repository and migration layers no longer require organization membership or tenant-scoped principal records for current-phase data.

The intended canonical store covers projects, products, plans, tasks, notes, schedules, decisions, approvals, AI employee definitions, execution history and knowledge provenance. Browser-local records remain migration inputs only. The field-level mapping and schema are still to be designed and tested; this scope statement does not authorize a production write.

