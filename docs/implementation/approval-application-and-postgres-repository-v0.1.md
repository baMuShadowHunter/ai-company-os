# Approval application service and PostgreSQL repository v0.1

- Date: 2026-12-05
- Status: Application authorization, PostgreSQL repository, authenticated HTTP lifecycle, CEO inbox and audit-history UI implemented; live deployment and import execution remain gated
- Application: `src/application/approvals/approval-service.ts`
- Repository: `src/infrastructure/postgres/postgres-approval-repository.ts`
- Tests: `test/approval-service.test.mjs`, `test/postgres-approval-repository.test.mjs`
- Schema: `supabase/migrations/20261205000200_company_approval_foundation.sql`

## Implemented

- Creates approval drafts only after the organization-scoped `approval.request` permission check.
- Checks the appropriate permission before each request, decision, revoke, consume or expiry transition.
- Restricts decisions to authenticated human principals at the application boundary; the domain also prevents requesters from deciding their own requests.
- Restricts consume/expiry commands to service/runtime-worker principals; the corresponding permissions are catalogued but not assigned to any principal or role. The migration grants human approval permissions only to Founder & CEO, and the domain blocks self-approval.
- Requires the caller to provide the expected aggregate version.
- Locks the tenant-scoped approval row with `SELECT ... FOR UPDATE` before applying the pure approval state machine.
- Requires a canonical JSON payload snapshot for request submission and verifies it exactly matches action type, target and SHA-256 payload digest.
- Writes the immutable snapshot, approval state/version and append-only transition event inside the same tenant-scoped PostgreSQL transaction.
- Relies on database triggers to enforce immutable action payloads, monotonic versions, valid transitions and deferred event/snapshot evidence.
- Returns domain transition errors without writing state.

## Verification and limitations

The repository has focused unit tests for SQL ordering, snapshot requirements and denied transitions. CI also runs the isolated PostgreSQL schema proof and the full type-check/API/browser/tenant test suite.

The authenticated API now exposes draft creation, paginated inbox reads, version-checked lifecycle transitions and append-only event history. The React Cloud Account panel includes a CEO inbox with immutable payload inspection and explicit human approve/reject actions; requester self-approval remains blocked. The database migration remains un-applied to the live Supabase project. Independent-review/quorum policy and a full audit console are not implemented. Import commit remains disabled. Human approval is authorized by current organization RBAC; no AI manager or specialist receives approval permissions.
