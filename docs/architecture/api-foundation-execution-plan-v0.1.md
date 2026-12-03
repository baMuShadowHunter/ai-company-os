# API foundation execution plan v0.1

- Date: 2026-12-03
- Status: Engineering plan; framework and authentication remain unapproved
- Branch: `dev`
- Baseline inspected: `6f8b7581a9dd16a7e5b429a98ac530962f2b93e1`
- Product target: first usable CEO control-plane journey — authenticate, create a project, create a task, and inspect its history
- Related: platform-stack-evaluation-v0.1.md, ui-api-contract-and-repository-structure-gap-audit-v0.1.md, MVP vertical slice v0.1, PostgreSQL application access contract v1, identity and authorization implementation contract v1

## 1. Executive engineering decision

Do not build the whole platform in one pass. Establish a narrow HTTP/application boundary, prove it with one route and automated tests, then add project and task use cases against PostgreSQL.

Fastify 5 is the leading HTTP adapter candidate, not yet a production-approved framework choice. The current npm listing reports Fastify 5.12.8 under the MIT license; the Fastify v5 line supports Node.js 20+, which is compatible with this repository's Node.js >=26.14.0 <27 engine range. The v5.12.8 release notes identify it as a security release, so dependency advisory review is a mandatory install gate, not an optional later task.

Keep the existing Node.js engine range, TypeScript 5.9.3, PostgreSQL driver `pg` 8.23.1, strict compiler settings, npm lockfile, and `node:test` baseline unchanged unless a specific compatibility proof requires a change.

No dependency is added by this plan. No production framework, auth provider, migration runner, or deployment provider is selected here.

## 2. Evidence-based current state

| Capability | Current state |
|---|---|
| Task lifecycle domain | Implemented pure TypeScript transition core; not an application service |
| Project domain | Missing |
| PostgreSQL driver | `pg` 8.23.1 pinned |
| Tenant transaction helper | Implemented narrow prototype; PostgreSQL integration-tested in prior CI |
| Project/task repositories | Missing |
| Application use cases | Missing |
| HTTP server/API | Missing |
| Authentication provider/session adapter | Not selected; not implemented |
| Identity/membership schema | Logical contract and proof exist; production migrations absent |
| Task/project persistence schema | Blueprint only; production migrations absent |
| Audit/history read model | Contract/schema design only; application implementation absent |
| Frontend | Not implemented |
| Deployment/operations | Not selected |

The existing `transitionTask` function is a deterministic domain transition. It explicitly does not authenticate actors, authorize actions, persist state, verify external evidence, or publish events. HTTP handlers must not call it as a substitute for those responsibilities.

## 3. Target architecture and dependency direction

```text
HTTP / Fastify adapter
  -> request parsing, static schema validation, response mapping
  -> authentication adapter (verified identity only)
  -> application use case
       -> authorization / membership ports
       -> domain aggregate and deterministic policies
       -> repository and unit-of-work ports
  -> PostgreSQL infrastructure adapters
       -> one checked-out client per transaction
       -> tenant context from trusted server-side membership
       -> aggregate + audit + outbox in one transaction
```

Rules:

1. Domain code must not import Fastify, PostgreSQL, authentication SDKs, environment variables, or provider clients.
2. HTTP handlers must remain thin. No SQL, business-state mutation, tenant selection by trust, or policy implementation in route files.
3. Application use cases derive actor and organization from verified server-side request context. A request-supplied `organizationId` is only a selector and must be checked against active membership.
4. All tenant-owned SQL runs through one transaction client with transaction-local RLS context. Never mix `pool.query` into an active transaction.
5. State update, audit record, and outbox event commit atomically. External network calls never run inside the database transaction.
6. Workers and model output never receive control-plane database credentials.
7. API responses expose stable error codes and correlation IDs, not raw SQL, stack traces, secrets, or protected resource existence.
8. Module boundaries remain explicit inside one modular control-plane process. Do not create microservices for each bounded context.

## 4. Proposed repository layout for the first API increment

Add only folders that contain real code:

