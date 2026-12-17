# ADR 0023: Founder-only single-workspace persistence model

- Status: Accepted direction; schema and repository refactor required before production migration
- Date: 2026-12-09
- Supersedes: organization-membership and tenant-scoped persistence assumptions for current-phase application data
- Related: ADR 0020, ADR 0022, docs/architecture/FOUNDER-SINGLE-WORKSPACE-DATA-MODEL.md

## Context

The Founder wants one personal AI Company OS. The current phase has one human owner and one private workspace. There are no customer accounts, staff accounts, organization membership workflows, role matrix, or multi-tenant product requirements. Application login is deferred.

The repository's existing work-management, approval, import-ledger and Planner migrations were designed around organization_id, principal_memberships, tenant RLS and principal-scoped records. That is inherited architecture and does not match the current product boundary. The live Supabase database has only the original eight identity/workforce/RBAC migrations; the work-management, approval, import-ledger and Planner data migrations are not installed in production.

## Decision

1. **One Founder workspace only.** The application resolves one fixed workspace from server-only configuration. No client-selected workspace or organization.
2. **No membership system.** Current application data must not require organizations, principal_memberships, invitations, membership checks, staff accounts or role assignments. Existing legacy tables remain untouched until a separately reviewed dependency/removal plan is safe.
3. **No enterprise RBAC.** The Founder is the only human decision-maker. Keep domain safety rules (approval, self-review prevention, action limits, audit evidence) as domain invariants, not as a configurable role/permission product.
4. **Canonical database.** Projects, products, plans, tasks, notes, schedules, decisions, AI employee definitions, execution history and knowledge records must be persisted server-side and shared between the Founder's approved devices.
5. **Single-workspace schema boundary.** Introduce one explicit Founder workspace identity and make current application records reference that workspace. Do not use organization_id as a disguised tenant key. Do not create more workspaces or membership tables in this phase.
6. **Server-derived actor context.** The server supplies the Founder actor for human actions. AI employee and system actors use explicit actor kinds and stable internal IDs. Requests cannot submit or override actor/workspace identity.
7. **Least privilege and database isolation.** Keep PostgreSQL credentials server-only, use a restricted runtime role, transaction boundaries, workspace-scoped database context and tested RLS or equivalent database enforcement. Never expose the database URL to the browser.
8. **Durable integrity.** Use stable IDs, foreign keys, timestamps, optimistic versions, append-only activity/evidence records and explicit conflict handling. Keep approval payload snapshots and decision events immutable.
9. **Safe migration.** Do not import browser-local records automatically. Build a complete source-to-target mapping, export/backup, preview, validate relationships and duplicate IDs, then require the Founder's explicit import approval.

## Required current-phase record domains

- Workspace settings and project portfolio
- Products and initiatives (kept distinct from projects where the domain requires it)
- Plans, milestones and reviews
- Tasks, acceptance criteria, blockers, assignments and evidence
- Notes, reminders, events and schedules
- Founder decisions and approval requests, immutable payload snapshots and decision history
- AI employee/manager profiles, capabilities and reporting relationships
- Agent runs, task execution attempts, tool/action records and outcomes
- Knowledge sources, documents, conversations, extracted facts, provenance, versions and retrieval metadata
- Append-only activity/audit history

The exact columns and relationships must be mapped from existing domain types, browser workspace state, current APIs and the Founder's actual record requirements before writing migrations. Do not invent fields merely to fill a template.

## Explicitly deferred

- Company OS email/password login, app sessions and account recovery
- Customer/staff accounts, organizations, membership lifecycle and invitations
- Multi-tenant isolation and customer provisioning
- Enterprise RBAC, configurable roles and permission administration
- Commercial onboarding, billing and SaaS operations

These may be reconsidered only after an explicit Founder decision and a separate architecture review.

## Migration consequence

PR #25 currently removes the Company OS login flow, but it still inherits organization/principal IDs in the authorization and PostgreSQL transaction/repository interfaces. Its Planner migration is also organization/principal-scoped. Therefore **PR #25 is not yet the final persistence architecture and must not be merged or applied to production as-is**. Retain it as the direct-access implementation baseline while the single-workspace persistence refactor is designed and validated.

No live database schema, records, deployment, or network gateway is changed by this ADR.
