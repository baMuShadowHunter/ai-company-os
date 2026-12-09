# ADR 0020: Founder-first personal Company OS

- Status: Accepted for the current phase; future expansion deliberately deferred
- Date: 2026-12-09
- Scope: one human owner, one personal workspace, one private instance accessed from multiple devices
- Supersedes multi-organization / multi-principal product assumptions in ADRs 0016 and 0019 for the current phase

## Context

The Founder is building this system for personal use now: their projects, plans, products, tasks, notes, decisions, knowledge and AI employees. The current deployment must serve one human account across laptop and phone. The Founder has also clarified that wider use may be considered in the future. The architecture should therefore preserve sound extension boundaries without implementing multi-user product features prematurely.

The earlier design introduced Supabase Auth, organization membership selection, canonical principals, organization RBAC and tenant-scoped Planner persistence. That was based on a wider product assumption and is not appropriate as the current user experience or implementation target.

## Decision for the current phase

- The only human sign-in is one configured owner email and password.
- The application has one personal workspace and one canonical database.
- Do not build customer/staff accounts, invitations, user administration, organization selectors, membership workflows, multi-tenancy, customer-specific data partitions, enterprise SSO or a general-purpose RBAC product now.
- The server authenticates the owner and injects a trusted workspace/actor context. Browser requests never choose their own owner, workspace, organization or principal IDs.
- Keep personal records stable and durable across devices. Use optimistic concurrency where multiple devices can edit the same aggregate.
- Use a password hash (Argon2id) stored as private server configuration, never plaintext. The credential previously pasted into chat is considered exposed and must be rotated before use.
- Store only hashes of opaque random session tokens in a private database table. Send the token only in an HttpOnly, Secure, SameSite cookie. Support expiry, logout/revocation and rate-limited login.
- All state-changing cookie-authenticated requests validate their same-origin boundary. HTTPS is required for remote access.
- Retain action approvals, evidence history, least-privilege database credentials and isolated agent execution. These protect one owner and the machine and are not enterprise RBAC.

## Future-capable architecture boundaries

Build only the interfaces needed by the current implementation, but keep responsibilities separate:

1. **Identity boundary:** the current provider verifies one owner credential and session. Future account providers can be added behind the same boundary.
2. **Workspace context boundary:** the current resolver returns the one configured personal workspace and owner actor. A future requirement for multiple workspaces can evolve this resolver without trusting client-supplied scope IDs.
3. **Action policy and approvals:** safety policy is separate from login. Current owner authority is simple; future delegated access must be an explicit policy decision and cannot bypass approval requirements.
4. **Application and persistence contracts:** UI code should not depend on identity-provider details. Stable IDs, versions, event history and repository interfaces should be preserved so future account/workspace isolation can be introduced with additive, tested migrations.
5. **Agent execution boundary:** workers receive task-scoped inputs and narrowly scoped credentials; they do not inherit the owner's browser session or full database credentials.

Do not add dormant membership systems, tenant IDs on every table, customer signup, permission matrices or abstract frameworks just for speculative future scale. Introduce them only after the Founder changes the product scope and concrete use cases justify the schema and threat model.

## Existing database compatibility note

The current Supabase database already contains one seeded personal organization, one active human principal and one membership record from the earlier identity prototype. Some current repositories, RLS policies, audit events and authorization services still use these legacy identifiers. They may remain as internal compatibility scaffolding during the transition, but the product must not expose organization selection or membership management. Do not seed additional organizations or identities. Simplify or rename these internals only after each dependent repository and migration has been converted and verified; avoid destructive schema removal while application code still relies on them.

## Consequences

- PR #22 remains an unmerged draft/reference. Its Supabase Auth + organization selector + membership/RBAC + tenant-scoped Planner implementation must not be merged as-is.
- The owner-only runtime path will not expose Supabase Auth to the browser. Supabase Postgres remains a hosted database, accessed through the restricted server-side database role with TLS.
- One database and one shared server provide consistent laptop/phone state.
- A later product expansion remains possible, but it will require an explicit decision, an updated threat model, migrations, isolation tests and a review of agent delegation/approval semantics.

## Explicit non-goals for this phase

- Public signup, customer or staff login, invitations and account administration.
- Organization or tenant membership flows.
- Multi-tenant storage/RLS policies or enterprise RBAC.
- Commercial launch, subscriptions or customer onboarding.
- Removing agent approval, audit or execution isolation in the name of simplicity.
