# Task and project PostgreSQL schema proof v0.1

- Date: 2026-12-04
- Status: Disposable PostgreSQL proof only; not a production migration
- Domain contract: [Task domain core](task-domain-core-v0.1.md)
- Parent proof: [Project PostgreSQL schema proof](project-postgresql-schema-proof-v0.1.md)
- Executable fixture: `db/proof/004-task-project-proof.sql`

## Contract exercised

The fixture adds only the first persisted task slice:

- tenant-scoped task identity and owning `project_id`;
- task title, description, creator, accountable owner and optional assignee;
- explicit lifecycle state, optimistic version and work-cycle counter;
- resource scope as a separate pair of fields, not a substitute for project ownership;
- acceptance criteria as ordered child rows rather than an opaque JSON array;
- organization-scoped foreign keys to projects and principal memberships;
- composite task/criterion relationship keys;
- forced row-level security on tasks and acceptance criteria;
- execution-run, blocker, evidence, review, failure and cancellation state columns;
- a compare-and-swap update assertion proving stale task versions cannot overwrite a newer version.

## Assertions

The disposable proof checks:

1. A task can reference its own organization's project.
2. A task cannot reference a project in another organization.
3. Acceptance criteria cannot reference a task in another organization.
4. Each organization sees only its own task and criterion rows.
5. No task data is visible without tenant context.
6. Task and criterion tables have forced row-level security.
7. The first update using version 0 succeeds, while a second update using the stale version 0 affects no rows; the stored version advances exactly once.

The project and membership foreign keys prove row existence, not active status. The future application service must check project status and current principal membership before writes. The SQL proof does not implement authorization policy, audit/outbox, domain transition validation, or concurrent multi-session stress testing. It proves the compare-and-swap SQL condition at the database contract level; the repository must still use this condition and translate a zero-row update into a version conflict.

## Explicit non-goals

This is not a production migration and does not settle the proposed PostgreSQL ADRs. It does not add a repository, application service, HTTP route, assignment history, dependency graph, evidence, review records, or runtime lease tables. The proof deliberately avoids using JSONB as a shortcut for acceptance criteria.

Run with the existing disposable PostgreSQL proof command:

```bash
POSTGRES_CONTAINER_ID=<postgres-container-id> bash scripts/test-postgres-proof.sh
```

A successful CI run is required before treating these database constraints as verified.
