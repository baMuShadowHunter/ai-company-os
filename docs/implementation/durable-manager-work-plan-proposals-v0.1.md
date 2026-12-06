# Durable manager work-plan proposals v0.1

## Implemented

- PostgreSQL repository for manager-generated company plan drafts.
- Persists the validated plan JSON together with trusted organization, project, proposing principal, manager profile, creation time and CEO-review state.
- Revalidates active project, active proposing principal and the canonical manager-profile/principal relationship inside the tenant transaction.
- Rejects model plan identity/goal envelope mismatches and high-risk work without explicit CEO approval.
- Adds tenant-scoped read-by-ID and project-scoped listing for future CEO inbox and reporting.
- Writes an append-only, actor-attributed proposal history record in the same transaction.
- FORCE RLS on proposal and history tables; runtime history role can only SELECT/INSERT.
- Added production migration `20261206000700_company_work_plans.sql`; the tenant proof now applies this migration instead of creating a test-only schema.

## Verification

Integration tests cover persistence, CEO-review state, project listing, tenant isolation, active manager identity, active project requirement, invalid risk gate, trusted identity envelope and duplicate identity.

## Boundaries

- The Gemini REST adapter is composed into the authenticated planning service when `GEMINI_API_KEY` and `GEMINI_MODEL` are configured. CI uses a mocked provider; no live API credential or request is verified.
- Authenticated, tenant-scoped POST/GET proposal routes and RBAC checks are implemented.
- The model prompt now refuses to fabricate a plan when required context is missing; an empty proposal is rejected and not saved.
- This persists proposals only. CEO approve/reject decisions, task-draft creation, worker dispatch, evidence review and autonomous manager loops remain separate milestones.
