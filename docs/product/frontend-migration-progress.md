# Frontend migration progress

## First React slice

- React + TypeScript + Vite frontend introduced at `/app/`.
- The existing vanilla-JavaScript Founder workspace remains at `/legacy` during Vite development and at `/` in the built Fastify application.
- Both UIs share `company-os.local.v1` and the `company-os-backup-v1` backup format. Vite development uses the legacy server's previous browser port so both paths remain on the same origin and access the same localStorage.
- React slice supports Overview, Today, Projects, Tasks, AI Workforce, CEO Decisions and Plans & Reviews.
- Project creation/editing/search/filtering, task capture/editing/status changes/search/filtering, workforce profile/role-charter editing/search, CEO decision recording/outcomes, manager planning briefs with CEO-approved task-draft creation, and a provenance-labelled daily brief export are functional in browser-local storage.
- Tasks require a project, deliverable, acceptance criteria and evidence requirement; incomplete task drafts cannot start, and review/completion remain blocked until evidence and independent review exist.
- Damaged storage is surfaced as a recovery state; regular edits are blocked until recovery.
- The local Founder workspace remains browser-local. The optional Cloud Account panel supports Supabase password sign-in/session restoration, server-verified organization membership, and authenticated read-only project/task inventory retrieval in 50-item pages, up to 5,000 records per collection.
- Inventory loading validates offsets, page sizes, reported totals, premature empty pages and the safety limit. A changing total fails closed.
- Once inventory loads, the panel shows a read-only local-to-cloud migration preview: project-key candidates, duplicate/ambiguous matches, unsupported local statuses, dependent-task blocks, task identity-review requirements, source/cloud counts, original local project status and cloud-status conversion risk. Non-active local project statuses require an explicit status decision because cloud creation defaults to active. It does not upload, merge, modify or delete data.
- The paginated read is not a transactionally consistent snapshot; the preview now captures each project/task version, but commit-time revalidation and all migration writes remain unimplemented.
- A production Supabase migration now provisions the project, task and ordered acceptance-criteria schema with composite tenant foreign keys, FORCE RLS and runtime-only grants. Contract tests protect alignment with the existing PostgreSQL repositories. Live application of the migration and live database verification remain pending.
- Live Supabase database connectivity still depends on owner-side server configuration. Gemini runtime requests and AI employee execution are not connected.

## Remaining migration work

1. Achieve feature parity for editing, workforce charter management, decision workflows and planning.
2. Add component and browser-level interaction tests, keyboard/focus checks and accessibility review.
3. Add typed API client contracts and connect authenticated project/task reads and writes after session lifecycle is verified.
4. Implement safe cloud/local reconciliation, offline behavior, retry and conflict resolution.
5. Remove the legacy UI only after backup compatibility and all critical workflows are verified.
