# Product scope: Founder-only personal Company OS

**Owner:** one person — the Founder  
**Purpose:** private personal productivity and AI operations workspace  
**Commercial status:** not for sale; no commercialization decision has been made  
**Deployment target:** one shared private instance, accessed from the owner's laptop and phone

## What we are building

A personal AI Company OS that helps its owner plan, organize projects and knowledge, coordinate specialist AI workers, review evidence and make decisions. It is not a SaaS product or a product for multiple customers.

## Product rules

1. **One owner only.** The Founder is the only human account. Do not build customer signup, invitations, multiple organizations, tenant provisioning, staff accounts or per-customer plans.
2. **One simple login.** A single configured owner email/password is enough for the product's UI entry gate. No user roles, organization membership workflow, admin hierarchy, enterprise SSO or general-purpose RBAC system is needed.
3. **No credentials in Git.** Configure the owner account privately on the server. Store a password hash, not plaintext. Never put the password in source, docs, browser code, CI output or commit messages. The password already shared in chat must be rotated before use.
4. **One canonical database.** Planner, projects, tasks, notes, decisions and personal knowledge should persist on the shared server database so the same data is available on all signed-in devices. Browser storage is only for transient state, offline cache or an import source.
5. **Personal backup and recovery.** The owner needs database backups, export and restore with a review step. Migration from existing browser-local data must preserve IDs and avoid destructive replacement.
6. **AI employees remain controlled.** AI managers may coordinate specialist agents, but important or irreversible actions must come back to the owner for approval with evidence. Agent code/tool execution stays isolated from the control-plane database and private credentials.
7. **Build for this purpose first.** Prefer the simplest architecture that serves one owner reliably. Do not add abstraction solely for hypothetical future customers. Reconsider scale only when the owner explicitly requests it.

## What we are not building

- A commercial SaaS, marketplace, subscription service or multi-company platform.
- A multi-tenant identity service, user directory, role/permission matrix or staff-management login system.
- Public signup, invitations, customer onboarding or customer billing.
- Automatic cloud upload of the existing browser Planner without owner review.

## Login and safety baseline

"Single owner" does not mean "publicly open". The owner login must protect the app and its write APIs. Sessions must be server-managed; password hashes and integration credentials remain server-side. HTTPS is required for internet access. Login attempts should be rate-limited and cookie-authenticated writes protected against CSRF.

Keep security that protects the owner's data and computer: database backups, secret isolation, input validation, audit history, sandboxed agent execution and explicit approval of destructive/external/irreversible actions. These are safety controls, not multi-user authorization features.

## Data model direction

Prefer personal records without organization, customer-tenant or human-principal joins when those fields exist only to distinguish multiple customers. Keep ordinary stable record IDs, timestamps, ownership-independent relationships and action history where useful. A single-owner database can still use database constraints and least-privilege database credentials; it does not need per-owner row-level authorization policies when there is only one owner.

## Cross-device requirement

The laptop and phone must connect to the same always-on server and the same canonical database. The remaining deployment choice is whether this server is reachable only through the owner's private network or over the internet through HTTPS. The login and network design must match that choice.

## Current implementation warning

The cloud Planner PR #22 was built under the previous multi-tenant assumption using Supabase Auth, organization membership, principal IDs, Founder RBAC permissions and tenant RLS. Keep it unmerged and use it as implementation reference only. Rework that layer to match this product scope before merge or live migration. The live database has not received the Planner migration and no local Planner entries have been uploaded.
