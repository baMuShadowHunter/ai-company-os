# Approval inbox read model v0.1

The approval API now includes a tenant-scoped, permission-gated inbox read endpoint:

- `GET /api/v1/approvals?state=requested&limit=50&offset=0` returns a bounded page.
- Every row includes the approval aggregate and its immutable payload snapshot, when submitted.
- The repository performs page and count reads inside one organization-scoped transaction and never crosses tenant boundaries.
- The application requires `approval.read`; the database role grants this permission to the Founder CEO role only.
- Page size is capped at 100 and state filters are allow-listed.

This is the read model for the CEO review interface. Event timeline projection and the browser inbox remain separate work; this endpoint does not execute approved actions.
