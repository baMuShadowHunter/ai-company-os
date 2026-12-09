# First executable stack compatibility research — 2026-12-03

- Date: 2026-12-03
- Status: Research and provisional recommendation; no production stack approved
- Scope: minimum technology choices needed to begin a testable domain-core and PostgreSQL proof without prematurely selecting an API framework, ORM, workflow engine or deployment platform
- Product scope: first coding-task vertical slice described in `docs/product/mvp-vertical-slice-v0.1.md`

## 1. Executive finding

The repository currently contains architecture/research documents and a README; it has no application source tree, package manifest, lockfile, migrations, CI workflow or executable tests. Therefore there is no existing runtime or dependency set to preserve. This was verified by inspecting the `dev` root tree and README.

The next safe implementation increment is deliberately smaller than the complete platform:
1. a pure TypeScript domain core for the first task lifecycle;
2. deterministic unit tests and strict type checking;
3. a disposable PostgreSQL integration proof for tenant-safe constraints, principal subtype integrity and RLS;
4. no HTTP framework, ORM, agent graph engine, workflow engine or production deployment decision in this increment.

This is not a decision to build the entire platform as a monolith forever. It follows ADR 0006's modular-control-plane proposal and avoids coupling domain rules to infrastructure before those rules are executable.

## 2. Current repository baseline

Verified on `dev`:
- README and `docs/**` are present.
- No root `package.json`, lockfile, `src/**`, migrations directory or CI workflow was present in the inspected root tree.
- Existing architecture documents explicitly mark ADRs and contracts as proposals and say no application runtime/framework is selected.
- Existing product vertical slice is CEO task + repository grant → attempt/workspace → coding agent adapter → checks/review → draft PR → human approval before merge.

Do not treat absence from the root listing as proof that a remote branch or private external repository has no related code; it only describes the inspected `dev` tree.

## 3. Runtime and language

### Node.js

**Candidate: Node.js 26 LTS, pinned to an exact patch in CI and local version file.**

Evidence:
- Node.js 26 entered Active LTS on 2026-10-28 and is listed with end-of-life 2029-04-30 in the Node.js release schedule.
- Node.js says production applications should use Active LTS or Maintenance LTS releases; the 27 line is Alpha and not a production choice.
- The current Node.js download page lists 26.14.0 LTS on the research date.

Recommendation: use Node 26 LTS for the first executable prototype, pin the exact patch in CI, and update it through reviewed maintenance changes. Do not use Node 27 Alpha.

### TypeScript

**Candidate: TypeScript 7.0.2 stable.**

Evidence:
- npm currently marks 7.0.2 as the `latest` tag and lists Apache-2.0.
- Node 26's TypeScript documentation says built-in type stripping is stable, but it does not type-check and ignores `tsconfig.json`.
- TypeScript's own documentation explains that type stripping supports erasable syntax only; constructs with runtime semantics such as enums, namespaces and parameter properties are not supported in strip-only execution.
- The Node documentation recommends `erasableSyntaxOnly` and `verbatimModuleSyntax` when using the built-in stripping path.

Recommendation:
- Use TypeScript for domain types and implementation.
- Keep domain source within erasable TypeScript syntax if executing `.ts` directly with Node.
- Run the TypeScript compiler separately as a required CI type-check; never treat successful type stripping as type safety.
- Pin TypeScript exactly after a clean CI compatibility run. If TypeScript 7.0.2 exposes a compatibility issue with the Node 26 type-strip path, compile to JavaScript with the TypeScript compiler instead of weakening type checks.

Do not use experimental TypeScript syntax or compiler options without a compatibility test.

## 4. Unit testing and CI

**Candidate: Node.js built-in `node:test` for the pure domain core.**

Why:
- It avoids introducing a test framework dependency before one is needed.
- Node's test runner is part of the selected Node runtime.
- The first domain functions are deterministic and do not need browser, HTTP or database test fixtures.

