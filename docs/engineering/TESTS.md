# AI Company OS — Test Assets and Evidence Index

**Status:** Inventory-only baseline, 2026-12-06. No test command was executed while preparing this index.
**Purpose:** Locate existing test assets and execution groups. Test code is executable truth; this file is only an index. The architecture contracts remain the source for intended behavior and acceptance semantics.

## 1. Verified test entry points

| Group | Command | Exact scope | External requirements / caveats |
|---|---|---|---|
| Default Node tests | npm test | Node test runner over test/*.test.mjs (54 root test files) | Does not include PostgreSQL integration or Playwright browser tests |
| Standard check | npm run check | Typecheck both projects, Vite production build, then npm test | Does not include PostgreSQL integration or Playwright browser tests |
| PostgreSQL integration | npm run test:postgres | Sequential Node test run over test/postgres/*.integration.test.mjs (7 files) | Requires DATABASE_URL; use a disposable, correctly migrated test database. Tests exercise tenant context and RLS, including attempted cross-tenant writes |
| Browser E2E | npm run test:e2e | Playwright tests under test/browser | Playwright config starts Vite preview on 127.0.0.1:4173; build the intended commit first so preview serves the current dist. Local runs may reuse an existing server; CI does not |
| Browser server | Playwright webServer | npm run preview -- --host 127.0.0.1 --port 4173 --strictPort | Preview serves built assets; it is not the API development server |

**Important:** A green npm run check is not evidence that PostgreSQL integration or browser E2E tests passed. Record each group separately. No pass status is implied by this inventory.

## 2. Runtime and framework compatibility

Observed in package.json and the Playwright config:
- Node engine: >=26.14.0 <27.
- React and React DOM: 19.2.0.
- Vite: 7.3.8.
- Fastify: 5.12.8.
- pg: 8.23.1.
- Supabase JS: 2.105.0.
- TypeScript: 5.9.3.
- Playwright: @playwright/test ^1.57.0.
- Accessibility E2E: @axe-core/playwright ^4.10.2.
- Default unit/service tests use Node's built-in node:test and node:assert/strict.
- package-lock.json is present.

No Prisma, Next.js, Nuxt, Vue, Jest, Vitest, pytest, Rails, Spring Boot or Quarkus dependency is declared in the inspected package manifest. Do not apply framework-specific ECC skills unless the actual target project and version change.

## 3. Test asset map

The groupings below are derived from current test file paths/names. They are navigation aids, not a claim that every test body or acceptance criterion has been audited.

### Domain models and state
- test/approval.test.mjs
- test/company-work-plan.test.mjs
- test/domain-migration-preview.test.mjs
- test/execution-attempt.test.mjs
- test/migration-preview.test.mjs
- test/project.test.mjs
- test/task-execution-run.test.mjs
- test/task.test.mjs
- test/worker-instance.test.mjs
- test/workforce-profile.test.mjs
- test/workforce-requisition.test.mjs

### Application services and planning
- test/approval-service.test.mjs
- test/department-service.test.mjs
- test/manager-planning-service.test.mjs
- test/project-service.test.mjs
- test/task-service.test.mjs
- test/workforce-hiring-service.test.mjs
- test/workforce-profile-service.test.mjs
- test/workspace-import-preview-service.test.mjs
- test/workspace-import-reconciliation-service.test.mjs

### Authorization, identity and governance
- test/control-plane-authorization.test.mjs
- test/import-approval-binding.test.mjs
- test/import-principal-mapping.test.mjs
- test/manager-approval-request-permission.test.mjs
- test/organization-context.test.mjs
- test/organization-context-guard.test.mjs
- test/organization-context-service.test.mjs
- test/organization-rbac-schema.test.mjs
- test/source-import-identity.test.mjs
- test/worker-authorization.test.mjs

### HTTP and API boundaries
- test/http-api.test.mjs
- test/http-approval-api.test.mjs
- test/http-project-task-api.test.mjs
- test/workspace-import-reconciliation-api.test.mjs

### PostgreSQL, Supabase, migrations and storage
- test/postgres-approval-repository.test.mjs
- test/postgres-import-principal-directory-reader.test.mjs
- test/postgres-organization-authorization.test.mjs
- test/postgres-organization-membership-reader.test.mjs
- test/postgres-workforce-hiring-authorization.test.mjs
- test/postgres-workspace-import-ledger-repository.test.mjs
- test/supabase-auth-identity-verifier.test.mjs
- test/supabase-identity-migration.test.mjs
- test/supabase-object-storage.test.mjs
- test/tenant-transaction.test.mjs
- test/work-management-production-migration.test.mjs
- test/workforce-hiring-schema.test.mjs
- test/workspace-import-ledger-migration.test.mjs
- test/workspace-storage.test.mjs

### Frontend, runtime configuration and workspace tooling
- test/company-os-runtime-config.test.mjs
- test/dev-workspace-launcher.test.mjs
- test/frontend-operations.test.mjs
- test/frontend-workspace.test.mjs
- test/gemini-workforce-role-design-model.test.mjs
- test/workspace-script.test.mjs

### Real PostgreSQL integration
- test/postgres/company-work-plan-repository.integration.test.mjs
- test/postgres/department-repository.integration.test.mjs
- test/postgres/identity-membership.integration.test.mjs
- test/postgres/project-repository.integration.test.mjs
- test/postgres/task-repository.integration.test.mjs
- test/postgres/tenant-transaction.integration.test.mjs
- test/postgres/workforce-profile-repository.integration.test.mjs

### Browser / accessibility E2E
- test/browser/workspace.spec.mjs

## 4. Existing behavioral contract references

- docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md
- docs/architecture/reliable-event-delivery-and-idempotency-contract-v1.md
- docs/architecture/postgresql-tenant-isolation-rls-contract-v1.md
- docs/architecture/authorization-matrix-v1.md
- docs/architecture/skill-intelligence-system.md

The state-transition contract contains required future concurrency/fencing/outbox scenarios and explicitly distinguishes a test plan from a completed runtime. Link future stable TEST-IDs to these canonical contracts rather than copying their requirements into this index.

## 5. Known verification gaps from entry-point inspection

1. npm run check excludes test/postgres and test/browser.
2. PostgreSQL tests require a configured DATABASE_URL and should only run against a disposable, migrated test database.
3. Playwright preview serves dist. A standalone npm run test:e2e should be preceded by a build of the exact commit under test.
4. Playwright traces and screenshots are retained on failure; review them for credentials/PII before sharing.
5. The current tree contains no TESTS.md prior to this index; this file is the first navigation index, not a complete requirement-to-test map.
6. Stable TEST-IDs, test-node references, per-criterion coverage and CI run evidence have not yet been mapped.
7. No test results or CI statuses are asserted here.

## 6. Maintenance rules

- Test code remains the executable fact; this index only points to it.
- Link each future TEST-ID to a canonical requirement, ADR, bug or risk record.
- Record test file/node, exact command, commit SHA, exit result and CI run.
- Keep unit, PostgreSQL integration and browser E2E results distinct.
- Mark unverified where the test node, environment, database version or target commit is unknown.
- Do not delete or downgrade tests based only on suspected duplication; confirm behavior and coverage first.
- Rescan this index when package scripts, test directories, CI workflows or critical architecture contracts change.
