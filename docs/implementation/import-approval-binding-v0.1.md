# Import approval binding — implementation record v0.1

- Date: 2026-12-05
- Status: Pure import approval binding now includes reviewed principal mappings and server-resolved owner references; application submission and write execution are not implemented
- Branch: `dev`
- Source: `src/domain/import-approval-binding.ts`
- Tests: `test/import-approval-binding.test.mjs`
- Related: source-import-identity-v0.1.md, approval-domain-core-v0.1.md, ADR 0018

## Implemented

- Defines one narrow approval action: `company.workspace_import.commit`.
- Binds the approval target to one organization and one persisted source workspace.
- Hashes the complete read-only preview, including captured cloud version evidence.
- Requires the complete source project/task payloads to match every preview identity exactly once.
- Recomputes each source fingerprint from the complete source payload using the mapping-contract version; a browser-supplied digest is never trusted.
- Includes the full source project/task/person records in the immutable CEO-approved snapshot so a future writer does not need to trust a changed browser payload after approval.
- Requires the complete source people list, the explicit human-reviewed local-person-to-principal mappings, and an issue-free principal mapping resolution before binding.
- Includes both the canonically sorted reviewed mapping decisions and resolved project/task owner principal IDs plus preserved local-only references in the immutable snapshot; changing a mapping changes the approval payload hash.
- Rejects unresolved/unsafe mapping results and mappings to local people absent from the captured source people list.
- The server preview service now returns source people alongside projects/tasks as evidence for the approval-binding step.
- Enforces the database snapshot size limit before approval persistence.
- Validates source fingerprints and explicit create/reuse/skip decisions.
- A reuse decision must name an existing cloud record and the exact version captured in the preview.
- Canonically sorts reviewed decisions so harmless input ordering does not change the approval payload.
- Restricts project create/reuse actions to the exact preview classifications; ambiguous, duplicate and unsupported projects cannot be promoted by changing the decision payload.
- Restricts task create/reuse to records whose parent project is safely mappable; blocked tasks can only be skipped.
- Restricts reviewed project status overrides to `active` or `archived`, only for explicit create reviews. Task status overrides are rejected because imported tasks begin as drafts.
- Produces an immutable canonical snapshot and a payload hash suitable for the existing approval domain's exact action/target/hash binding.

## Safety boundary

This helper does not authenticate the CEO, prove the approver is independent, reserve cloud versions, authorize an import or perform writes. The generic approval subsystem now persists immutable snapshots and human decisions, and the import ledger schema stores approval references and hashes. A future import service must connect these pieces: revalidate the approved snapshot hash and source payloads, verify the exact approved snapshot and actor/permission/state/expiry, revalidate every cloud version, and create the target plus ledger row in the same tenant-scoped transaction. The live write API remains disabled. The binding helper expects the preview, source people and cloud-version inventory to have been constructed server-side from validated source records and the authenticated tenant; a browser-supplied preview or principal-resolution result is not authoritative. The application layer must call the resolver itself using the authenticated organization directory, then pass that exact result to this binding helper.

## Verification

The CI run for this implementation must include the full type-check, API/domain, browser and PostgreSQL proof suite. Results will be recorded after completion.
