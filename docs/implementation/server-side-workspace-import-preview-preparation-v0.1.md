# Server-side workspace import preview preparation v0.1

- Date: 2026-12-05
- Status: Permission-checked read-only application service and unit tests; no approval creation or import writes.
- Source: `src/application/imports/workspace-import-preview-service.ts`
- Tests: `test/workspace-import-preview-service.test.mjs`

## Behavior

- Requires the caller's verified organization context and `approval.request` permission before any inventory or directory read.
- Validates source workspace identity, stable project/task IDs, required source fields, duplicate identities and collection shapes.
- Reads every cloud project and task page sequentially at 100 records per page, with a hard 5,000-record cap per collection.
- Rejects changing totals, malformed pagination, incomplete pages, premature empty pages and duplicate cloud identities.
- Fetches active principal UUIDs from the tenant-scoped directory reader; a directory outage fails closed.
- Builds the exact shared domain preview on the server and resolves the explicitly supplied human-reviewed local-person mappings against that authoritative directory.
- Returns unresolved mapping issues without treating the preview as committable.
- Reports people, decisions and plans as local-only collections. It does not upload or delete them.
- Does not create an approval, write a project/task, or change the browser workspace.

## Consistency boundary

The project and task pages and principal directory are read in separate transactions. The preview is therefore not a serializable snapshot of the organization. It is review evidence only. The eventual writer must re-fetch/lock selected targets, verify principal membership and compare versions inside its own single tenant-scoped transaction before any mutation.

## Security boundary

The client supplies its local source workspace and reviewed mapping choices; it does not supply authoritative cloud inventory or an authoritative preview. The caller must supply a verified organization context. This service performs authorization before reads, but it is not an approval request service and does not grant write authority.
