# AI Company OS

> **Verified repository state (2026-12-17):** The Founder-only application baseline is in production branch main. This working branch is chatgpt, and draft PR #43 targets shared company branch dev. The integration PR is not merged yet; do not treat the current Planner redesign or the shared-dev integration as a production release. The last recorded main CI run passed on 2026-12-09. The live Supabase, Vercel and Windows-host state below is based on the 2026-12-09 runbooks and must be re-verified before production actions. At that last inspection, Supabase still had eight applied migrations and four pending Founder/security migrations; no restricted runtime DATABASE_URL, private device gateway, restore proof or laptop/phone acceptance had been completed. The app's database APIs fail closed without the restricted server runtime. See the [current engineering status](docs/engineering/PROJECT-STATUS.md), [Founder-only product scope](docs/product/FOUNDER-ONLY-PRODUCT-SCOPE.md), [ADR 0022](docs/architecture/decisions/0022-no-app-login-private-network-access.md) and [ADR 0024](docs/architecture/decisions/0024-private-founder-runtime-tailscale-serve.md).



A personal AI-powered company operating system for one founder/operator to run a portfolio of products and projects with AI executives, managers and specialist employees. The system should help its owner operate the full company lifecycle—from deciding what to build, to engineering, marketing, content/editing, finance, operations and reviewing outcomes—with clear human control and evidence-backed execution.

## Run the local founder workspace

The local UI supports project portfolio management, task tracking, AI workforce role profiles, a date-aware Today queue, a founder overview, daily Markdown briefs and JSON backup/restore. Browser storage remains the local cache and recovery source. The main workspace can explicitly upload or sync to the private cloud API after the Founder database runtime is configured; that connection is not live yet.

**Requirements:** Node.js `26.14.0` (see `.nvmrc`).

```powershell
git clone https://github.com/baMuShadowHunter/ai-company-os.git
cd ai-company-os
git switch main
npm ci
npm run dev:workspace
```

