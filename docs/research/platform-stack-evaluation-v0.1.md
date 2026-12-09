# Platform stack evaluation v0.1

- Date: 2026-12-03
- Branch: `dev`
- Status: Evidence-based shortlist and provisional recommendations; no production stack approval
- Scope: API, web application, authentication, contracts, package/workspace strategy and engineering quality foundation
- Builds on: `docs/research/first-executable-stack-compatibility-2026-12-03.md`, `docs/architecture/ui-api-contract-and-repository-structure-gap-audit-v0.1.md`, ADR 0006 and ADR 0009

## 1. Executive recommendation

Preserve the current Node.js/TypeScript/PostgreSQL prototype and make the next stack decisions as small, reversible proofs. Do not install a full framework stack in one change.

Leading candidates for a first CEO workspace implementation:

| Layer | Leading candidate | Confidence / status |
|---|---|---|
| Runtime | Node.js 26 LTS; retain current engine floor and pin exact developer/CI runtime separately | Existing baseline; verify exact patch across environments |
| Language | TypeScript; retain current 5.9.3 until a controlled compiler compatibility run | Existing baseline; upgrade not yet justified |
| Database | PostgreSQL 18 baseline + PostgreSQL 19 compatibility lane; current `pg` 8.23.1 and SQL-first approach | Narrow proof exists; full persistence not implemented |
| API | Fastify 5.x with explicit modular application boundaries | Leading candidate; requires a thin vertical-slice proof |
| Web | React + React Router Framework Mode in SPA mode, calling the separately owned API | Leading candidate; requires routing/auth/accessibility proof |
| Authentication | Better Auth shortlist versus an external OIDC provider (e.g. Keycloak or managed IdP) | Not selected; deployment and account-security requirements unresolved |
| API schemas | JSON Schema as the transport contract; TypeBox is a candidate for TypeScript inference | Not selected; prove generated OpenAPI and runtime validation |
| Database migrations | Hand-reviewed SQL; node-pg-migrate 9.0.0 candidate | Not selected; prove advisory-lock and recovery behavior |
| UI primitives | Accessible component primitives + owned design system; choose after UX prototype | Not selected |
| Monorepo | npm workspaces only when web and API packages are introduced | Defer until needed; avoid Nx/Turborepo initially |
| Browser E2E | Playwright candidate | Defer until first real browser journey exists |
| Workflow/runtime | Keep separate from HTTP framework; follow existing orchestration and execution research | No new selection in this evaluation |
| Deployment/observability | Defer until local and target deployment constraints are defined | Not selected |

This is a candidate stack, not a claim that the application has been implemented or that the CEO has approved these decisions.

## 2. Current repository baseline (re-verified)

The earlier stack-compatibility note describes the repository before the executable prototype was added. The current `dev` branch has moved beyond that snapshot.

Current `package.json`:
- `engines.node`: `>=26.14.0 <27` (a supported range, not an exact runtime pin).
- `typescript`: `5.9.3`.
- `pg`: `8.23.1`.
- `@types/node`: `26.6.11`; `@types/pg`: `8.23.1`.
- npm lockfile is present.
- Unit tests use Node's built-in `node:test`; strict TypeScript checking is a separate script.
- PostgreSQL proofs are run through dedicated scripts and integration tests.

Current source boundaries include `src/domain`, `src/infrastructure/postgres`, `db/proof`, `test` and `docs`.

Not present in the inspected current package baseline:
- React, a frontend build system or UI component library;
- an HTTP server framework or API routing layer;
- an authentication/session provider;
- production domain repositories and application services;
- an application migration directory/selected migration runner;
- a production worker runtime, scheduler or deployment stack.

Do not interpret an earlier research note's historical statement that there was no package/source tree as the current state. The package and domain/proof code now exist.

## 3. API framework evaluation

The API is a control-plane boundary, not the place where domain rules should live. Keep domain and application use cases independent of Fastify/Nest decorators, request objects and response objects.

### Candidate comparison

