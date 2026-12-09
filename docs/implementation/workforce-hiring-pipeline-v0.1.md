# AI workforce hiring pipeline v0.1

- Status: domain lifecycle, application service, PostgreSQL repository and tenant-scoped schema foundation implemented.
- Owner: Founder & CEO.
- Scope: AI employee role creation for the personal Company OS.

## Operating rule

When a manager receives a task, the workforce gap assessor:

1. Checks active AI workforce profiles for declared capabilities that cover the required work.
2. If a capability match exists, returns matching profiles for a manager capacity check. A capability match is not proof that an employee has available capacity.
3. If there is no match, asks the role-design model for a role title, level and complete role charter.
4. Validates that the charter covers every required capability and creates one idempotent requisition.
5. Submits the requisition to the CEO review queue. Repeated requests for the same source task and capability set resolve to the existing requisition instead of creating duplicate hires.

## Requisition lifecycle

`draft → awaiting_ceo_review → approved → sourcing → candidate_review → ready_to_activate → filled`

A requisition may be rejected or cancelled with a recorded reason. Each transition uses optimistic version checks and appends an attributed event in the same PostgreSQL transaction as the record change.

## Approval and activation boundaries

- A new AI employee requisition requires a separate human approval permission. Persisted RBAC grants this only to the Founder & CEO role; HR and department-manager roles cannot approve or reject hiring.
- An AI manager cannot approve its own hiring request.
- A candidate must be an AI workforce profile in the same organization and department, cover the requested capabilities, and have a canonical agent principal.
- A candidate profile must be planned before it can be marked ready to activate.
- A requisition is filled only after the candidate profile is active.
- The role charter does not grant tools or permissions. Those require separate, explicit authorization.
- No model-provider spend, external access or consequential permission is silently approved.

## Implemented boundary

- Domain lifecycle and validation.
- Manager-only gap assessment application service.
- Persisted organization role/permission foundation and a PostgreSQL hiring authorization adapter; the adapter is not yet wired to the HTTP routes.
- Existing capability matching, with explicit capacity-review caveat.
- Model-generated charter validation.
- Idempotent requisition lookup.
- CEO approval/rejection gate and candidate readiness checks.
- Tenant-scoped PostgreSQL requisition repository.
- RLS-protected department, workforce-profile, charter-history and requisition tables.
- Explicit removal of default table privileges from `anon`, `authenticated` and `service_role`; only scoped non-login backend roles retain intended table grants.
- Append-only requisition event history.

## Not yet live

The app's authenticated runtime and model adapter are not wired to this service. The HR & Talent Manager workforce profile is currently planned, not active. This code does not claim that an autonomous HR agent is already hiring or that AI employees are executing tasks. Those require model-backed agent identity provisioning, authorization grants, orchestration and a connected application runtime.


## Runtime privilege boundary

AI principals are created only through the tenant-checked `provision_ai_employee_principal` database function. The non-login runtime role has no direct insert privilege on principal or membership tables and no direct delete privilege on departments, workforce profiles or requisitions. Lifecycle states and attributed events preserve the audit trail.
