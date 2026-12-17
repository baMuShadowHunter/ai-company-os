> **Historical implementation decision; superseded for the current product direction on 2026-12-09.** The Supabase Auth + organization-membership model below was implemented for a multi-user assumption that the Founder has explicitly rejected for this personal deployment. See [ADR 0020](0020-founder-only-personal-company-os.md). Preserve useful database/secret protections, but do not extend customer identity, memberships or RBAC for the personal OS.

# ADR 0016: Separate Supabase browser sign-in from cloud data synchronization

- Status: Accepted
- Date: 2026-12-04
- Depends on: ADR 0014 and ADR 0015

## Context

The Founder workspace is local-first and already stores projects, tasks, decisions, plans and workforce profiles in browser localStorage. The backend has Supabase Auth verification, tenant identity context, and authenticated project/task APIs, but the React UI had no account sign-in or organization discovery. Connecting sign-in must not silently migrate or merge the existing local workspace.

## Decision

- Use the official `@supabase/supabase-js` browser SDK with the project's public publishable key and existing Founder email/password account.
- Keep the public Supabase URL/publishable key separate from the restricted server-only PostgreSQL `DATABASE_URL`. Supabase Auth UI can be configured without the database connection; organization and application APIs remain unavailable until the restricted database connection is configured.
- Expose only the public URL and publishable key through `GET /api/v1/client-config`; never expose service-role keys or database credentials.
- Restore and refresh the browser Auth session through the SDK. Send the current access token as a bearer token to the Company OS API.
- Verify tokens server-side with Supabase Auth. Resolve the canonical human/agent principal and current organization memberships from PostgreSQL under the restricted `company_identity_reader` role.
- Treat the selected organization ID as an untrusted selector. The existing identity-context guard independently verifies active membership before any tenant API route runs.
- Return `Cache-Control: no-store` on authenticated identity and application API responses.
- Keep the browser-local workspace separate. Sign-in does not upload, merge, overwrite or synchronize local records. Cloud CRUD and sync require a later explicit user-controlled workflow with conflict and recovery behavior.

## Evidence

- CI run #268 passed dependency audit, TypeScript checks, production build, API/domain tests, Chromium browser sign-in flow with mocked Supabase responses, and PostgreSQL security/transaction proofs.
- The browser test verifies that a local project remains unchanged through sign-in and sign-out.
- The organization listing adapter uses a read-only transaction, switches to `company_identity_reader`, sets transaction-local verified principal scope, and returns only active memberships.

## Limits

- The browser test mocks the Supabase Auth and Company OS identity endpoints; it does not authenticate against the live project.
- Live database identity lookup is not verified until the owner sets the restricted `DATABASE_URL` locally.
- The React UI does not yet read/write project/task cloud records.
- No local/cloud migration, sync, conflict resolution, offline reconciliation, Gemini runtime, AI manager execution or agent worker is included in this decision.
