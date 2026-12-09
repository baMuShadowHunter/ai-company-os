# ADR-0012: Minimal Project aggregate lifecycle proposal

- Status: Proposed implementation baseline; production schema and API remain unapproved
- Date: 2026-12-03
- Related: API foundation execution plan v0.1; logical entity relationship model v1; MVP vertical slice v0.1

## Context

The first CEO journey requires project create/list/detail and a project-scoped task. The current domain has a Task aggregate but no Project aggregate. Existing architecture identifies project organization ownership, key/name, owner principal and status, but does not define a detailed project state machine.

## Proposed minimal contract

- New projects start `active`.
- Project key is immutable, lowercase, URL-safe, 1–48 characters, with letters, digits and single hyphens between segments.
- Project name is trimmed, required and limited to 120 characters.
- Owner and creator are separate principal references.
- Active projects may be renamed or archived.
- Archiving requires a reason and emits an attributable versioned transition event.
- Archived projects are terminal in this initial contract; no restore command is included.
- Every transition uses optimistic version checking.

## Boundaries

The pure domain does not prove membership, authorize actions, enforce per-organization key uniqueness, persist state, write audit/outbox events, or prove that archiving is safe while tasks/executions remain active. Those checks belong in application use cases and PostgreSQL constraints/transactions.

## Approval gate

This is a proposed domain baseline only. Before persistence migrations, review key normalization/uniqueness, archive semantics with active tasks, owner reassignment and organization-specific project policy.
