# Organization RBAC foundation v0.1

- Supabase project: AICompany
- Organization: `personal-company`
- Status: role/permission schema applied; Founder CEO role assignment verified; authorization adapter implemented but not yet connected to HTTP routes.

## Persisted role templates

| Role | Permissions | Approval authority |
|---|---|---|
| Founder & CEO | Hiring assess/manage/approve; workforce profile read/manage; project/task permissions; company settings; audit read | Can approve/reject AI hiring requisitions |
| HR & Talent Manager | Hiring assess/manage; workforce profile read; task read | Cannot approve/reject hiring |
| Department Manager | Hiring assess/manage; workforce profile read; project/task read/create/assign | Cannot approve/reject hiring |
| Specialist | Workforce profile read; task read | No hiring authority |

The HR & Talent Manager role definition exists, but the workforce profile remains planned and has no agent principal or role assignment yet.

## Implemented

- Global permission catalog with risk classifications.
- Organization-scoped role templates and role-permission mapping.
- Time-bounded, revocable principal-role assignments.
- Direct resource-grant table for future project/task/resource-scoped grants.
- Append-only role-assignment event history.
- Founder & CEO role assignment created as a system bootstrap event.
- The Founder account's active role assignment includes `workforce.hiring.approve`.
- Runtime role can read RBAC records but cannot mutate role definitions, role permissions, assignments or resource grants.
- No table privileges are granted to `anon`, `authenticated` or `service_role`.
- `PostgresWorkforceHiringAuthorization` checks current principal status, active membership, role assignment validity and requested permission on each call; it does not cache authorization.

## Boundaries

- Job title and role level are descriptive only; permissions come from persisted role-permission rows.
- HR and department managers may assess gaps and manage approved hiring stages but cannot approve hiring.
- The current authorization adapter resolves organization-scoped hiring permissions. It does not yet evaluate resource grants.
- Role/permission mutation APIs and a CEO-facing access-management UI are not implemented. RBAC tables are read-only to the runtime until those governed use cases exist.
- The hiring service and authorization adapter are not yet wired to HTTP routes or a model-backed role-design provider.
- Authentication context is verified separately from authorization; membership alone does not imply permission.

## Next integration gate

Wire the persisted authorization adapter into the workforce hiring service and its API routes, then connect a role-design model provider and task intake. Do not activate the HR agent until an agent principal, profile, role assignment, scoped tool grants and evaluation evidence exist.