Required checks:
- `tsc --noEmit` strict type-check.
- Node test runner executes tests against the actual TypeScript modules using only syntax supported by Node's stable type stripping, or executes compiler output if direct execution proves unreliable.
- CI runs on a clean checkout with exact runtime and dependency versions.
- No test is called passing until a workflow run for the exact commit is observed.

For property-based testing, evaluate `fast-check` only when the reference-model and randomized transition tests are implemented. Do not add it speculatively to the initial dependency set.

For database tests, use a real disposable PostgreSQL server. Testcontainers for Node documents a PostgreSQL module using `pg`; alternatively, GitHub Actions service containers can provide the database. Choose one after measuring CI environment reliability. Mocked repositories cannot prove row locking, RLS, transaction isolation or advisory-lock behavior.

## 5. PostgreSQL version strategy

PostgreSQL 19 became generally available on 2026-11-19. The official version policy lists 19.0 as supported through 2031-11-19 and PostgreSQL 18.7 as supported through 2030-11-14.

**Candidate baseline: PostgreSQL 18.7 for the first database integration proof; add PostgreSQL 19.0 as a compatibility lane before considering 19 as the default.**

Reasoning:
- PostgreSQL 19 is current and supported, but it was released only two weeks before this research date.
- The first proof depends on advanced and security-sensitive behavior: RLS, transaction-local context, deferred constraints/triggers, partial unique indexes, composite FKs, row locks and advisory locks.
- We have not yet verified the complete driver, migration tool, container image, CI and extension compatibility matrix against PostgreSQL 19.
- PostgreSQL 18.7 is a supported, maintained major with a current patch image available.

This is a conservative test baseline, not a claim that PostgreSQL 19 is unsafe or incompatible. Run the same integration suite against both 18.7 and 19.0. Promote 19 only after all tests pass and any extensions/provider services are verified.

Do not pin floating Docker tags such as `postgres:latest`. Pin a patch tag and, for production-grade reproducibility, record the resolved image digest.

## 6. PostgreSQL driver and transaction boundary

### node-postgres (`pg`)

**Candidate: `pg` 8.23.1, MIT.**

Evidence:
- npm lists 8.23.1 as the current latest release on the research date.
- The package describes connection pooling, parameterized queries and PostgreSQL protocol access.
- Its transaction guide explicitly requires all statements in a transaction to use the same checked-out client; using `pool.query` for individual statements does not keep them in one transaction.
- The repository license is MIT.

Recommendation:
- Use `pg` directly for the database proof rather than placing an ORM between the application and PostgreSQL.
- Implement one reviewed transaction helper that checks out a client, begins, runs all transaction work on that same client, commits or rolls back, and releases/discards the client safely.
- Establish tenant context as the first statement inside each tenant-scoped transaction.
- Do not let workers or untrusted agents connect to this database.

Open verification:
- Test exact `pg` 8.23.1 behavior with PostgreSQL 18.7 and 19.0.
- Test rollback errors, connection loss, cancellation, pool reuse and transaction-local RLS context.
- Confirm the selected driver version's transitive dependency and security advisories at lockfile creation.

## 7. Query layer and ORM comparison

The first schema is intentionally PostgreSQL-specific. It requires composite tenant FKs, RLS policies, deferred subtype-integrity enforcement, partial unique indexes, check constraints, triggers and carefully controlled transaction boundaries.

| Candidate | Evidence and strengths | Risks / limits for this product | Current disposition |
|---|---|---|---|
| Raw SQL + `pg` | Direct PostgreSQL semantics; easy to inspect exact SQL, constraints, RLS and locking; `pg` is MIT | More manual query typing and mapping; requires disciplined SQL review | **Recommended for the first database proof** |
| Kysely | Type-safe TypeScript SQL query builder; MIT; latest npm line observed 0.29.9; PostgreSQL support and migration abstractions | Adds an abstraction to validate; does not remove the need for raw SQL for advanced DDL/RLS; its migration locking/transaction behavior must be tested with the chosen pooler | Keep as the first query-builder candidate for a later comparison |
| Drizzle | Apache-2.0; stable npm latest observed 0.45.4; supports PostgreSQL transactions, custom SQL migrations and RLS schema definitions | The RLS documentation uses the newer `pgTable.withRLS` API and explicitly notes older API deprecation; Drizzle 1.0.0-rc.6 is a pre-release with recent breaking changes. Do not conflate stable 0.45.x with the RC API | Do not use the 1.0 RC for the baseline; stable 0.45.x may be benchmarked later |
| Prisma | Apache-2.0; mature ecosystem and typed model/query layer | Prisma 8 is currently a release candidate; schema abstraction may not be the simplest source of truth for PostgreSQL-specific policies, triggers and constraint design | Do not adopt Prisma 8 RC as the first database baseline |