Open [http://127.0.0.1:4317/app/](http://127.0.0.1:4317/app/).

This checkout command uses `main` until PR #43 has integrated the accepted Founder baseline into shared `dev`. After that integration is merged, use `git switch dev` for normal shared development.

This is **local development/browser-only mode** until a restricted database connection is configured. It is not cross-device cloud persistence or the production host.

The Founder workspace also includes **Personal Planner** for tasks, events/meetings, timed reminders and notes. A versioned server API and PostgreSQL repository are implemented, with a separate local backup/import flow and optimistic conflict checks. Planner cloud saves are unavailable until the private database connection is configured; it is not synchronized with Google Calendar, Google Tasks or Google Keep. Background notifications and recurring schedules are not included yet.

Keep the terminal running while using the workspace. The server binds to loopback only; it is not exposed to your network. Export a JSON backup regularly. Browser local storage is not cloud sync and can be lost if browser data is cleared.

**Current limitations:** The live Supabase project still contains the older identity/workforce/RBAC foundations; they are not the runtime model for the current Founder-only application. The new private `company_os` workspace, Planner and Founder/AI actor-approval migrations are merged to `main` and pass isolated PostgreSQL CI, but have not been applied to live Supabase. The local Fastify server and Vercel Node functions use a server-derived singleton Founder context; without a restricted `DATABASE_URL`, the APIs fail closed and data remains browser-local. The Founder approval domain, PostgreSQL repository, Founder-only inbox/decision API and RLS proofs are implemented and CI-tested, but cannot operate against live data until the private database runtime is connected. No AI execution runtime is active to submit approval requests or execute approved actions. The private Tailscale device boundary is proposed but not configured. Provider integrations and the Knowledge Factory are not live. Do not enter private Founder records into the public Preview or expose secrets.

More details: [Local founder workspace guide](docs/guides/local-founder-workspace-v0.1.md).

## Private production host bootstrap (Windows)

The current production target is a private always-on host, not Vercel. The app container publishes only 127.0.0.1:4317. No Company OS email/password login is used; the tailnet device policy is the network access boundary.

1. **Create the initial logical export:**
   ~~~powershell
   pwsh -File scripts/export-supabase-app-snapshot.ps1
   ~~~
   This is not a full Supabase backup. It excludes managed Auth and Storage schemas and Storage object bytes. The live legacy public.human_users table references auth.users, so a complete recovery test must explicitly reconcile that relationship. Read the [Free-plan backup and restore runbook](docs/guides/free-plan-backup-restore.md), create an encrypted off-device copy, and prove a disposable restore before any live DDL.

2. **Check the live migration history without applying anything:**
   ~~~powershell
   pwsh -File scripts/check-supabase-migrations.ps1
   ~~~
   This uses a temporary Supabase CLI workdir and runs migration list plus db push --dry-run only. Expected result: the eight live migration versions match as applied and only the four 20261209 Founder/security migrations are pending locally. Stop if anything else appears. This script never runs db push, migration repair or db reset.

3. **Configure the restricted database connection locally.** Follow the [restricted database connection guide](docs/guides/restricted-database-connection.md). Use company_os_backend with TLS, never postgres/service_role or a browser variable. Keep DATABASE_URL only in the host-side .env.production file.

4. **After the recovery gate, migration review and separate approval have passed, start the host:**
   ~~~powershell
   pwsh -File scripts/start-private-host.ps1
   ~~~
   It verifies a clean main checkout, protects .env.production, validates the exact loopback-only Docker mapping and waits for the database-backed workspace API. It never applies migrations.

5. **Configure the Tailscale device policy.** Approve only the host, laptop and phone intended for access. Review the existing grants for broad allow rules, enable MagicDNS and HTTPS, and keep Funnel/public sharing disabled.

6. **Enable private HTTPS only after policy and local API checks pass:**
   ~~~powershell
   pwsh -File scripts/enable-private-serve.ps1
   ~~~
   It proxies to loopback using Tailscale Serve and never enables Funnel.

Do not import the old browser workspace until it has been backed up, previewed and explicitly imported. Confirm that both approved devices can open the private HTTPS endpoint over mobile data and that a non-approved device is denied before using private records. The [private host launch checklist](docs/guides/private-host-launch-checklist.md) contains the complete gate-by-gate acceptance sequence.

## Technology stack (verified current state)

| Layer | Current implementation | Maturity |
|---|---|---|
| Browser UI | React 19 + TypeScript + Vite at `/app/`; legacy HTML/CSS/vanilla JS remains at `/` during migration | Local cache, explicit versioned cloud upload/sync UI, Preview built; live DB sync awaits private server configuration |
| Runtime | Node.js 26.14+ | Implemented |
| Backend language | TypeScript 5.9, strict mode | Implemented |
| HTTP API | Fastify 5 | Implemented |
| Database | Supabase PostgreSQL | Founder workspace, Planner and actor-based approval schema/migrations are merged to `main` and CI-tested; not applied to live Supabase; restricted runtime credential not configured |
| App access | No Company OS login in this phase | Founder/actor context comes from the private database bootstrap; private tailnet access is proposed but not configured. Legacy Supabase Auth/organization membership code is deferred and not wired into the new Founder runtime |
| Object storage | Supabase private Storage | Private bucket and server adapter foundation; resource authorization and artifact API integration remain |
| AI provider | Gemini Developer API | Workforce role-design adapter; API key/model configuration and a live request are not yet verified |
| Tests | Node.js test runner, JavaScript `.mjs` tests, PostgreSQL integration proofs | Implemented; CI is the authoritative check |

**Why GitHub may show JavaScript:** automated tests use `.mjs`, and the legacy workspace at `/` remains HTML/CSS/vanilla JavaScript while the React + TypeScript app at `/app/` is the active frontend pilot. Backend and application/domain layers are TypeScript `.ts`. The React migration is underway, not complete across every surface.

## Product direction

This is one Founder-owned private operating system, not a multi-tenant SaaS product in the current phase. It must be flexible enough to manage different kinds of work without being hardcoded to one product, company or industry.

It should support:

- A founder/CEO workspace for goals, portfolio health, priorities, decisions, approvals, budgets and reports.
- A configurable AI workforce representing executive responsibilities (such as CTO, CFO, COO and CMO), department managers and specialist employees. Titles describe responsibilities; permissions remain explicit and separately enforced.
- A portfolio containing existing products, ongoing projects, internal initiatives, client/work engagements where applicable, and new products built from scratch.
- Different project workstreams, including product discovery, research, software engineering, design, marketing, sales, finance, operations, documentation, media/content creation and editing.
- Project-specific context, teams, plans, deliverables, repositories, tools, budgets, timelines and access boundaries.
- Manager-led planning and delegation, specialist execution, independent review, evidence collection and CEO reporting.
- Shared company knowledge and durable memory, with project context kept distinct where needed and source permissions respected.
- Integrations with existing tools and products, while keeping the OS as the control plane for priorities, work, approvals and reporting.
- Human approval for consequential actions, configurable budgets, least-privilege access and auditable external actions.

## Operating model

1. The owner sets company goals, priorities and constraints.
2. The OS turns those into initiatives, projects and measurable work.
3. AI executives/managers propose plans and coordinate specialist employees.
4. Specialists execute within explicit task, project, tool and budget scopes.
5. Deterministic checks and independent review verify deliverables.
6. The OS presents evidence, risks, costs, blockers and decisions to the owner.
7. The owner approves high-impact actions and changes direction when needed.

AI roles are configurable workforce capabilities, not a claim that autonomous agents or a complete executive team are already implemented.

## Product boundaries

- The first intended operating environment is owner-controlled and may begin as a single-owner workspace. Do not assume public SaaS tenancy, billing, customer onboarding or multi-company administration is required.
- Use projects, products and work-domain boundaries where they provide useful organization. Do not create company organizations, principal memberships or tenant/RBAC workflows in the current Founder-only phase.
- Existing external products remain source systems for their own live operational data. The OS should integrate with them rather than pretend it owns or has synchronized data that it cannot verify.
- A virtual office or visual org chart may help navigation later, but the core product is reliable work orchestration, portfolio/project management, shared knowledge, governance and reporting.

## Engineering principles

1. Research before selecting frameworks or copying existing projects.
2. Record evidence, source links, alternatives, trade-offs, and unresolved questions for material decisions.
3. Inspect the current repository before modifying it; preserve existing work.
4. Prefer proven components where they meet requirements; build custom capabilities only where justified.
5. Treat model output as untrusted until validated by deterministic checks, tests, and review.
6. Use least-privilege credentials, isolated execution environments, and human approval for high-impact actions.
7. Never claim a task, test, deployment, or external action succeeded without verifiable evidence.

## Delivery status\n\nSee [implementation progress and delivery roadmap v1](docs/product/implementation-progress-and-delivery-roadmap-v1.md) for the verified snapshot, completed foundations, missing capabilities, phased delivery gates and full Company OS acceptance flow.\n\n## Research and architecture status

The Founder-only product baseline is integrated on `main`; PR #43 is integrating that baseline into shared `dev` while preserving both branch histories. The currently accepted product direction is one Founder, one workspace, no Company OS login, private device-only access and one canonical PostgreSQL database. Legacy organization/principal and multi-user prototypes remain in the repository for reference but are not the current product direction. The [engineering status record](docs/engineering/PROJECT-STATUS.md) distinguishes code that is implemented and CI-tested from live database, deployment and device acceptance that remains outstanding.

### Product charter

- [Personal Company OS product charter v0.1](docs/product/personal-company-os-product-charter-v0.1.md) — owner, portfolio, AI workforce, operating model, boundaries and staged outcomes.

### Research

- [Platform stack evaluation v0.1](docs/research/platform-stack-evaluation-v0.1.md) — API, frontend, authentication, database, contracts and workspace candidates with provisional recommendations.
- [Initial open-source landscape](docs/research/landscape-2026-12-03.md)
- [External product, open-source and UX audit](docs/research/external-product-and-ux-audit-2026-12-04.md)
- [GitHub project landscape](docs/research/github-project-landscape-2026-12-03.md)
- [Source-code architecture audit](docs/research/source-code-architecture-audit-2026-12-03.md)
- [Execution boundary deep dive](docs/research/execution-boundary-deep-dive-2026-12-03.md)
- [Execution boundary, lease recovery and GitHub authority — deep dive 2](docs/research/execution-boundary-deep-dive-2-2026-12-03.md)
- [Knowledge Factory architecture research](docs/research/knowledge-factory-architecture-research-2026-12-03.md)
- [Knowledge storage and connector options](docs/research/knowledge-storage-and-connectors-2026-12-03.md)
- [Task lease and recovery source audit](docs/research/task-lease-and-recovery-source-audit-2026-12-03.md)
- [OpenHands Agent Canvas execution-boundary review](docs/research/openhands-agent-canvas-execution-boundary-2026-12-03.md)
- [OpenHands runtime source verification](docs/research/openhands-runtime-source-verification-2026-12-03.md)
- [Domain modeling and authorization research](docs/research/domain-modeling-and-authorization-2026-12-03.md)
- [Orchestration engine comparison: LangGraph.js vs Temporal vs DB state machine](docs/research/orchestration-engine-comparison-2026-12-03.md)
- [Runtime worker identity model review](docs/research/runtime-worker-identity-model-review-2026-12-03.md)
- [Worker credential protocol comparison](docs/research/worker-credential-protocol-comparison-2026-12-03.md)

### Architecture model

- [Database schema blueprint v0.1 — first coding workflow](docs/architecture/database-schema-blueprint-v0.1.md)
- [Identity and authorization implementation contract v1](docs/architecture/identity-and-authorization-implementation-contract-v1.md)
- [Domain state-transition and concurrency test contract v1](docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md)
- [Company OS domain model v1](docs/architecture/domain-model-v1.md)
- [Logical entity relationship model v1](docs/architecture/logical-entity-relationship-model-v1.md)
- [Authorization matrix v1](docs/architecture/authorization-matrix-v1.md)
- [PostgreSQL tenant isolation and RLS contract v1](docs/architecture/postgresql-tenant-isolation-rls-contract-v1.md)
- [Reliable event delivery and idempotency contract v1](docs/architecture/reliable-event-delivery-and-idempotency-contract-v1.md)
- [Knowledge connector contract v1](docs/architecture/knowledge-connector-contract-v1.md)
- [Control-plane and execution API contracts v1](docs/architecture/control-plane-execution-api-contract-v1.md)
- [Core state machines v1](docs/architecture/state-machines-v1.md)
- [Execution runtime contract v1](docs/architecture/execution-runtime-contract-v1.md)

### Security and decisions

- [Initial threat model](docs/security/threat-model-v1-2026-12-03.md)
- [ADR 0001–0010](docs/architecture/decisions/) — proposed decisions; none are approved solely by being documented.

### Product and UX

- [CEO Workspace low-fidelity wireframes v0.1](docs/product/ceo-workspace-wireframes-v0.1.md)
- [CEO Workspace UI/UX blueprint v0.1](docs/product/ceo-workspace-ux-blueprint-v0.1.md)
- [Personal Planner note-first UX redesign](docs/product/personal-planner-ux-redesign.md)
- [MVP vertical slice v0.1](docs/product/mvp-vertical-slice-v0.1.md)
- [UI-to-API contract and repository structure gap audit v0.1](docs/architecture/ui-api-contract-and-repository-structure-gap-audit-v0.1.md)
- [API foundation execution plan v0.1](docs/architecture/api-foundation-execution-plan-v0.1.md)

### Legacy organization-scoped Project/Task API (deferred)

The existing `/api/v1/projects` and `/api/v1/tasks` endpoints/repositories are legacy organization/principal-scoped prototypes. They depend on the previous bearer-token and membership model and are deliberately not wired into the new Founder-only Fastify server. Do not configure or use them as a shortcut for the single-workspace schema. The current Founder APIs are `GET/PUT /api/v1/workspace` and `GET/PUT /api/v1/personal-planner`; they derive one Founder context from the private database bootstrap function and return `503 FOUNDER_DATABASE_NOT_CONFIGURED` until the restricted server-side database connection is configured.

### Implementation records

- [Supabase private Storage foundation v0.1](docs/implementation/supabase-private-storage-foundation-v0.1.md) — private artifact storage foundation; object access remains denied until authenticated resource authorization is integrated.
- [Supabase Storage adapter v0.1](docs/implementation/supabase-storage-adapter-v0.1.md) — server-only private-bucket uploads and short-lived signed downloads, with resource authorization still required at the application boundary.

See [implementation records](docs/implementation/README.md) for the exact scope and evidence of completed prototypes and proofs. Passing a proof does not imply production readiness.\n\n- [Company work-plan validation v0.1](docs/implementation/company-work-plan-validation-v0.1.md) — deterministic validation gate for manager-proposed multi-department work plans.
- [Manager planning application service v0.1](docs/implementation/manager-planning-service-v0.1.md) — authorized, provider-neutral manager proposal flow that pauses for CEO review.
- [Workforce profile domain core v0.1](docs/implementation/workforce-profile-domain-core-v0.1.md) — versioned role/profile lifecycle separate from principal identity.
- [Workforce profile application service v0.1](docs/implementation/workforce-profile-application-service-v0.1.md) — authorized role management, principal assignment and reporting-line validation.
- [Workforce profile PostgreSQL persistence proof v0.1](docs/implementation/workforce-profile-postgresql-persistence-proof-v0.1.md) — tenant-isolated workforce positions and charter history.

## Decision policy

No framework, base repository, runtime, database, or deployment choice is considered approved merely because it appears in an early research note. Final decisions require a documented comparison against the personal operating requirements, maintenance status, security model, compatibility, and license.

## Branch policy

- `chatgpt` is ChatGPT's dedicated working branch.
- `dev` is the shared company integration branch. All normal contributor PRs target `dev`.
- `main` is production. Only a reviewed and approved `dev` → `main` release PR targets `main`.
- Do not force-push or reset shared branch history.


## Founder workspace frontend

The existing workspace remains available at `/` while the React + TypeScript + Vite migration proceeds. The first React slice is available at `/app/` after a production build.

- `npm run dev` starts the React workspace on `http://127.0.0.1:4317/app/`.
- `npm run dev:api` starts the Fastify API on `http://127.0.0.1:4318`.
- The legacy workspace remains available at `http://127.0.0.1:4317/legacy` during development.
- `npm run build` creates the production frontend in `dist/`; the Fastify server serves it under `/app/`.
- Both UIs share the existing `company-os.local.v1` browser data and `company-os-backup-v1` backup format.

The React workspace now has a versioned Founder cloud document API and explicit upload/replace/sync flow, but the live database connection is not configured yet. Until the restricted server-side `DATABASE_URL` and approved private-host deployment exist, the browser copy remains the usable local cache. The Vercel Preview is staging only. AI employee execution and Knowledge Factory are not live. See [Founder persistence inventory](docs/architecture/FOUNDER-PERSISTENCE-REFACTOR-INVENTORY.md), [ADR 0023](docs/architecture/decisions/0023-founder-single-workspace-persistence.md) and [ADR 0024](docs/architecture/decisions/0024-private-founder-runtime-tailscale-serve.md).


### Browser verification

- `npm run test:e2e` runs Chromium end-to-end checks against the Vite development server and local API so the suite can exercise explicitly development-only browser-storage flows. Production-mode browser-write refusal is covered separately by frontend regression tests. The suite covers workspace navigation, project/task creation, backup restore confirmation, workforce charter creation, CEO decision approval, manager-plan approval boundaries, cloud import/conflicts, mobile layout and automated WCAG 2.1 AA rules.
- The browser suite is part of GitHub Actions. The merged `main` commit passed full validation in [run #48273667238](https://github.com/baMuShadowHunter/ai-company-os/actions/runs/48273667238), including 19 browser specs and the PostgreSQL migration/RLS/concurrency proofs. These automated checks are not a full manual accessibility audit or real-device matrix; Supabase is not used as the CI test database.


### Deferred legacy Supabase identity prototype (not the current access path)

The repository contains an earlier Supabase Auth / principal-membership prototype. It is not the current Founder-only runtime and must not be re-enabled as a shortcut:

- No Company OS sign-in, browser bearer token, password flow or Supabase browser Auth is required in this phase.
- The new local Fastify server and Vercel Node functions resolve the singleton Founder context from the private `company_os.bootstrap_founder_context()` database function.
- Legacy organization-scoped routes and repositories remain isolated as deferred code. They must be refactored to workspace/actor IDs before they are used by the Founder UI.
- The new runtime rejects legacy Supabase browser-auth variables and `FOUNDER_WORKSPACE_ID` / `FOUNDER_PRINCIPAL_ID` environment aliases. Only a restricted TLS-protected `DATABASE_URL` is accepted server-side.
- The live Supabase project still has only the initial eight migrations. The Founder migrations are merged to `main` but not applied; no live database connection is configured in Vercel.


## Supabase migration history and live deployment safety

The deployable `supabase/migrations/` directory now mirrors the eight exact migration versions already recorded by the live AICompany project, followed by the four pending Founder/security migrations. Older edited migration sources and tenant-scoped prototypes are archived in `db/legacy-migrations/` and are used only by isolated legacy regression proofs. See [Supabase migration history reconciliation](docs/engineering/SUPABASE-MIGRATION-HISTORY.md).

Before any live schema change, run `npx supabase migration list` and `npx supabase db push --dry-run` after linking the project. The dry run must list only `20261209000100` through `20261209000400`. Do not run an actual `db push` until the complete backup/recovery path is proved and the live migration operation is explicitly approved. Never use `db reset --linked` on production.
