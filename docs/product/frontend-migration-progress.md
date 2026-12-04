# Frontend migration progress

## First React slice

- React + TypeScript + Vite frontend introduced at `/app/`.
- The existing vanilla-JavaScript Founder workspace remains at `/legacy` during Vite development and at `/` in the built Fastify application.
- Both UIs share `company-os.local.v1` and the `company-os-backup-v1` backup format. Vite development uses the legacy server's previous browser port so both paths remain on the same origin and access the same localStorage.
- React slice supports Overview, Today, Projects, Tasks, AI Workforce, CEO Decisions and Plans & Reviews.
- Project creation/editing/search/filtering, task capture/editing/status changes/search/filtering, workforce profile/role-charter editing/search, CEO decision recording/outcomes, manager planning briefs with CEO-approved task-draft creation, and a provenance-labelled daily brief export are functional in browser-local storage.
- Tasks require a project, deliverable, acceptance criteria and evidence requirement; incomplete task drafts cannot start, and review/completion remain blocked until evidence and independent review exist.
- Damaged storage is surfaced as a recovery state; regular edits are blocked until recovery.
- The new UI is explicitly local-only; authenticated API, Supabase sync, Gemini and AI employee execution are not connected.

## Remaining migration work

1. Achieve feature parity for editing, workforce charter management, decision workflows and planning.
2. Add component and browser-level interaction tests, keyboard/focus checks and accessibility review.
3. Add typed API client contracts and connect authenticated project/task reads and writes after session lifecycle is verified.
4. Implement safe cloud/local reconciliation, offline behavior, retry and conflict resolution.
5. Remove the legacy UI only after backup compatibility and all critical workflows are verified.
