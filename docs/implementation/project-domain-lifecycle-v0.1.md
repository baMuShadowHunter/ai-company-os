# Project domain lifecycle v0.1 — implementation record

- Date: 2026-12-03
- Status: Pure domain aggregate and tests implemented; no application use case or persistence
- Source: `src/domain/project.ts`
- Tests: `test/project.test.mjs`
- Decision proposal: [ADR-0012](../architecture/decisions/0012-project-domain-lifecycle-proposal.md)

## Implemented

- Active project creation with organization, key, name, owner and creator attribution.
- Lowercase URL-safe project key validation (1–48 characters).
- Project name trimming and 1–120 character validation.
- Explicit rename and archive commands.
- Archive reason, optimistic version checks and attributable transition events.
- Archived projects cannot be changed through this lifecycle.

## Not implemented

Membership and authorization, per-organization key uniqueness, PostgreSQL schema/migrations/repository, application use cases, project HTTP routes, audit/outbox transaction, and policy for archiving projects with active tasks. This domain aggregate is not persistence or a usable API.