No ORM is needed to prove the initial domain rules or PostgreSQL invariants. Re-evaluate query ergonomics only after real repository queries exist. If Kysely or Drizzle is adopted later, canonical migrations remain reviewable SQL and database security tests must execute against the real PostgreSQL schema.

## 8. Migration tooling

**Candidate: node-pg-migrate 9.0.0, MIT.**

Evidence:
- npm lists 9.0.0 as latest stable and MIT.
- Its documented prerequisites include Node.js 22.12+ and PostgreSQL 14+.
- It supports transactional migrations by default, explicit non-transactional migrations, SQL operations, roles, policies, triggers and advisory-lock coordination.
- It uses an advisory lock to prevent concurrent migration runs.

Why it is a candidate:
- It is PostgreSQL-specific, fits the Node ecosystem, and can express the database objects in this schema.
- The first migration set should be hand-reviewed SQL rather than generated from an ORM model.

Required proof before adoption:
1. Verify migration execution against PostgreSQL 18.7 and 19.0.
2. Verify advisory lock lifecycle after process crash and connection loss.
3. Verify the selected pooler mode. Migration sessions must not rely on session-level advisory locks through transaction pooling.
4. Verify migration rollback and non-transactional operation handling.
5. Verify deferred constraint triggers and RLS policy statements are preserved exactly.
6. Pin exact package and transitive dependencies in a committed lockfile.

Alternative: dbmate is a framework-agnostic MIT SQL migration tool, but it introduces a standalone Go binary. It remains a candidate if language-neutral migrations become a requirement across multiple services.

No migration tool is selected for production until the proof passes.

## 9. Deliberately not selected yet

Do not select these in this increment:
- HTTP/API framework (Express, Fastify, NestJS or other);
- frontend framework and component system;
- ORM/query builder;
- Temporal, LangGraph or another workflow engine;
- coding agent runtime/adapter;
- container runtime or remote sandbox provider;
- cloud/hosting/deployment provider;
- queue/broker service;
- vector database or graph database;
- authentication provider;
- monorepo tooling or microservice topology.

These choices depend on interfaces and requirements not yet validated by the pure domain and database proof. The product architecture currently calls for a modular control plane and separate execution trust boundary, not a premature framework or service count.

## 10. Provisional minimal baseline

| Concern | Provisional baseline | Status |
|---|---|---|
| Runtime | Node.js 26 Active LTS, exact patch pinned | Recommended |
| Language | TypeScript 7.0.2, strict checking | Recommended; CI compatibility required |
| Unit tests | Node built-in `node:test` | Recommended |
| Database integration test | PostgreSQL 18.7; PostgreSQL 19.0 compatibility lane | Recommended test matrix |
| PostgreSQL driver | `pg` 8.23.1 | Candidate; integration proof required |
| Migrations | node-pg-migrate 9.0.0 with hand-reviewed SQL | Candidate; lock/pooler proof required |
| Query abstraction | None initially; benchmark Kysely later | Deliberate deferral |
| API framework | None selected | Deferred |
| Agent/workflow engine | None selected | Deferred |
| Runtime sandbox | None selected | Deferred |

The table is a provisional implementation baseline, not an approved production architecture. Pin exact package and image versions only after a clean CI build and dependency audit.

## 11. First implementation sequence

### A. Domain core (no database dependency)
- Create closed discriminated unions for task state and command types.
- Implement pure transition functions and explicit error/reason codes.
- Encode guards for acceptance criteria, assignment, blocking dependencies, evidence and authorized cancellation.
- Keep policy facts as verified input values; never accept a caller-supplied `isAuthorized: true` shortcut.
- Add table-driven tests for every allowed and denied transition.
- Add property-based tests only after the reference model exists.

