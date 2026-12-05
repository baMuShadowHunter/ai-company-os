# Server-side workspace import approval submission v0.1

- Date: 2026-12-05
- Branch: `feat/import-principal-approval-binding`
- Application service: `src/application/imports/workspace-import-approval-service.ts`
- Tests: `test/workspace-import-approval-service.test.mjs`, `test/http-workspace-import-approval-api.test.mjs`, `test/company-os-runtime-config.test.mjs`

## Implemented

- Calls the server-side preview preparation service; it does not accept a browser-authored preview or cloud inventory.
- Uses the authenticated organization's active principal directory resolution returned by the preview service.
- Refuses to submit an approval if any required project owner or supplied accountable owner is unresolved.
- Binds the complete project, task and people source records, reviewed principal mappings, resolved owner principal IDs, preserved local-only references, preview/version evidence and explicit create/reuse/skip decisions into the immutable snapshot.
- Uses a server-owned mapping-contract version and a server-side approval policy provider for policy version and expiry.
- Creates and requests the approval in one PostgreSQL transaction only after preview validation, mapping validation, decision binding and policy validation succeed.
- Persists the draft row, immutable snapshot, requested aggregate state and transition event atomically; any failure rolls the whole operation back.
- Uses the approval service authorization port for `approval.request`; the database repository rechecks the initial version and validates the canonical snapshot before writing.
- Performs no project/task writes and does not consume approvals.

## Important boundaries

- The policy provider is an injected trusted application dependency; the browser cannot choose policy version or expiry.
- The authenticated HTTP endpoint is `POST /api/v1/workspace-imports/approval-requests`; it derives organization context only from the verified bearer credential and membership guard. The request schema accepts source workspace records, explicit principal mappings and reviewed decisions, but no preview, cloud inventory, tenant ID, directory or policy fields.
- The server composition root wires the preview, tenant principal directory and approval service only when both `WORKSPACE_IMPORT_APPROVAL_POLICY_VERSION` and `WORKSPACE_IMPORT_APPROVAL_TTL_SECONDS` are configured alongside authenticated Supabase/PostgreSQL. TTL is bounded to 60 seconds–30 days. Without explicit policy configuration the endpoint is not registered.
- HTTP integration and policy-configuration tests cover authentication, tenant isolation, malformed choices, authorization denial, policy outages and successful request forwarding.
- The older general-purpose draft endpoint remains available for workflows that intentionally need a draft. Import approval submission uses the new atomic `createRequest` operation and cannot leave a draft behind when request persistence fails.
- Added `verifyApprovedWorkspaceImport` as the execution preflight: it requires approved state, exact organization/workspace scope, an unexpired human decision, canonical snapshot JSON and independently recomputed preview/payload hashes. It rebuilds the approval binding from the stored source evidence before returning a verified snapshot.
- This preflight is not a substitute for commit-time checks: current principal membership and selected target versions must still be locked and revalidated in the final write transaction.
- No cloud import execution is enabled. Commit-time version/membership checks, atomic target-plus-ledger writes, replay recovery and browser acceptance remain pending.
