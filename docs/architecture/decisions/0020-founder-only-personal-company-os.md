# ADR 0020: Founder-only personal Company OS

- Status: Accepted product direction; implementation migration required
- Date: 2026-12-09
- Supersedes the multi-organization / multi-principal assumptions in ADRs 0016 and 0019 for the Founder-only deployment.
- Scope: one owner, one private Company OS instance, multiple personal devices. This is not a commercial SaaS product.

## Context

The Founder has clarified that this project is being built only for personal use. There is no decision to sell, commercialize, offer accounts to customers or support multiple organizations. The Founder is the only human user. The same private instance must be usable from the Founder’s laptop and phone.

The previous Supabase identity, organization-membership, principal and role-based authorization design was introduced under a multi-user product assumption. That assumption is not part of the current product purpose and should not drive new implementation work.

## Product decision

- Build one personal Company OS for one owner. Do not design for customer tenants, multiple companies, staff accounts, invitations, organization discovery or subscription plans unless the Founder explicitly changes this decision later.
- Use one simple owner login as the UI entry gate. The configured owner email is the only accepted account. There is no user administration, role matrix or feature-level RBAC system.
- The owner email and password are runtime configuration, not source code. Never commit plaintext credentials, paste them into documentation, expose them in build output or store them in browser JavaScript. Store a strong password hash (Argon2id preferred; bcrypt with an appropriate work factor is an acceptable alternative) in a private server-side configuration/secret store. The owner can rotate it without a source-code change.
- A login session identifies the single owner. Application records do not need organization IDs, user IDs, membership joins or multi-tenant policy branches solely to distinguish customers. Keep stable record IDs and audit timestamps where operationally useful.
- Store the shared Planner and Company OS data in one server-side database used by the private instance. All of the owner’s signed-in devices access the same records. Browser storage may be used for transient UI state or a clearly labelled offline cache, not as the canonical copy.
- Backups and restore must cover the personal database. Import/migration from the old local Planner must be explicit, previewed, idempotent and non-destructive until the owner approves it.

## Minimum security that remains

Removing multi-user authorization does not mean exposing the personal system or its secrets.

- Require the single owner login for the application UI and state-changing APIs.
- Store sessions in secure server-managed cookies (HttpOnly, Secure in HTTPS deployments, SameSite appropriately configured); do not put the password or long-lived secret in localStorage.
- Use HTTPS for access over the internet. Bind only to a private interface/private network until a secure deployment path is deliberately configured.
- Keep database, GitHub, model-provider and connector credentials server-side. Never make them available to the browser or an agent workspace by default.
- Keep execution isolation for agents that run code, inspect repositories or use tools. Give workers only the minimum task-scoped credentials they need. Keep human approval for destructive, external, financial or irreversible actions. These controls protect the owner and the machine; they are not a multi-user RBAC product.
- Validate inputs, rate-limit login attempts, protect cookie-authenticated writes against CSRF, back up the database and preserve audit/evidence for consequential agent actions.

## Consequences

- Supabase Auth, organization membership resolution, canonical human/agent principals, organization roles, permission catalog and tenant-scoped application APIs are not the target identity model for this personal deployment.
- The current cloud Planner PR #22 was implemented against the previous multi-tenant assumption. Keep it as an unmerged draft/reference only; do not merge it as-is. Rework the persistence/API layer toward a single-owner personal database before integration.
- The existing personal_planner_documents design keyed by organization_id and principal_id should be replaced or simplified to a single personal Planner document/entry model, without organization-membership foreign keys or organization-scoped RLS.
- Existing agent audit, approval, tool isolation and execution-boundary work remains relevant. A single owner still needs protection against accidental destructive actions and untrusted code.
- This direction does not select a hosting provider. Internet access from laptop and phone requires one shared always-on server reachable over HTTPS; a private-network-only deployment has a different exposure model.

## Explicit non-goals

- No public signup, customer accounts, multiple user profiles or tenant provisioning.
- No enterprise SSO, organization membership lifecycle, admin/staff role hierarchy, per-customer billing or commercial multi-tenancy.
- No general-purpose authentication platform. One owner login is enough.
- No hardcoded password or default credential committed to Git.

## Migration plan

1. Freeze new work on multi-tenant auth/RBAC expansion. Do not merge PR #22 in its current form.
2. Inventory existing Supabase/Auth/identity dependencies and separate essential database/runtime protections from multi-user identity features.
3. Design the single-owner login/session flow and secure runtime configuration without embedding the supplied credential.
4. Simplify Planner and personal data schema to one owner’s canonical records; preserve legacy IDs and support explicit import from browser storage.
5. Choose private network versus HTTPS internet deployment before opening any listener beyond loopback.
6. Remove obsolete Supabase identity/RBAC components only after their references and tests are migrated, not by deleting broad security boundaries blindly.

## Owner credential handling

The Founder supplied an owner email and password in chat as a configuration instruction. The password is intentionally not reproduced here or stored in Git. Because it was shared in a chat, treat that particular password as exposed and rotate it before enabling the login. Configure the replacement privately on the server.
