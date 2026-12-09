# ADR 0020: Founder-first personal Company OS

- Status: Accepted for the current phase; future expansion deliberately deferred
- Date: 2026-12-09
- Scope: one human owner, one personal workspace, one private instance shared across devices
- Supersedes multi-organization / multi-principal product assumptions in ADRs 0016 and 0019 for the current phase
- Login clarification: no Company OS email/password login in the current phase; see ADR 0022

## Context

The Founder is building this system for personal use: projects, products, plans, tasks, notes, schedules, decisions, knowledge and AI employees. The same data must be available on the Founder’s laptop and phone through one always-on application and one canonical database.

The Founder has explicitly deferred an application login and password prompt. The current phase should open directly when reached through the approved private access path. This does not authorize public, unauthenticated internet access. Remote access must be restricted at the network layer before the app is exposed outside the local machine.

The previous design added Supabase Auth, organization selection, principal membership, RBAC and a new owner email/password session. Those application login and multi-user flows are not required now.

## Decision for the current phase

- One human owner and one personal workspace.
- **No Company OS email/password login, login page, app session or account-management UI in this phase.**
- No customer/staff accounts, invitations, public signup, organization selector, membership workflows, tenant provisioning, customer data partitions or enterprise RBAC product now.
- The app derives its single Founder/workspace context on the server from private runtime configuration. Browser requests must never choose their own owner, workspace, organization or principal IDs.
- Direct app access is permitted only behind a verified private ingress. Until that ingress is configured and tested, the server remains local-only / loopback-bound. Public DNS + a public reverse proxy is not an acceptable substitute.
- Keep database connection credentials and AI/provider credentials server-side. These are infrastructure secrets, not Company OS user-login credentials.
- Projects, products, plans, tasks, notes, schedules, decisions, knowledge and activity records must become durable in the canonical server-side database. Browser storage may be retained as temporary cache or an explicit import source, but not as the cross-device source of truth.
- Preserve stable IDs, timestamps, relationships, version checks and non-destructive imports. Use optimistic concurrency where multiple devices can edit the same record.
- Retain consequential-action approvals, evidence history, least-privilege database access and isolated agent execution. These are safety controls, not a customer-facing login or enterprise RBAC feature.

## Future-capable architecture boundaries

Keep responsibilities separate so a future login can be introduced without rewriting domain workflows:

1. **Identity/access boundary:** current phase uses a trusted private-network ingress and one server-configured Founder context. A future app identity/session provider can be added behind an interface if the Founder later requests it.
2. **Workspace context boundary:** current resolver supplies the single configured personal workspace and Founder actor. Never trust client-supplied workspace/actor IDs.
3. **Action policy and approvals:** approval of consequential actions remains separate from how the browser reaches the app. Future delegated users must not bypass approval rules.
4. **Application and persistence contracts:** domain services and repositories must not depend on the ingress vendor. Keep stable record IDs, versions and event history.
5. **Agent execution boundary:** workers receive task-scoped inputs and narrowly scoped credentials; they do not inherit the Founder’s browser session or full database credentials.

Do not add dormant membership systems, tenant columns everywhere, signup, permission matrices or frameworks for hypothetical scale. Introduce those only after a concrete future requirement and an explicit decision.

## Existing database compatibility note

The live Supabase database contains a small set of legacy organization, principal, membership and RBAC records from the previous prototype. Some repositories, foreign keys, RLS policies and audit events still depend on those structures. They may be used as internal compatibility identifiers while the application moves to the one-Founder model, but they must not appear as user-facing account or membership features. Do not delete or rewrite them until each dependent service, policy and migration has been traced and tested.

## Consequences

- PR #22 remains an unmerged reference and must not be merged as-is; it implements the previous Supabase Auth / membership / tenant-scoped Planner model.
- The owner email/password and owner-session runtime from the founder-private-HTTPS experiment are deferred. Do not configure them or apply the owner-session migration in the current phase.
- A single application server and canonical database will provide shared state across laptop and phone once the data APIs, schemas, migration, backup and private ingress have been implemented and tested.
- Future application login, multiple users or commercial use requires an explicit new decision, threat model, migrations and isolation tests.

## Explicit non-goals for this phase

- Company OS app login, account recovery, logout or password reset.
- Customer/staff accounts, public signup, invitations or account administration.
- Organization or tenant membership flows.
- Multi-tenant storage, customer provisioning, subscriptions or enterprise RBAC.
- Commercial launch or customer onboarding.
- Removing action approvals, auditability or execution isolation to simplify access.
