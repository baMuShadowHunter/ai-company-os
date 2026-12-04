# UI-to-API contract and repository structure gap audit v0.1

- Date: 2026-12-04
- Branch: `dev`
- Status: Evidence-based audit and proposed implementation sequence; not a framework/transport approval
- Inputs: README, package.json, CEO Workspace UX blueprint, wireframes, MVP vertical slice, domain model, state machines, authorization matrix and control-plane/worker protocol contract

## 1. Executive finding

The repository has meaningful domain and infrastructure proofs plus a browser-local founder workspace, but it is not yet a deployable, authenticated Company OS application.

Confirmed current baseline:
- TypeScript ESM project with Node.js engine range `>=26.14.0 <27`.
- Current package scripts: `test`, `test:postgres`, `typecheck`, `check`.
- Runtime dependency is PostgreSQL client `pg`; development dependencies are TypeScript and Node/PostgreSQL types.
- Pure TypeScript domain cores exist for Project, Task, ApprovalRequest, ExecutionAttempt and TaskExecutionRun.
- Project and task application services and PostgreSQL repository prototypes exist with unit and PostgreSQL integration tests.
- WorkerInstance and worker tool-action authorization are experimental alternatives/evaluators.
- PostgreSQL proof scripts cover principal/tenant integrity, WorkerInstance alternative model, authorization transactions, tenant transaction helper and task/project persistence behavior.
- A browser-local founder workspace exists for portfolio, projects, tasks, workforce profiles, planning briefs, decisions, daily queue and exports; it is not API-backed.

Not evidenced as implemented in the current repository baseline:
- Human authentication/session management and organization membership service.
- Authenticated project/task HTTP routes and a complete API contract; the Fastify app currently serves the local workspace and health/readiness endpoints.
- Production authorization policy implementation and human authentication/session management.
- Production repositories/application services for workforce, approvals, audit, evidence and integrations; project/task services and repositories are prototypes.
- Production application migrations and full schema lifecycle; current PostgreSQL SQL files are disposable proofs.
- API-backed frontend, browser session handling and cross-device persistence; the existing founder workspace is browser-local.
- Production agent manager/orchestrator, scheduler, durable workflow engine and isolated execution runtime.
- GitHub App installation, repository grant UI and credential broker.
- Artifact storage, evidence verification pipeline, notifications and operational deployment stack.

A protocol document for control-plane/worker communication is not the same thing as a user-facing CEO API. A SQL proof is not a production application database. A pure domain evaluator is not a complete authorization service.

## 2. Evidence and confidence rules

Use these labels throughout delivery:
- **Implemented & verified:** executable implementation exists and a relevant test/proof has passed.
- **Implemented, verification incomplete:** code exists but the required test/proof has not been demonstrated.
- **Prototype / experimental:** exploratory implementation; not a production commitment.
- **Contract / design only:** documented behavior or proposed shape, without integrated executable implementation.
- **Missing:** no implementation evidence found in the inspected baseline.
- **Not selected:** technology/transport/deployment choice remains open.

This audit uses repository README/package metadata and the named source/documentation inventory. It does not infer implementation from a proposed ADR, UX mockup, conceptual model or protocol contract.

## 3. Screen-to-domain/API gap matrix

