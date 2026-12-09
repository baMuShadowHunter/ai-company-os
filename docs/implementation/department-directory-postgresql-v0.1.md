# Department directory PostgreSQL implementation v0.1

## Implemented

- First-class department records with stable URL-safe IDs, name, purpose, optional parent department, optional department-manager workforce profile, lifecycle status and optimistic version.
- Initial operating directory seeded with Executive, Engineering, Research, Product, Design, Marketing, Content & Media, Finance and Operations.
- CEO is recorded as the manager of the Executive department; other department-manager assignments remain empty until real manager profiles are created and assigned.
- Tenant-scoped PostgreSQL create, read, list and versioned update operations.
- Department hierarchy checks reject missing/inactive parents and cycles.
- Manager assignment checks require an active executive/manager workforce profile assigned to that same department.
- Department archive is blocked while active workforce profiles or active child departments remain.
- Append-only department history records actor, event, version and department snapshot.
- Department records and history use FORCE RLS; runtime history access is SELECT/INSERT only.
- Workforce profile department references now have a composite foreign key to the department directory.

## Boundaries

This is a PostgreSQL repository and application/domain slice, not an authenticated HTTP API or production migration framework. The existing injected authorization port is still not a production policy evaluator. The seeded department directory establishes the eight requested operating functions, but does not invent department managers or reporting lines. Those assignments are added only when corresponding workforce profiles exist and satisfy the directory rules.