### B. PostgreSQL proof (separate commit after domain core)
- Start with identity registry/subtype and organization membership tables.
- Prove exactly-one-subtype invariant using a transactionally safe database mechanism.
- Prove composite tenant FKs and active membership uniqueness.
- Create non-owner runtime roles; verify RLS with FORCE RLS and pooled connection reuse.
- Test transaction-local tenant context, revocation and rollback.
- Add task/execution claim tables only after the principal and tenant tests pass.

### C. CI and evidence
- Run type-check and domain tests on every push to `dev` and pull request.
- Run PostgreSQL integration tests against the pinned supported baseline.
- Record commit SHA, runtime versions, database version, test suite and results.
- Never mark an implementation complete based only on local assertions or a green type-check.

### D. Re-evaluate after measured proof
- Decide whether Kysely improves query safety without obscuring PostgreSQL semantics.
- Decide whether node-pg-migrate meets lock/recovery requirements.
- Decide whether a workflow engine is needed beyond the database-backed state machine.
- Only then create production-oriented migrations and API modules.

## 12. Open questions retained explicitly

1. What is the intended first deployment: local/self-hosted founder environment, single-company hosted service, or multi-organization SaaS?
2. Which PostgreSQL major is available in the intended development and production environments?
3. Will CI and developer machines have Docker available, or should database tests use a managed test service?
4. Does the first deployment require an API server immediately, or can the first milestone be a tested domain/database core?
5. Which runtime hosts the first execution sandbox, and what network-egress policy is feasible?
6. What authentication and MFA requirements apply to the founder/CEO account?
7. What package manager and lockfile format should govern the repo?

These are not blockers to a pure domain-core implementation. They are blockers to final infrastructure selection. Do not invent answers.

## 13. Source register

- Node.js release policy and current release lines: https://nodejs.org/en/about/previous-releases
- Node.js 26 TypeScript support: https://nodejs.org/api/typescript.html
- TypeScript 5.8 erasable syntax explanation: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html
- TypeScript npm package/version/license: https://www.npmjs.com/package/typescript
- PostgreSQL release notes and 19 GA: https://www.postgresql.org/docs/release/
- PostgreSQL version support policy: https://www.postgresql.org/support/versioning/
- node-postgres transactions: https://node-postgres.com/features/transactions
- node-postgres MIT license: https://github.com/brianc/node-postgres/blob/master/LICENSE
- Kysely introduction: https://www.kysely.dev/docs/intro
- Kysely npm versions: https://www.npmjs.com/package/kysely
- Kysely MIT license: https://github.com/kysely-org/kysely/blob/master/LICENSE
- Drizzle migrations: https://orm.drizzle.team/docs/migrations
- Drizzle custom SQL migrations: https://orm.drizzle.team/docs/kit-custom-migrations
- Drizzle RLS API: https://orm.drizzle.team/docs/rls
- Drizzle current release status: https://github.com/drizzle-team/drizzle-orm/releases
- Prisma ORM current docs: https://www.prisma.io/docs/orm
- Prisma ORM 8 release status: https://www.prisma.io/docs/orm
- node-pg-migrate npm package and license: https://www.npmjs.com/package/node-pg-migrate
- node-pg-migrate migration locking/transactions: https://salsita.github.io/node-pg-migrate/migrations/
- Testcontainers PostgreSQL module: https://node.testcontainers.org/modules/postgresql/
- dbmate repository: https://github.com/amacneil/dbmate

## 14. Conclusion

The product does not need a large framework stack to begin proving its most important invariants. A small TypeScript domain core and a real PostgreSQL proof will reduce architectural uncertainty before the team commits to an API framework, ORM, workflow engine or runtime.

The immediate recommendation is to implement the pure task domain core first, with deterministic tests and strict type checking. Database code follows as a separate, measured increment. No production stack or deployment choice is approved by this research note.
