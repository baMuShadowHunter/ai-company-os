# Product scope: Founder-first personal Company OS

**Current owner:** one person — the Founder  
**Current purpose:** private personal productivity and AI operations workspace  
**Current deployment:** one shared private instance, accessed from the owner's laptop and phone over HTTPS  
**Future direction:** intentionally open; this phase does not decide whether the system may later support a wider product or organization

## What we are building now

A personal AI Company OS for the Founder's own projects, plans, products, knowledge and AI workforce. It should help the owner plan and track work, coordinate specialist AI employees, review evidence, manage decisions and build a continuously useful personal knowledge system.

The current running system has one human owner, one private workspace and one owner login. It is not being launched as a SaaS product in this phase.

## Current-phase product rules

1. **One human account now.** Only the configured owner can sign in. No public signup, customer accounts, invitations, staff login, user directory or account-management UI.
2. **One personal workspace now.** Projects, plans, products, tasks, notes, decisions and knowledge belong to the Founder's shared workspace. No organization selector, membership workflow, tenant provisioning or customer isolation is implemented in this phase.
3. **One canonical database.** All devices use the same server-side database. Browser storage is transient state, offline cache or an explicit import source, never the canonical cross-device copy.
4. **One login, server-managed.** The owner email and Argon2id password hash are private server configuration. Sessions use opaque random tokens stored as hashes in the database and delivered only through HttpOnly, Secure, SameSite cookies.
5. **Future-capable boundaries, not premature features.** Keep authentication, workspace context, action policy/approval, persistence and agent execution behind clear interfaces. The current implementation supplies one owner and one workspace. Do not implement customer accounts, memberships, multi-tenancy or enterprise RBAC just to prepare for a possible future.
6. **Data continuity.** Preserve stable record IDs, timestamps, relationships, audit evidence and non-destructive imports so the system can evolve without losing the Founder's work.
7. **AI employees remain controlled.** Managers and specialist agents may plan and execute bounded tasks. Destructive, external, financial or irreversible actions still require owner approval. Agent code/tool execution stays isolated from the control-plane database and private credentials.
8. **Build for the actual need.** Prefer the simplest reliable design for one owner. Add capabilities only when the Founder asks for them or real requirements justify them.

## Explicitly not implemented in this phase

- Customer or staff accounts, public registration, invitations or user administration.
- Organization creation, membership selection or membership lifecycle.
- Multi-tenant data isolation, customer provisioning or subscription/billing.
- Enterprise SSO, a broad role/permission matrix or enterprise RBAC product.
- A commercial launch or customer-facing onboarding flow.

These are deferred capabilities, not a decision that they can never exist.

## Architecture extension path

Future evolution should be additive and deliberate:

- Keep the current sign-in behind an identity-provider interface rather than scattering password checks through routes.
- Resolve the current single owner session to one trusted workspace context on the server. Do not accept owner, workspace or actor IDs from browser inputs.
- Keep domain services and repositories behind application contracts. When future use cases demand more than one workspace, introduce account/workspace membership and isolation at those boundaries with explicit migrations and tests.
- Keep action approval distinct from identity. Future users or roles must not silently bypass the existing human-approval and agent-execution boundaries.
- Do not add empty tenant columns, speculative memberships, unused RBAC tables or customer-facing abstractions ahead of actual requirements.

The current Supabase schema contains legacy organization/principal/membership structures from the earlier prototype. They are compatibility scaffolding for existing repositories and audit flows, not a user-facing membership feature. The owner-only path must not expose organization selection or membership administration; progressively simplify this legacy schema only after dependent services and migration proofs have been safely moved.

## Login and security baseline

Single-owner does not mean public or unauthenticated. Require the owner login for the application UI and state-changing APIs. Keep database, model-provider, GitHub and connector credentials server-side. Use Argon2id password hashing, server-managed revocable sessions, login rate limits, origin validation for cookie-authenticated writes, HTTPS, database backups and least-privilege database access.

The password previously shared in chat must be rotated before it is configured. Never reproduce or store that password in Git, documentation, tests, build output or chat-generated deployment files.

## Cross-device requirement

The laptop and phone connect to the same always-on application server and the same canonical database. A private HTTPS domain is the entry point. The app process and database are not exposed as public ports; only the HTTPS reverse proxy is internet-facing.

## Existing implementation warning

PR #22 was built under the earlier multi-tenant assumption using Supabase Auth, organization selection, membership checks, principal-scoped Planner data and RBAC. Keep it unmerged as a reference. Rework the user-facing and persistence boundaries to the Founder-first design before any merge or live migration. No production migration, deployment or browser-data import is authorized by this documentation change.
