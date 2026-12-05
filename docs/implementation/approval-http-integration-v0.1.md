# Approval HTTP integration v0.1

The authenticated HTTP layer now exposes the first approval lifecycle operations:

- `POST /api/v1/approvals` creates a draft using the verified organization context.
- `PATCH /api/v1/approvals/:approvalRequestId` submits a typed lifecycle command with an explicit expected version. Request transitions must include the canonical immutable payload snapshot; decisions are passed through the application service's human-only and RBAC checks.
- The organization ID is derived from the authenticated membership context, never from request JSON.
- Version conflicts return HTTP 409, missing records return 404, authorization failures return 403, and malformed input returns 400.
- The server constructs the service with the PostgreSQL repository and shared organization authorization adapter only when the configured database runtime exists.

This is API plumbing, not yet a complete CEO approval inbox. There is no paginated approval read/list endpoint, payload-snapshot read projection, browser inbox, independent reviewer/quorum policy, or live Supabase migration application. Approval consume/expiry remains a service/runtime-worker operation and is not exposed as a browser workflow.
