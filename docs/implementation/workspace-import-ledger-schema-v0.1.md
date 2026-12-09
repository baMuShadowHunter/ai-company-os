# Durable workspace import ledger schema v0.1

The production migration adds an append-only organization-scoped import ledger.

- Source identity is unique by organization, stable source workspace ID, record kind and source record ID.
- Request idempotency keys are unique within the organization, not globally.
- Each row records the server-computed source fingerprint, mapping-contract version, exact preview hash, immutable CEO approval reference and payload hash, explicit create/reuse/skip outcome, target identity/version, mapping decision and committing principal.
- Composite tenant foreign keys bind approval, project/task targets and the committing principal to the same organization.
- Check constraints prevent project sources from pointing to task targets, require exact target-version evidence for reuse, and prohibit target IDs for skipped records.
- RLS is enabled and forced. The runtime role may read and insert but cannot update or delete. A database trigger also rejects mutation of ledger rows.

The isolated PostgreSQL proof applies the actual work-management, approval and import-ledger migrations together. It verifies source-key uniqueness, organization-scoped idempotency, cross-tenant target rejection, target-kind checks, RLS and append-only behavior.

Important boundary: this is the durable schema foundation, not an enabled sync feature. No import endpoint writes project/task records yet. The application repository must still verify the exact approved snapshot and human decision, compute fingerprints server-side, revalidate target versions and commit target creation plus ledger insertion in one tenant transaction. Unknown COMMIT outcomes must be reconciled from the ledger before retry.
