# Approval HTTP integration v0.2

The authenticated HTTP layer exposes the approval lifecycle and CEO review read model:

- `POST /api/v1/approvals` creates a draft using the verified organization context.
- `PATCH /api/v1/approvals/:approvalRequestId` submits a typed lifecycle command with an explicit expected version. Request transitions require the canonical immutable payload snapshot; decisions pass through human-only and RBAC checks.
- `GET /api/v1/approvals?state=requested&limit=50&offset=0` returns a tenant-scoped, paginated inbox with the immutable payload snapshot for each request.
- `GET /api/v1/approvals/:approvalRequestId/events` returns the append-only transition timeline in version order.
- Organization ID is derived from authenticated membership context, never request JSON.
- Version conflicts return HTTP 409, missing records return 404, authorization failures return 403, and malformed input returns 400.
- The server constructs the service with the PostgreSQL repository and shared organization authorization adapter only when the configured database runtime exists.

The React Cloud Account panel provides the first CEO inbox surface. Human decisions are version-checked and requester self-approval is rejected. This records an approval decision only; it does not execute a provider action. Independent reviewer/quorum policy, richer audit tooling, and live Supabase migration application remain outstanding. Approval consume/expiry remains a service/runtime-worker operation and is not exposed as a browser workflow.