| CEO workspace area | Required data and operations | Existing evidence | Gap / status |
|---|---|---|---|
| Application shell and session | Sign-in/out, current principal, organization context, permission-aware navigation | Authorization vocabulary and principal model are documented | **Missing:** production identity provider, session service, user/org membership API and frontend |
| Overview | Permission-filtered attention queue, counts, active projects, recent audit/activity, actionable links | UX/wireframe specifies the read model; task/run/approval concepts exist | **Contract/design only:** no dashboard query service/read model/API |
| Projects list/detail | Create/read/update/archive projects; project tasks, resources and scoped activity | Browser-local portfolio/detail prototype; Project domain, application service and PostgreSQL repository prototype with tests | **Partial:** no authenticated HTTP routes, production migration, project activity/resource API, or milestone aggregate/persistence; backend project status is not mapped to local UI status |
| Task register/create/edit/detail | Search/filter, task CRUD, criteria, assignment, dependencies, transitions, history | Browser-local task register; Task domain, TaskService and PostgresTaskRepository prototypes with unit/PostgreSQL tests | **Partial:** no authenticated HTTP API, production authorization policy, durable task history/audit, typed task-dependency repository or evidence/review service; local task states are not mapped to backend states |
| Workforce directory/profile | Agent identity/profile, reporting relationships, skills/capabilities, assignments and version history | Agent/workforce concepts and WorkerInstance alternative exist | **Prototype/design only:** WorkerInstance is explicitly experimental; no production workforce/profile API or management UI |
| Manager plan/delegation | Plan proposals, delegation proposals, admission/rejection, accountable actor and audit history | Domain/protocol and authorization concepts describe proposals and admission | **Contract/design only:** no integrated manager orchestration/delegation service evidenced |
| Execution workspace | Workflow/run/attempt timeline, current generation/lease, worker status, manifest scope, logs and artifacts | ExecutionAttempt and TaskExecutionRun domain cores; worker protocol and state-machine contracts; PostgreSQL proofs | **Partial:** lifecycle cores/proofs exist; production scheduler, worker dispatcher, event intake, runtime, log/artifact APIs and UI are missing |
| QA/evidence review | Criteria-to-evidence links, immutable check receipts, reviewer identity, findings, pass/request-changes decisions | UX/MVP and evidence concepts are documented | **Contract/design only:** no production evidence service, artifact store, check runner or independent review application/API evidenced |
| Approval inbox/detail | Pending/history queries, exact payload/target display, approve/reject/revoke, single-use consumption | Approval domain core/tests and authorization transaction proof exist | **Partial:** core and transaction proof exist; production approval query/command API, authenticated approver resolution and broker integration are not evidenced |
| Repository settings | GitHub App installation, exact repository grants, permission state, revoke/reconcile | GitHub App credential model and integration contracts/ADR are proposed | **Contract/design only:** no production GitHub App flow, broker or settings UI evidenced |
| Activity/audit | Append-only event feed, actor, time, resource scope, filtering/pagination | Audit and event concepts are documented; authorization proof persists related transaction records | **Missing/partial:** no complete audit read model/API, event taxonomy integration or UI evidenced |
| Notifications | Actionable approval/review/failure/blocker notifications and delivery state | UX describes intended notification categories | **Missing:** no notification service/channel/delivery state evidenced |
| Knowledge/context | Explicit task/project context, permission-aware retrieval and provenance | Knowledge Factory and connector contracts/research exist | **Contract/design only:** no integrated ingestion/retrieval application service or CEO UI in the first slice |
| Settings/operations | Organization settings, health/readiness, runtime configuration, feature flags and safe admin actions | Threat model and proposed architecture documents exist | **Missing/not selected:** production configuration, observability, deployment and operational admin surfaces |

## 4. Current codebase versus professional target structure

Do not reorganize the repository wholesale before implementation boundaries are agreed. Keep the existing working paths and introduce new modules incrementally.

### Current evidenced top-level layout

