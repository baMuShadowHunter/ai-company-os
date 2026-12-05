# Server-side workspace import approval submission v0.1

- Date: 2026-12-05
- Branch: `feat/import-principal-approval-binding`
- Application service: `src/application/imports/workspace-import-approval-service.ts`
- Tests: `test/workspace-import-approval-service.test.mjs`

## Implemented

- Calls the server-side preview preparation service; it does not accept a browser-authored preview or cloud inventory.
- Uses the authenticated organization's active principal directory resolution returned by the preview service.
- Refuses to submit an approval if any required project owner or supplied accountable owner is unresolved.
- Binds the complete project, task and people source records, reviewed principal mappings, resolved owner principal IDs, preserved local-only references, preview/version evidence and explicit create/reuse/skip decisions into the immutable snapshot.
- Uses a server-owned mapping-contract version and a server-side approval policy provider for policy version and expiry.
- Creates an approval draft only after preview validation, mapping validation, decision binding and policy validation succeed.
- Submits the exact action, target, payload hash and immutable snapshot through the existing approval service.
- Performs no project/task writes and does not consume approvals.

## Important boundaries

- The policy provider is an injected trusted application dependency; the browser cannot choose policy version or expiry.
- The server composition root and HTTP endpoint are not yet wired to this service.
- Draft creation and request transition currently use the existing separate approval service calls. If the transition fails, the result returns the draft ID so it can be reconciled; atomic draft-plus-request creation is a separate hardening item.
- No cloud import execution is enabled. Commit-time version/membership checks, atomic target-plus-ledger writes, replay recovery and browser acceptance remain pending.