```text
src/
  application/
    identity/
    projects/
    tasks/
  domain/
    project.ts                 # new; project invariants and commands
    task.ts                    # existing; preserve domain purity
  infrastructure/
    postgres/
      tenant-transaction.ts    # existing; extend only behind tests
      projects/
      tasks/
      audit/
  interfaces/
    http/
      app.ts
      plugins/
      routes/
      schemas/
      errors/
  shared/
    application-context.ts
    result.ts
test/
  application/
  http/
  postgres/
```

This is a target for the first increments, not a requirement to create empty directories now. Do not introduce npm workspaces until a real frontend/API package split is justified.

## 5. First API surface

Use a versioned `/v1` prefix from the first externally consumed route.

| Method | Route | Purpose | Gate |
|---|---|---|---|
| GET | `/health/live` | Process liveness only | API bootstrap |
| GET | `/health/ready` | Dependency readiness, no secret details | API bootstrap |
| GET | `/v1/projects` | List projects visible to the authenticated member | Project persistence |
| POST | `/v1/projects` | Create project | Project command use case |
| GET | `/v1/projects/:projectId` | Read project detail | Project persistence |
| POST | `/v1/projects/:projectId/tasks` | Create a draft task in a project | Task application use case |
| GET | `/v1/tasks/:taskId` | Read task detail | Task persistence |
| GET | `/v1/tasks/:taskId/history` | Read append-only task/audit timeline | Audit persistence |

Task state changes beyond draft creation must be explicit commands, not generic PATCH of arbitrary state fields. The initial task creation endpoint must not silently assign an AI agent, schedule execution, or grant tool authority.

## 6. Implementation sequence and exit gates

### API-0 — framework spike

- Verify the current Fastify v5 release, Node engine compatibility, package license, transitive licenses, advisories, and TypeScript compatibility immediately before installation.
- Install exact versions only; update package-lock in the same change.
- Build an app factory that accepts dependencies rather than creating global pools or reading secrets at import time.
- Add liveness/readiness endpoints and one schema-validated test route.
- Use Fastify's in-process injection testing; do not open a public port in unit tests.
- Keep JSON Schemas static and trusted source code. Never compile schemas supplied by users or models.
- Do not perform database queries in asynchronous schema validation; perform authorization and lookups in application/pre-handler layers after structural validation.
- Exit: typecheck, unit tests, HTTP injection tests, dependency/license/advisory review, and a single justified CI run pass.

### API-1 — identity and authentication boundary

- Define an `Authenticator` port that returns a verified immutable issuer/subject identity and session metadata.
- Define server-side membership resolution and an `ApplicationActorContext` containing principal ID, organization ID, membership/version, and correlation ID.
- Reject missing, expired, revoked, or ambiguous identity and membership.
- Do not trust email as the immutable subject key; do not trust client-supplied principal, role, or organization values.
- Do not ship a fake or hard-coded CEO login in a deployable build.
- Compare Better Auth and external OIDC against the actual deployment model, account recovery, MFA/passkeys, session revocation, audit, data ownership, and operational responsibility before selecting one.
- Exit: provider decision recorded in an ADR; auth adapter integration tests and cross-organization denial tests pass.

### API-2 — Project domain and persistence

- Add a Project aggregate with explicit lifecycle, name/key validation, organization ownership, creator attribution, timestamps, and optimistic version.
- Implement create/list/get application use cases and repository ports.
- Add reviewed SQL migrations only for tables needed by these use cases.
- Enforce organization-safe uniqueness/FKs, tenant RLS, least-privilege SQL roles, and active-membership checks.
- Write audit and outbox records in the same transaction as project creation.
- Exit: real PostgreSQL integration tests cover happy path, duplicate key, invalid input, inactive membership, cross-tenant access, rollback, concurrent version conflict, and audit/outbox atomicity.

### API-3 — Task create and history

- Add a task creation use case that creates a draft task under a verified project and organization.
- Preserve existing task lifecycle semantics; do not rewrite the existing transition core just to fit an HTTP route.
- Persist acceptance criteria and task version safely.
- Implement history as append-only events/audit records; do not infer history from the current task row.
- Exit: tests cover project ownership, tenant isolation, task creation, empty/invalid acceptance criteria, stable error mapping, history ordering, duplicate command/idempotency behavior, and transaction rollback.

### API-4 — CEO UI integration