| Criterion | Fastify 5.x | NestJS 12.x | Hono |
|---|---|---|---|
| Primary shape | HTTP framework with encapsulated plugin architecture | Application framework with modules, DI, guards, pipes and adapters | Lightweight Web-standards router |
| TypeScript | First-class types | TypeScript-first | TypeScript-first |
| Request validation | JSON Schema/Ajv built in | Pipes and validation integrations | Integrations; assemble app-level conventions |
| Large modular app | Explicit modules/plugins and conventions required | Strong built-in module/DI structure | Explicit architecture required |
| Runtime | Node.js | Node.js | Node.js and multiple runtimes |
| Fit for separate Node control-plane API | Strong | Strong | Possible, but edge portability is not a current requirement |
| Main trade-off | More architecture conventions must be owned by us | More framework conventions and abstraction | Smaller core, but more pieces/conventions must be assembled |

### Evidence

- Nest's official comparison says Nest provides modules, dependency injection, guards and pipes, while Fastify/Hono provide routing and require the application to compose more of the structure. Nest can run on Fastify or Node's HTTP adapter. Its published hello-world performance comparison is not representative of database-heavy application behavior. [Nest comparison](https://docs.nestjs.com/faq/nest-vs-fastify-express-hono)
- Nest 12's compatibility documentation lists Node.js 20.19+ (or 22.12+ on the 22 line) and RxJS 7.1+. The current Node 26 line is within the documented Node floor. [Nest version compatibility](https://docs.nestjs.com/faq/versions)
- Fastify recommends JSON Schema for request validation and response serialization, using Ajv v8. Its documentation warns that schemas are application code: do not accept user-supplied schemas, and do not perform database lookups inside initial schema validation. [Fastify validation](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)
- Fastify 5.12.8 is listed as the current npm latest stable release in the research snapshot; Fastify is MIT licensed. [Fastify npm](https://www.npmjs.com/package/fastify)

### Provisional recommendation: Fastify first

Use Fastify as the leading candidate for the first API proof because:
1. The product already defines its own bounded contexts and application contracts; we do not need an HTTP framework to own domain architecture.
2. Its schema-first request/response boundary fits a versioned, language-neutral API contract.
3. Its plugin encapsulation provides a usable boundary for API modules without requiring every domain module to become a service.
4. It has a smaller conceptual surface than introducing a full application framework before the first API use case exists.

This is not a rejection of NestJS. If the first vertical slice demonstrates that the team needs framework-level dependency injection, module graph enforcement, guards and a standardized application structure, compare NestJS on the same use case. NestJS on its Fastify adapter remains a viable alternative.

### Required API proof before selection

Build only a disposable, non-production slice:
- health/readiness endpoint;
- one authenticated request context stub (no real auth integration yet);
- one task read or command route backed by an application use case;
- JSON Schema request and response validation;
- sanitized error mapping;
- OpenAPI generation;
- request ID/correlation propagation;
- route-level and object-level authorization hooks demonstrated separately;
- integration test against the current Node version.

Do not put SQL in route handlers. Do not allow an API guard to replace application-level resource authorization. Do not accept `organization_id`, role, approval status or worker identity as authority from the browser.

## 4. Frontend framework evaluation

The CEO workspace is an authenticated business application. The current UX scope has no public SEO pages and the backend is intended to remain a separate control plane with its own authorization and audit boundary.

### Candidate comparison

| Candidate | Strength | Trade-off for this product |
|---|---|---|
| Next.js App Router | Integrated React framework, route conventions, Server/Client Components, server rendering and caching | Its server-side features can create a second backend/BFF surface; all business operations must still go through the canonical control-plane policy boundary |
| React Router Framework Mode | Framework conventions for routes, loaders/actions and SPA or server rendering modes | Requires discipline to keep server-side route code from becoming a competing domain/API layer |
| Vite + React + router assembled separately | Clear browser SPA and independent API | More architecture decisions and integration conventions are owned by us |

### Evidence

- React's official guide recommends starting a new React app with a framework. It also documents building from scratch when existing frameworks do not meet the application's constraints. [React: Creating a React App](https://react.dev/learn/creating-a-react-app)
- React Router Framework Mode and TanStack Start are recognized framework approaches; Vite alone is a build tool, not the whole application architecture. [Vite vs Next.js overview](https://vercel.com/i/vite-vs-nextjs)
- Next.js provides routing, rendering and server-side conventions, but does not itself provide a complete authentication provider. [Next.js vs React overview](https://vercel.com/i/next-js-vs-react)

### Provisional recommendation: React Router Framework Mode in SPA mode

Why this is the leading candidate:
1. It gives the web workspace a formal routing and application structure without requiring a separate Next.js server to own business operations.
2. It supports a browser-rendered internal workspace while keeping the control-plane API as the sole business authority.
3. It leaves the door open to server rendering later if public pages or a verified need emerge.

Architecture rule:
- Browser UI → authenticated control-plane API → application use case → domain/repository.
- UI loaders/actions may orchestrate calls to the API, but must not bypass API authorization or connect directly to PostgreSQL.
- The web app must never hold GitHub App credentials, database credentials or worker secrets.

### Required web proof before selection

- Authenticated app shell and sign-in route;
- responsive sidebar/header;
- overview and task-detail routes using mocked API responses initially;
- loading, empty, stale, error, forbidden and conflict states;
- keyboard navigation and accessible focus behavior;
- route-level code splitting;
- browser tests for session expiry and forbidden actions;
- API remains the only source of business state.

Do not select a UI component library before checking the wireframes and accessibility needs. Prefer owned, accessible primitives over a large unreviewed component dependency.

## 5. Authentication and identity provider evaluation

Authentication proves who signed in. It does not decide whether a human, AI agent or worker can read a project, assign a task, approve an action or access a repository. The canonical Company OS identity/membership/grant/policy model remains authoritative.

### Candidate paths

| Candidate | Strength | Risks / questions |
|---|---|---|
| Better Auth | TypeScript-native library; PostgreSQL support; plugins for 2FA, passkeys, organization and SSO | We must integrate its user/session identity with our canonical principal registry; plugin schema/migrations must coexist safely with SQL-first schema ownership |
| External OIDC provider (Keycloak or managed identity provider) | Standard identity boundary; provider owns login, MFA and account lifecycle; application maps issuer+subject to HumanUser | Adds provider operations or recurring service cost; OIDC claims are not Company OS permissions |
| Custom passwords/session implementation | Maximum control | Not recommended: security-sensitive authentication, recovery, MFA and session lifecycle are easy to implement incorrectly |

### Better Auth evidence

Official documentation lists plugins for two-factor authentication, passkeys, organization membership, SSO and other capabilities. Its database docs support PostgreSQL and explain plugin-owned schema/migrations. [Better Auth plugins](https://better-auth.com/docs/plugins) · [Database](https://better-auth.com/docs/concepts/database) · [PostgreSQL adapter](https://better-auth.com/docs/adapters/postgresql)

### Provisional recommendation

Keep both Better Auth and OIDC-provider integration in the shortlist. Do not choose until the deployment model and sign-in requirements are explicit.

If Better Auth is selected:
- treat it as the authentication/session subsystem only;
- map its immutable issuer/subject or user identity to the canonical HumanUser/Principal record;
- do not copy its organization roles into the Company OS permission engine as if they were equivalent;
- use its generated schema only as a reviewed input to canonical SQL migrations;
- require MFA for privileged CEO/administrator access;
- prove session cookie, CSRF, trusted-origin, account recovery, session revocation and rate-limit behavior.

If an OIDC provider is selected:
- use Authorization Code + PKCE for browser login;
- validate issuer, audience, signature, nonce/state and token expiry;
- map immutable `(issuer, subject)` to the internal identity;
- re-check active organization membership and Company OS grants on every protected request;
- do not trust role names or organization IDs from browser-controlled claims without an explicit verified mapping.

Never build custom password storage, reset tokens or MFA cryptography as a shortcut.

## 6. API contract and validation strategy

Recommended direction:
- Versioned REST API for the initial control plane.
- JSON Schema as the transport-level contract.
- OpenAPI document generated from the same route schemas.
- Stable error envelope with safe codes: validation, unauthenticated, forbidden, not-found, conflict, rate-limited and internal.
- Idempotency keys for commands that may be retried or create external actions.
- Request/correlation IDs propagated to audit, outbox, worker events and logs.

TypeBox is a candidate for expressing JSON Schema with TypeScript inference; compare it with plain JSON Schema and Zod before adding it. The transport contract must not become the domain model. Convert validated DTOs into explicit application commands.

Security:
- schemas are trusted application code, never uploaded or generated at runtime from user prompts;
- validation is structural and synchronous; database authorization/state checks happen in application services;
- response schemas prevent accidental serialization of secrets/internal fields;
- error responses must not leak whether a protected cross-tenant resource exists.

Do not introduce GraphQL for the first slice. The current screen needs are well served by explicit resource queries and commands. Revisit only if measured client composition needs justify it.

## 7. Database and migration direction

Preserve the existing prototype:
- PostgreSQL 18.7 proof baseline, with a PostgreSQL 19 compatibility lane before promotion;
- node-postgres `pg` 8.23.1;
- direct parameterized SQL;
- canonical hand-reviewed SQL schema/migrations;
- one checked-out PoolClient per transaction;
- transaction-local tenant context;
- no ORM in the first persistence increment.

The current PostgreSQL application-access contract explicitly says the tenant transaction helper is implemented, while aggregate repositories and production migrations are not.

### Migration runner

node-pg-migrate 9.0.0 is currently published as the npm `latest` stable tag and is MIT licensed. It is a reasonable candidate, not a selected dependency. [npm package/version](https://www.npmjs.com/package/node-pg-migrate)

Before adoption, test:
- migration lock acquisition and release after process crash;
- concurrent migration attempts;
- advisory-lock behavior with the intended connection/pooler mode;
- transactional and non-transactional migration recovery;
- deferred constraint triggers, RLS, policies and grants;
- repeatable clean-database bootstrap.

Do not assume an advisory lock held on one database session survives a transaction-pooling proxy. Keep migration execution on a direct/session-preserving connection unless a tested alternative proves safe.

### ORM/query builder

Do not add Prisma/Drizzle/Kysely now. The schema relies on PostgreSQL-specific RLS, deferred triggers, composite FKs, partial indexes and explicit transaction semantics. Reconsider Kysely only after representative repositories exist and a benchmark/proof shows it improves query correctness or maintainability without hiding SQL behavior.

## 8. Repository/workspace strategy

Keep the current npm single-package repository until there are at least two real application packages. Then introduce npm workspaces in one controlled change.

Target direction after the first web/API packages exist:

```text
ai-company-os/
├── apps/
│   ├── web/                       # React CEO workspace
│   └── api/                       # Fastify control-plane HTTP adapter
├── packages/
│   ├── contracts/                 # JSON Schema/OpenAPI and event contracts
│   ├── domain/                    # Pure domain rules (migrate existing code deliberately)
│   ├── application/               # Use cases and ports
│   ├── infrastructure-postgres/   # pg repositories, transactions, SQL mapping
│   ├── auth/                      # Auth provider adapter and principal mapping
│   └── ui/                        # Owned design system, only when shared
├── services/
│   ├── scheduler/                 # Add when durable dispatch is implemented
│   ├── worker-gateway/            # Add at execution boundary milestone
│   └── tool-broker/               # Add when external actions are implemented
├── db/
│   ├── migrations/                # Reviewed production migrations
│   └── proof/                     # Disposable security/concurrency proofs
├── test/
│   ├── unit/
│   ├── integration/
│   ├── contract/
│   ├── security/
│   └── e2e/
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── decisions/
│   ├── security/
│   ├── operations/
│   ├── research/
│   └── implementation/
├── scripts/
├── .github/workflows/
├── package.json
├── package-lock.json
└── README.md
```

This is a target direction, not a request to create empty folders now. Preserve existing `src/domain` and `src/infrastructure/postgres` until the workspace migration can move them with import/test verification. Do not add Nx/Turborepo until actual build/test orchestration pain exists.

Enforce module boundaries through:
- public `index.ts` exports for each module;
- no imports into another module's private internals;
- application ports/interfaces for cross-context access;
- explicit event contracts;
- dependency direction checks in tests/lint;
- no direct cross-module table writes.

## 9. Testing and engineering standards

| Layer | Required proof |
|---|---|
| Domain | Node `node:test`, deterministic transition tests and negative cases |
| TypeScript | Strict compiler check; do not rely on Node type stripping as type-checking |
| PostgreSQL | Real PostgreSQL integration tests for RLS, tenant FKs, transactions, locks and recovery |
| API | Route contract, request/response schema, auth, object-level authorization and idempotency tests |
| Web | Component/accessibility tests and browser journey tests |
| Contract | OpenAPI/schema compatibility and worker/event contract tests |
| Security | Cross-tenant IDOR, privilege escalation, revoked grant, replay, CSRF/session and secret leakage tests |
| Operations | Migration bootstrap/restore, health/readiness, structured logs and bounded resource behavior |

Playwright is a browser E2E candidate, not yet a dependency. Use it only when the first real UI journey exists.

## 10. Delivery gates and low-cost CI

1. **Stack proof:** compare Fastify and Nest on the same tiny task route; compare React Router SPA mode and Next.js only if an actual SSR/BFF need appears; test Better Auth identity mapping separately.
2. **API foundation:** choose framework after route, schema, error, auth-context and test proof.
3. **Web foundation:** choose framework after shell, route, accessibility and API-only data flow proof.
4. **Identity foundation:** choose auth provider after MFA/session/recovery and canonical principal mapping proof.
5. **Persistence:** select migration runner after lock/recovery proof.
6. **Workspace split:** introduce npm workspaces only when web and API are ready to be added.

CI policy:
- local typecheck/unit tests first;
- PostgreSQL integration checks only for meaningful database/security changes;
- browser E2E only when browser code changes materially;
- no CI for documentation-only commits (current workflow path-ignore policy);
- no manual duplicate workflow runs just to create a green badge;
- record the exact commit and checks actually performed.

## 11. Decisions still requiring evidence or CEO review

1. Is the first deployment founder-local/self-hosted, one-company hosted, or multi-organization SaaS?
2. Is public SSR/SEO required, or is the CEO workspace authenticated-only?
3. Is external enterprise SSO needed in the first release?
4. What account recovery and privileged-user MFA policy is required?
5. Which runtime host and network boundary will execute untrusted repository code?
6. What database host/pooler and backup/restore requirements apply?

These questions affect auth, frontend and deployment choices. Do not guess them from the product vision.

## 12. Conclusion

The leading technical direction is a separately owned API and web workspace, with PostgreSQL as the transactional source of truth and explicit domain/application boundaries. Fastify and React Router Framework Mode in SPA mode are the first candidates to prove. Better Auth and OIDC remain competing identity paths. Existing SQL-first PostgreSQL work is preserved.

No framework dependency has been added by this research. No production stack has been approved. The next code increment should be a minimal API framework spike only after the stack proof and the relevant ADR are reviewed.

## 13. Sources

- React app creation guidance: https://react.dev/learn/creating-a-react-app
- Nest vs Fastify vs Hono: https://docs.nestjs.com/faq/nest-vs-fastify-express-hono
- Nest version compatibility: https://docs.nestjs.com/faq/versions
- Fastify validation and serialization: https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/
- Fastify npm package and license: https://www.npmjs.com/package/fastify
- React Router package/version: https://www.npmjs.com/package/react-router
- Vite vs Next.js application architecture: https://vercel.com/i/vite-vs-nextjs
- Next.js vs React application architecture: https://vercel.com/i/next-js-vs-react
- Better Auth plugins: https://better-auth.com/docs/plugins
- Better Auth database adapters/migrations: https://better-auth.com/docs/concepts/database
- Better Auth PostgreSQL adapter: https://better-auth.com/docs/adapters/postgresql
- Better Auth two-factor authentication: https://better-auth.com/docs/plugins/2fa
- node-pg-migrate package/version/license: https://www.npmjs.com/package/node-pg-migrate
- TypeScript npm package/version/license: https://www.npmjs.com/package/typescript
