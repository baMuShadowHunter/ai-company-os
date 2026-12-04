# ADR 0017: Keep the first authenticated cloud workspace view read-only

- Status: Accepted
- Date: 2026-12-04
- Depends on: ADR 0014, ADR 0015 and ADR 0016

## Context

The backend exposes authenticated project/task collection endpoints, but the Founder workspace stores its working data locally. The first cloud UI should prove authenticated reads without silently merging local and cloud records or creating cross-system write/conflict behavior before a sync model exists.

## Decision

- After a Supabase session is restored and the API verifies current organization membership, request up to 50 cloud projects and 50 cloud tasks using authenticated GET endpoints.
- Send the bearer access token and selected organization ID on every request. The server independently verifies token, membership, tenant scope and read permission.
- Render the response in a distinct **Cloud workspace · read-only** section, with manual refresh and visible loading/error/empty states.
- Use `Cache-Control: no-store` for authenticated API responses and `cache: no-store` in browser fetches.
- Do not write cloud records, upload local records, merge collections, or mutate localStorage from this view.

## Evidence

- Browser test intercepts the authenticated project/task GET endpoints, checks bearer and organization headers, and verifies cloud-only records render separately while browser-local records remain unchanged.
- CI run #271 passed type-check, production build, dependency audit, API/domain tests, browser tests and PostgreSQL proofs.

## Limits

- CI uses mocked Supabase and API responses. Live account sign-in and live database reads still require local restricted `DATABASE_URL` configuration.
- The snapshot is bounded to 50 records per collection and does not yet implement pagination controls.
- No cloud create/update/delete, local/cloud migration, synchronization, conflict resolution or offline reconciliation is implemented.