- Only after API contracts and authentication are stable, add the frontend package and npm workspaces if needed.
- Build sign-in, project list/create, task create/detail, and task history screens against the versioned API.
- Keep UI permissions advisory only; API authorization remains authoritative.
- Exit: browser-level tests cover session expiry, unauthorized access, tenant/resource boundaries, validation errors, loading/empty/error states, and successful create/read journeys.

## 7. API contract and error conventions

- Use JSON Schema as the transport contract; TypeBox remains optional until the spike proves its value over plain JSON Schema.
- Define request and response schemas for every route. Reject unknown write fields where practical.
- Generate or publish OpenAPI from the same source schemas; avoid a second hand-maintained contract.
- Use a stable error envelope with `code`, safe `message`, `correlationId`, and optional field errors.
- Distinguish validation failure, unauthenticated, forbidden, not found, conflict, rate limit, and internal error.
- Do not leak whether a cross-tenant resource exists.
- Add pagination limits and deterministic ordering before list endpoints are exposed.

## 8. Security and operational gates

- Secrets only through environment/secret manager at process startup; never log them.
- Apply request body size limits, timeouts, rate limits, secure headers, and trusted-proxy configuration based on deployment topology.
- CORS allowlist must be explicit; do not use wildcard credentials.
- CSRF protection is required if browser authentication uses cookies; cookie flags and same-site policy must match the deployment.
- Enforce session revocation and membership re-check policy for privileged operations.
- Readiness checks must not reveal connection strings or internal infrastructure details.
- Add structured logs with request/correlation IDs and redaction; do not log raw authorization headers, cookies, tokens, or sensitive payloads.
- Keep health routes unauthenticated but minimal; do not expose environment dumps, build secrets, or dependency diagnostics to public callers.
- Do not connect real GitHub repositories or enable worker execution in this milestone.

## 9. CI and cost policy

- Run local checks first whenever a local environment is available.
- Docs-only changes must continue to avoid Actions.
- A meaningful API implementation change should trigger one CI run that includes typecheck, unit tests, HTTP tests, and PostgreSQL integration tests.
- Do not manually rerun a failed workflow until the cause is understood and a code/config fix is committed.
- Keep the workflow narrowly path-filtered; avoid duplicate workflow files and redundant matrices.
- Record the exact commit and workflow run before describing a change as verified.

## 10. Open decisions that block production use

1. Authentication provider and deployment trust model.
2. Whether the first deployed instance is founder-operated single-organization or a hosted multi-organization service. The current product documents only specify one organization for the initial deployment and do not authorize a SaaS claim.
3. Migration runner and recovery/locking proof.
4. Production secret management, hosting, TLS termination, proxy and session-cookie topology.
5. Canonical principal subtype model: the current proof and WorkerInstance alternative are competing prototypes; resolve before production identity migrations.
6. Final audit event retention, export and tamper-evidence requirements.

## 11. Definition of done for the first API journey

A verified human signs in through the selected authentication adapter, the server resolves active organization membership, and the CEO can create a project, create a draft task in that project, then read the task and its append-only history. Every write has tenant-safe persistence, authorization, optimistic concurrency, audit and outbox semantics. Automated tests prove negative authorization and isolation cases. No AI execution, GitHub write, merge, deploy, or autonomous action is enabled by this milestone.

## 12. References

- [Fastify v5 validation and serialization](https://fastify.dev/docs/v5.0.x/Reference/Validation-and-Serialization/)
- [Fastify TypeScript and TypeBox integration](https://fastify.dev/docs/v5.0.x/Reference/TypeScript/)
- [Fastify v5 migration guide and Node.js floor](https://fastify.dev/docs/latest/Guides/Migration-Guide-V5/)
- [Fastify release history](https://github.com/fastify/fastify/releases)
- [Fastify npm package, version and license](https://www.npmjs.com/package/fastify)
- [Platform stack evaluation v0.1](platform-stack-evaluation-v0.1.md)
- [PostgreSQL application access contract v1](../architecture/postgresql-application-access-contract-v1.md)
- [Identity and authorization implementation contract v1](../architecture/identity-and-authorization-implementation-contract-v1.md)
- [MVP vertical slice v0.1](../product/mvp-vertical-slice-v0.1.md)
