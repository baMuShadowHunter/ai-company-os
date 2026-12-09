# ADR 0018: Require an explicit, idempotent migration contract before local/cloud sync

- Status: Accepted
- Date: 2026-12-05
- Depends on: ADR 0016 and ADR 0017

## Context

The Founder workspace stores local projects, tasks, workforce profiles, CEO decisions and plans in `company-os.local.v1`. The authenticated cloud API currently supports project/task creation and reads, plus task transitions. The cloud workspace panel reads the complete paginated project/task inventory in pages of 50, up to a safety limit of 5,000 records per collection, and keeps those records separate from local data.

The local and cloud models are not interchangeable:

- Local project IDs and owner fields are browser-workspace identifiers/text; cloud project creation requires a server-owned UUID and an active organization principal as owner.
- Local project statuses are UI workflow values; the cloud project domain currently supports only `active` and `archived`.
- Local task statuses and assignment fields are not cloud task states/principal IDs. Cloud task creation starts in `draft`; the domain has explicit state transitions and version checks.
- Local acceptance criteria are strings; cloud criteria are structured objects with IDs and descriptions.
- Local people, decisions and plans do not have corresponding authenticated cloud write APIs in this slice.
- A project key can help identify a likely project match, but a task title/project pair is not a safe unique identity. A network retry after an uncertain create response could otherwise create duplicates.

Therefore a direct JSON upload, field-copy, or best-effort merge would risk incorrect ownership, status changes, duplicate records and loss of local-only information.

## Decision

Do not enable local-to-cloud writes or automatic synchronization until all of the following are implemented and verified:

1. **Read-only inventory first.** Fetch every cloud project/task page, validate offsets, page sizes and reported totals, reject premature empty pages and inventories above the safety limit, and retain the read timestamp. Do not assume the first page represents the whole organization. The current paginated read is not a transactionally consistent database snapshot. It now captures each project/task version in the preview; revalidate those versions at commit time before any future write.
2. **Explicit mapping preview.** Show each local record, its proposed cloud mapping, any matched cloud record, unresolved owner/manager/assignee references, unsupported status values and fields that will remain local-only.
3. **No implicit identity conversion.** Resolve local human/role labels to active organization principal IDs through a verified directory. Never treat a local profile ID or display name as a cloud principal ID.
4. **Conservative project matching.** Use the organization-scoped project key as a candidate match only. Require review when the key matches but the name/ownership differs. Never silently overwrite a cloud project.
5. **Durable idempotency.** Add a server-side import ledger/source identity (organization, source workspace identity, entity kind, local record ID, target cloud ID, source fingerprint, outcome) and enforce uniqueness transactionally. A retry must return the original outcome rather than create a second record.
   - The existing `WorkspaceState.workspaceId` is the source-workspace namespace: it is generated once, persisted with the local workspace and preserved by backup export/restore. Local project/task IDs remain the source record IDs. The durable source key is `(organization_id, source_workspace_id, source_record_kind, source_record_id)`; do not use titles or names as identity.
   - A restored copy retains the same source identity. If two copies diverge, a changed server-computed source fingerprint must produce a conflict requiring review, not a second import or silent overwrite. A deliberate workspace fork needs a separate explicit operation; it must not be inferred from a browser or backup restore.
   - Scope the request idempotency key to the organization. The server computes a canonical source fingerprint including the mapping-contract version; never trust a client-supplied hash as evidence. Same identity and same fingerprint returns the recorded result; same identity with a changed fingerprint, or the same request key with a different payload, is a conflict. A read-only reconciliation repository and authenticated endpoint now load both unique-key matches in one tenant-scoped repeatable-read transaction.
   - Create the cloud target and commit the source-identity ledger row in one tenant-scoped PostgreSQL transaction. The ledger must retain the exact preview hash and verified CEO approval reference. On an unknown COMMIT outcome, reconcile through the ledger before retrying; never replay a create blindly.
6. **Version-aware conflict handling.** Capture cloud versions and compare them again at commit time. A changed or archived target becomes a conflict requiring a new preview; never last-write-wins.
7. **Small, resumable batches.** Persist per-record outcomes and allow safe retry of only records whose outcome is known not to have committed. An unknown network outcome must be reconciled through the idempotency ledger before retry.
8. **CEO confirmation.** Display create/update counts, skipped records, conflicts, unresolved mappings, and local-only data. Require an explicit confirmation for the exact preview version before any write.
9. **Preserve the source.** Keep the local workspace and its pre-migration backup unchanged. Never delete local data as a side effect of cloud import.
10. **Evidence and audit.** Persist who approved the import, preview/snapshot identifiers, mapping decisions, request idempotency keys, server outcomes and timestamps.

## Current implementation boundary

- Supabase Auth sign-in and organization membership verification are implemented in the UI/API path, but live verification still depends on owner-side restricted database configuration.
- The React cloud panel is a separate read-only snapshot; it does not mutate browser-local records or cloud records.
- Project/task APIs are authenticated and tenant-scoped, but the current create endpoints do not expose a migration-specific idempotency contract or a durable local-to-cloud mapping ledger.
- The cloud project/task collection endpoints support bounded pagination (limit/offset); the UI now reads every page (50 records per page) up to 5,000 records per collection and rejects inconsistent totals, malformed offsets, premature empty pages and oversized inventories.
- Supabase migration `20261205000100_company_work_management_foundation.sql` now creates the production `projects`, `tasks` and `task_acceptance_criteria` tables to match the existing PostgreSQL adapters and disposable proof contracts. It adds the organization-scoped membership candidate key required by tenant-safe foreign keys, forces tenant RLS, grants data access only to `company_os_runtime`, and seeds no company work data. The migration has repository-level contract tests; it has not yet been applied to the live Supabase project or verified against its live schema.
- A read-only import preview is implemented for project-key candidates, ambiguity, unsupported states, dependent-task blocking and source/cloud counts. It exposes local project status and flags non-active local statuses for explicit conversion review because cloud creation defaults to `active`.
- The durable `workspace_import_ledger` schema is implemented and verified in isolated PostgreSQL alongside the work-management and approval schemas. It enforces organization-scoped source identity and idempotency uniqueness, immutable outcomes, target/approval/principal tenant foreign keys, RLS and runtime read/insert-only grants.
- The generic approval API and authenticated CEO inbox now support immutable snapshots, human decisions and append-only event history. Import-specific approval binding is still a pure domain helper; it is not yet wired to an import commit service.
- The read-only import-ledger reconciliation repository and API are implemented. No transactional target writer, same-transaction commit-time version revalidation, conflict resolver, offline queue, or local/cloud synchronization is implemented. Import writes remain disabled.

## Consequences

- The first cloud-connected milestone remains read-only. Full paginated inventory has been implemented, but live database access, transactionally consistent snapshots and per-record version revalidation are not yet verified.
- The next implementation slices should be: (a) define a versioned inventory/read model and commit-time revalidation, (b) define and persist source identity/idempotency, (c) expand the dry-run preview into explicit field/owner mapping and conflict states, and only then (d) add CEO-confirmed writes.
- Workforce profiles, CEO decisions and plans remain local-only until dedicated cloud schemas, authorization and APIs exist. They must not be silently discarded or flattened into project/task descriptions.
- This decision intentionally delays sync rather than risk corrupting or duplicating company records.