```text
ai-company-os/
├── .github/
│   └── workflows/
├── db/
│   └── proof/
├── docs/
│   ├── architecture/
│   ├── implementation/
│   ├── product/
│   ├── research/
│   └── security/
├── scripts/
├── src/
│   ├── domain/
│   └── infrastructure/
├── test/
│   └── postgres/
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

This is a partial structural inventory based on known repository paths, not a claim that every directory has been exhaustively enumerated.

### Proposed target structure (incremental, not yet created)

```text
ai-company-os/
├── apps/
│   ├── web/                       # CEO web application
│   └── api/                       # Control-plane HTTP application
├── packages/
│   ├── contracts/                 # Versioned API/event/worker schemas
│   ├── domain/                    # Shared pure domain types/rules (migration only if justified)
│   ├── ui/                        # Shared design-system components
│   └── config/                    # Shared lint/TS/test configuration
├── services/
│   ├── scheduler/                 # Durable work admission and dispatch
│   ├── worker-gateway/            # Authenticated worker event/command boundary
│   ├── tool-broker/               # External side-effect authorization
│   └── knowledge-ingestion/       # Restricted source ingestion workers
├── src/                           # Preserve current code until a safe migration is approved
│   ├── domain/
│   └── infrastructure/
├── db/
│   ├── migrations/
│   ├── seeds/
│   └── proof/
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── adr/
│   ├── security/
│   ├── operations/
│   ├── research/
│   └── implementation/
├── test/
│   ├── unit/
│   ├── integration/
│   ├── contract/
│   ├── security/
│   └── e2e/
├── scripts/
├── .github/
│   ├── workflows/
│   └── ...
├── .editorconfig
├── .gitignore
├── .nvmrc
├── package.json
├── package-lock.json
└── README.md
```

Important constraints:
- This is a candidate modular-monolith-plus-isolated-workers layout, not a decision to deploy every folder as a microservice.
- Do not create empty `services/*` or split into workspaces until the first runtime boundary requires it.
- Keep domain logic independent from HTTP, database and model-provider frameworks.
- Keep UI components separate from page-specific data fetching and business authorization.
- Keep migrations, disposable proofs and test fixtures clearly distinguished.
- Never put credentials, provider secrets, user data dumps or generated runtime workspaces in Git.
- Preserve current `src/domain` and `src/infrastructure` until a tested migration plan exists; avoid moving files only for aesthetic consistency.

## 5. Minimal first vertical-slice API surface

The exact transport, route naming and schema format are **not selected**. The following are capability groups, not approved endpoint paths.

### Read capabilities
1. Current session/principal and organization membership.
2. Permission-filtered overview/attention summary.
3. Project list and project detail.
4. Task list/detail, acceptance criteria, assignment and state history.
5. Workforce identities/profiles visible to the current principal.
6. Execution run/attempt timeline and safe manifest summary.
7. Evidence artifacts and verified check receipts.
8. Approval inbox and approval detail.
9. Repository installation/grant status.
10. Permission-filtered audit/activity feed.

### Write capabilities
1. Create/update project (within grant).
2. Create/update task and acceptance criteria.
3. Assign manager/agent and submit a delegation proposal.
4. Request/admit execution only after scope, policy and budget checks.
5. Cancel/retry only through validated state transitions and fencing.
6. Submit independent review findings and decision.
7. Request, approve, reject or revoke an exact payload-bound approval.
8. Connect/revoke an exact GitHub repository grant through a privileged integration flow.

Every command must:
- derive actor and organization from authenticated server-side context;
- validate resource scope and current state on the server;
- use idempotency for retryable/externally consequential requests;
- persist state transition and audit/outbox records transactionally where required;
- return stable validation/conflict/permission errors without leaking protected data;
- never accept browser-supplied role, approval state, worker identity or organization as authority.

## 6. Recommended implementation sequence

### Gate A — product and repository baseline
- Confirm MVP scope and acceptance criteria.
- Inventory existing code and dependencies.
- Record engineering conventions and quality gates.
- Decide whether current single-package setup remains for the first API/domain milestone or whether a workspace split is justified.

### Gate B — identity and persistence foundation
- Select authentication approach only after threat-model and deployment constraints review.
- Implement production schema/migrations for organization, human principal, membership, grants and audit foundations.
- Build server-derived request context and authorization service.
- Add tenant isolation and negative authorization tests.

### Gate C — first usable control-plane slice
- Project/task application services and PostgreSQL repositories exist as prototypes; verify and harden their contracts.
- Define explicit local-workspace-to-domain status and field mappings before integration.
- Add authenticated, versioned project/task API contracts and HTTP routes.
- Implement human authentication/session and resource-level authorization dependencies.
- Connect the founder workspace to the API only after the API and identity boundaries are tested.
- Add task history/audit read model and end-to-end human-created task test; no AI execution yet.

### Gate D — safe execution
- Durable execution claim/lease/generation and outbox/inbox.
- Scheduler/worker gateway and one isolated runtime adapter.
- Brokered tool operations and exact GitHub repository grants.
- Crash, duplicate, stale-worker, revoked-grant and uncertain-outcome tests.

### Gate E — evidence, review and approval
- Artifact storage and immutable evidence receipts.
- Independent QA review.
- Approval UI/API bound to immutable action payload.
- Draft PR only after previous gates; merge/deploy remain explicitly gated.

### Gate F — knowledge and broader workforce
- Add task-scoped context and provenance first.
- Introduce shared Knowledge Factory ingestion/retrieval only after ACL enforcement is implemented and tested.
- Expand AI departments/roles after one end-to-end task lifecycle is reliable.

## 7. Technology decisions intentionally left open

Do not choose a frontend framework, HTTP framework, authentication provider, migration tool, schema validator, artifact store, queue, runtime or deployment platform from familiarity alone.

Before selecting, compare:
- compatibility with the existing Node/TypeScript baseline;
- maintenance and security posture;
- license and operational cost;
- authorization and tenant-isolation integration;
- testability and local development ergonomics;
- ability to keep the control plane separate from untrusted execution;
- portability and replacement cost.

The current `package.json` does not evidence a frontend framework, HTTP framework, authentication SDK, ORM or runtime engine. This audit therefore does not declare one selected.

## 8. Quality and delivery policy

- Unit tests for domain invariants and state transitions.
- Integration tests against real PostgreSQL for transaction, tenant and concurrency behavior.
- Contract tests for browser/API, control-plane/worker and provider boundaries.
- Security tests for cross-tenant access, revoked grants, stale attempts, payload substitution and approval replay.
- E2E tests for the CEO's primary workflow.
- Accessibility and responsive checks for the web UI.
- Dependency/license/security review before adding major components.
- Local checks first; GitHub Actions only when source/test/security/integration changes justify it. Documentation-only changes should not consume CI minutes.
- Never claim production readiness from unit tests or disposable proofs alone.

## 9. Open decisions and blockers

1. Authentication/session provider and deployment trust model.
2. Project milestone attributes, task relationship, lifecycle and completion semantics.
3. Typed task dependency direction/type semantics, cross-project policy and cycle enforcement.
4. Explicit mapping between local workspace status vocabularies and backend domain state machines.
2. API transport and contract/schema tooling.
3. Frontend framework and design-system implementation.
4. Production migration strategy and application schema baseline.
5. Whether first API and web app are introduced as a monorepo workspace now or later.
6. GitHub App ownership/installation model and broker deployment boundary.
7. Artifact storage and isolated runtime infrastructure.
8. First agent runtime and durable orchestration approach.
9. Operational environment, secrets management, observability and backup/restore.

These are real decisions; do not silently fill them with assumptions.

## 10. Exit criteria for this audit

- Every CEO workspace screen maps to required domain capabilities and read/write operations.
- Existing code is not overstated as production integration.
- Missing services and boundaries are explicitly listed.
- Folder structure is proposed incrementally without destructive refactoring.
- The next implementation gate is identity + persistence + API skeleton, after technology decisions are evidence-reviewed.

## 11. References

- `docs/product/ceo-workspace-ux-blueprint-v0.1.md`
- `docs/product/ceo-workspace-wireframes-v0.1.md`
- `docs/product/mvp-vertical-slice-v0.1.md`
- `docs/architecture/domain-model-v1.md`
- `docs/architecture/state-machines-v1.md`
- `docs/architecture/authorization-matrix-v1.md`
- `docs/architecture/control-plane-execution-api-contract-v1.md`
- `docs/security/threat-model-v1-2026-12-03.md`


## 12. Project milestone and task dependency contract reconciliation

See [Project milestone and task dependency contract gap audit](project-milestone-and-task-dependency-contract-gap-audit-v0.1.md). The conceptual product/domain documents require milestones and typed task dependencies, but the current executable models do not yet provide these capabilities. The audit also records the local-workspace/backend state-vocabulary mismatch. These are explicit integration gates, not silently inferred mappings.
