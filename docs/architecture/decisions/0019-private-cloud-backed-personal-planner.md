> **Superseded on 2026-12-09:** The Founder clarified this is a personal, single-owner system, not a multi-customer SaaS. Do not implement or merge this organization/principal-scoped design as-is. See [ADR 0020](0020-founder-only-personal-company-os.md) and [Founder-only product scope](../../product/FOUNDER-ONLY-PRODUCT-SCOPE.md). Keep the implementation PR #22 as an unmerged reference while it is redesigned.

# ADR 0019: Private cloud-backed Personal Planner

- Status: Proposed
- Date: 2026-12-08
- Supersedes the Personal Planner sync boundary described as a future follow-up in ADR 0016
- Implementation review: draft PR #22

## Context

The local Personal Planner stores tasks, events, reminders and notes in browser `localStorage`. A founder using a laptop and a phone needs the same records on both devices after signing into the same Company OS account. Sign-in alone must not upload or merge local data.

The existing identity architecture already verifies Supabase Auth credentials, resolves a canonical principal and validates active organization membership before tenant API access. Application repositories use a restricted PostgreSQL backend login and a non-login tenant runtime role. The Planner should reuse those boundaries rather than expose direct browser access to private tables.

## Decision proposed

- Store one versioned Planner document per `(organization_id, principal_id)` in PostgreSQL. The JSONB document preserves the existing local Planner item shape and string IDs, including legacy records without timestamps.
- Limit each document to 2,000 entries. Validate IDs, title/detail lengths, entry kinds, priorities, Gregorian dates, time ranges, status and optional timestamps before persistence.
- Keep the document private to the authenticated principal. Force RLS and require both transaction-local `app.organization_id` and `app.principal_id`; only `company_os_runtime` receives table privileges. Never trust a principal ID or organization ID from the Planner request body.
- Resolve the caller from the verified bearer token and current membership. Require Founder Planner read/write RBAC permissions at the application service boundary.
- Use a monotonically increasing document version and PostgreSQL compare-and-swap writes. A stale device receives HTTP 409 and reloads the latest version rather than silently overwriting it.
- Keep local browser data separate. The user must inspect and explicitly confirm an import. Import adds only IDs not already in cloud and never deletes the local browser copy.
- Place the cloud-backed Planner in the signed-in React workspace at `/app/`. The legacy Planner at `/` remains browser-local and explains the boundary.

## Consequences and trade-offs

- A whole Planner mutation is atomic, and the existing browser collection can be imported without inventing new item IDs or timestamps.
- Concurrent edits from different devices are safe but conflict at the document level: even edits to different items require reload/retry if another device saved first.
- The 2,000-entry cap and single-document JSONB model fit the current personal Planner slice; recurring schedules, notification delivery, offline queues, realtime updates and future high-volume querying require separate decisions.
- Dates and times retain the Planner's entered wall-clock strings. The feature does not convert schedules between time zones.
- Company project/task/decision records are not included in this Planner document and remain under their existing local/cloud migration plan.

## Security and operations

- Browser code receives only the Supabase publishable key and uses a verified access token for the Company OS API. The restricted `company_os_backend` credential remains server-side.
- The live AICompany database must first receive the migration after review. No production migration or Planner data upload is performed by the implementation PR.
- The current server binds only to loopback. Mobile access over the public internet additionally requires a secure HTTPS deployment/reverse-proxy design and deployment secrets for the restricted database connection.
- The existing live `public.permission_catalog` RLS-disabled advisory is a separate unresolved security issue; this migration does not change that table's policy.

## Verification evidence

- Draft PR #22 implements the application service, PostgreSQL adapter, authenticated API, migration, React Planner view and explicit local import flow.
- Full configured CI passed for implementation head `4e7dedb44c82b814efc501654fedaab097838533` in [run #48054852616 (#523)](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48054852616), including browser/accessibility checks and the isolated PostgreSQL RLS migration proof.
- Live database inspection still shows no `personal_planner_documents` table and only the first eight identity/RBAC migrations.

