# Workspace import reconciliation API v0.1

The authenticated API now exposes a read-only recovery operation:

- `POST /api/v1/workspace-imports/reconcile` accepts source workspace/record identity, an organization-scoped idempotency key, mapping-contract version and source payload.
- Organization ID is derived exclusively from the verified identity context; a body-supplied organization ID is rejected.
- The server computes the canonical source fingerprint. Client-supplied hashes are not accepted.
- A tenant-scoped repeatable-read repository lookup loads both source-identity and idempotency-key matches. The domain replay decision returns `new`, `replay` or `conflict`.
- The operation requires the Founder approval-read permission and performs no writes.

This endpoint is useful for reconciling an unknown COMMIT result once an import writer exists. It does not authorize, approve or execute an import, and it must never be used as permission to blindly retry a create.
