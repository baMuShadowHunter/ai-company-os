# ADR 0014: Introduce the React Founder workspace alongside the legacy UI

- Status: Accepted for the first migration slice
- Date: 2026-12-04
- Depends on: ADR 0013

## Decision

Introduce a React + TypeScript + Vite Founder workspace at `/app/` while retaining the existing vanilla-JavaScript workspace at `/` during migration. The new UI is a functional local-first slice for Overview, Today, Projects, Tasks, Workforce, CEO Decisions and Plans & Reviews.

Both experiences use the existing `company-os.local.v1` browser storage key and the `company-os-backup-v1` import/export envelope. The React app preserves unknown record fields when reading and writing the existing record collections. Damaged storage enters a recovery state; ordinary writes are paused until a valid backup is imported or the user explicitly resets the local workspace.

The React pilot is explicitly local-only. It does not call the authenticated API, Supabase, Gemini or an agent runtime. The sidebar and workforce view state this boundary directly.

## Serving and development

- Vite builds the React application to `dist/` with `/app/` as its base path.
- Fastify serves the build under `/app/` when the production build exists.
- The existing workspace remains available at `/legacy` in Vite development and at `/` in the built Fastify application.
- `npm run dev` starts Vite on loopback port 4317; `npm run dev:api` starts the Fastify API on loopback port 4318. The legacy workspace is proxied at `/legacy` and its storage module is proxied on the same origin.
- Vite proxies API requests to the local Fastify process for later API integration.

## Migration safety

- Do not remove the legacy root UI until feature parity and backup compatibility have been demonstrated.
- Do not silently migrate local data to Supabase.
- Do not expose database, Supabase service-role or Gemini secrets to the browser.
- The local storage key and backup format are treated as compatibility contracts.
- Frontend type-checking and production bundling run separately in CI.

## First-slice scope

Included: responsive workspace shell, navigation, local portfolio metrics, date-aware task queue and daily brief export, searchable/filterable project and task lists, project create/edit, task create/edit and guarded status changes, searchable role profile/charter create/edit with reporting-cycle checks, CEO decision recording/outcomes, manager planning briefs and CEO-approved task-draft creation, import/export and damaged-storage recovery.

Not included: deletion flows, cloud sync, authenticated API integration, AI employee execution, evidence submission, independent review, notifications or full parity with the legacy UI. CEO approval of a local planning brief only creates unassigned task drafts; it does not authorize or execute external work.
