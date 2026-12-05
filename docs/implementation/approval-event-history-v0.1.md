# Approval event history v0.1

The approval API now exposes append-only transition evidence:

- `GET /api/v1/approvals/:approvalRequestId/events` returns events in ascending version order.
- Event history is restricted to the verified organization and requires `approval.read`.
- The repository verifies that the approval exists in that tenant before returning its timeline.
- Event payloads are checked as JSON objects before projection.
- Inbox count and page reads now run at PostgreSQL repeatable-read isolation so pagination metadata and rows share one database snapshot.

The API returns audit history as recorded. It does not infer reviewer independence or treat an event as evidence that an external action executed.
