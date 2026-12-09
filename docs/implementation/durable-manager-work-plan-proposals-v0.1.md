# Durable manager work-plan proposals v0.1

## Implemented

- PostgreSQL repository for manager-generated company plan drafts.
- Persists the validated plan JSON together with trusted organization, project, proposing principal, manager profile, creation time and CEO-review state.
- Revalidates active project, active proposing principal and the canonical manager-profile/principal relationship inside the tenant transaction.
- Rejects model plan identity/goal envelope mismatches and high-risk work without explicit CEO approval.
- Adds tenant-scoped read-by-ID and project-scoped listing for future CEO inbox and reporting.
- Writes an append-only, actor-attributed proposal history record in the same transaction.
- FORCE RLS on proposal and history tables; runtime history role can only SELECT/INSERT.

## Verification

Integration tests cover persistence, CEO-review state, project listing, tenant isolation, active manager identity, active project requirement, invalid risk gate, trusted identity envelope and duplicate identity.

## Boundaries

- The manager planning model remains an injected port; no provider SDK or API credential is configured.
- The authorization evaluator and authenticated HTTP routes remain unimplemented.
- This persists proposals only. CEO approve/reject decisions, task-draft creation, worker dispatch, evidence review and autonomous manager loops are separate milestones.
