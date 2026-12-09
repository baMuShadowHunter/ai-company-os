# ADR 0017: Keep the first authenticated cloud workspace view read-only

- Status: Accepted
- Date: 2026-12-04
- Depends on: ADR 0014, ADR 0015 and ADR 0016

## Context

The backend exposes authenticated project/task collection endpoints, but the Founder workspace stores its working data locally. The first cloud UI should prove authenticated reads without silently merging local and cloud records or creating cross-system write/conflict behavior before a sync model exists.

## Decision

- After a Supabase session is restored and the API verifies current organization membership, fetch all cloud projects and tasks through authenticated GET endpoints in pages of 50, subject to a 5,000-record safety limit per collection. Validate each returned offset, page size and reported total; fail closed on incomplete or changing totals.
- Send the bearer access token and selected organization ID on every request. The server independently verifies token, membership, tenant scope and read permission.
- Render the response in a distinct **Cloud workspace · read-only** section, with manual refresh and visible loading/error/empty states.
- Use `Cache-Control: no-store` for authenticated API responses and `cache: no-store` in browser fetches.
- Do not write cloud records, upload local records, merge collections, or mutate localStorage from this view.

## Evidence

- Browser test intercepts the authenticated project/task GET endpoints, checks bearer and organization headers, and verifies cloud-only records render separately while browser-local records remain unchanged.
- CI run #271 passed type-check, production build, dependency audit, API/domain tests, browser tests and PostgreSQL proofs.

## Limits

- CI uses mocked Supabase and API responses. Live account sign-in and live database reads still require local restricted `DATABASE_URL` configuration.
- The panel automatically reads paginated inventories up to 5,000 records per collection. Offset/total validation detects incomplete or changing totals, but offset pagination is not a transactionally consistent database snapshot and does not capture per-record versions.
- A read-only local-to-cloud migration preview classifies project-key candidates and task identity risks. It exposes that cloud project creation defaults to `active`: local `active` maps directly, while `planning`, `paused` and `completed` require an explicit status decision. No cloud create/update/delete, local/cloud migration writes, synchronization, conflict resolution or offline reconciliation is implemented.
