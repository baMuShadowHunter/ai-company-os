# Import approval binding — implementation record v0.1

- Date: 2026-12-05
- Status: Pure approval-payload binding and unit tests; approval persistence and write execution are not implemented
- Branch: `dev`
- Source: `src/domain/import-approval-binding.ts`
- Tests: `test/import-approval-binding.test.mjs`
- Related: source-import-identity-v0.1.md, approval-domain-core-v0.1.md, ADR 0018

## Implemented

- Defines one narrow approval action: `company.workspace_import.commit`.
- Binds the approval target to one organization and one persisted source workspace.
- Hashes the complete read-only preview, including captured cloud version evidence.
- Requires one explicit decision for every source project and task in the preview.
- Validates source fingerprints and explicit create/reuse/skip decisions.
- A reuse decision must name an existing cloud record and the exact version captured in the preview.
- Canonically sorts reviewed decisions so harmless input ordering does not change the approval payload.
- Requires an explicit status decision for project states whose cloud mapping is not direct.
- Produces an immutable canonical snapshot and a payload hash suitable for the existing approval domain's exact action/target/hash binding.

## Safety boundary

This helper does not authenticate the CEO, prove the approver is independent, persist the approval snapshot, reserve cloud versions, authorize an import or perform writes. A server must compute each source fingerprint from validated source content, persist the snapshot with the approval request, verify the approval's actor/permission/state/expiry and revalidate every cloud version in the same tenant-scoped transaction that creates the target and source ledger row. The live write API remains disabled.

## Verification

The CI run for this implementation must include the full type-check, API/domain, browser and PostgreSQL proof suite. Results will be recorded after completion.
