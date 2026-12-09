# Import principal mapping contract v0.1

- Date: 2026-12-05
- Status: Pure domain validation and unit tests only; not wired to import approval or write execution.
- Source: `src/domain/import-principal-mapping.ts`
- Tests: `test/import-principal-mapping.test.mjs`

## Why this boundary exists

The browser workspace uses local person IDs and free-form labels. Cloud projects require an active organization principal UUID as owner. Cloud tasks support an optional accountable-owner principal, while imported tasks must begin in `draft`. A local profile ID, display name, or free-form assignee string is never itself a cloud principal ID.

## Contract implemented

- A human-reviewed mapping explicitly connects one stable local person ID to one active principal UUID from the authenticated organization directory.
- Unknown local people, duplicate mappings, malformed principal IDs, inactive/absent principals, and attempts to collapse multiple local profiles onto one cloud principal fail closed.
- A source reference resolves only by exact local person ID or an exact, unique local person name. Ambiguous names require the source record to be corrected to use a stable local person ID.
- Every project being considered for cloud creation requires an explicit resolvable owner. Missing or unresolved owner references make the result unsafe to commit.
- A supplied task accountable-manager profile reference must resolve. It is optional when absent because the cloud draft-task model allows a null accountable owner.
- Project manager references and task assignee strings are reported as preserved local-only references. The current cloud schema has no separate project manager field, and imported tasks begin in draft; the mapping does not silently turn an assignee into an active assignment.
- The resolver is pure: it does not authenticate, query a directory, authorize, persist, or write to cloud. The caller must supply the authenticated tenant's authoritative directory snapshot.

## Not yet implemented

The resolver is not yet bound into `createImportApprovalBinding`, persisted in the immutable approval snapshot, or revalidated inside a transactional writer. Therefore this is a validated domain slice, not permission to enable imports. The eventual service must fetch the directory server-side, bind the mapping output and preserved local-only references into the exact CEO-approved snapshot, and revalidate principal membership within the same tenant-scoped transaction that writes target records and ledger outcomes.

## QA

Unit coverage includes valid explicit mappings, unique-name resolution, ambiguous-name rejection, missing owners, missing/inactive principals, malformed IDs, duplicate mappings, non-collapsing identity, optional accountable owners, and preservation of unsupported manager/assignee references.
