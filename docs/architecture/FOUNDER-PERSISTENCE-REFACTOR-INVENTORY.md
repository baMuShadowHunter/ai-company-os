# Founder persistence refactor — implementation inventory

**Status:** verified source inventory and refactor sequence. This is not a physical schema, migration, or permission to change production.
**Inspected branch:** `feat/founder-no-app-login`
**Current inspected commit:** `b91998c6da8ac438fd70548f433ec30a2b0e1014`
**Accepted direction:** ADR 0023 and `FOUNDER-SINGLE-WORKSPACE-DATA-MODEL.md`

## 1. Why the current direct-access implementation is not yet the accepted persistence model

The current feature branch has a no-Company-OS-login request path, and `FounderWorkspaceAuthorization` avoids a membership lookup inside that one authorization adapter. That does not remove the old identity model from persistence:

- The server still builds `founderContext` as an `OrganizationContext` with `principalId`, `principalKind` and `organizationId`.
- `FOUNDER_WORKSPACE_ID` is currently passed as `organizationId`; `FOUNDER_PRINCIPAL_ID` is still required.
- API handlers pass `context.organizationId` and `context.principalId` into services/repositories.
- PostgreSQL transactions still set `app.organization_id` and optionally `app.principal_id`.
- Existing project/task/Planner/approval/workforce schemas still carry organization/principal/membership relationships.

The current mode therefore removes the user-facing app login and some request-time membership resolution, but it is **not** a database model without organizations, principal memberships or tenant isolation. Do not present it as complete single-workspace persistence.

## 2. Verified implementation dependencies

| Layer | Current source | Verified dependency | Required refactor |
|---|---|---|---|
| Runtime configuration | `src/infrastructure/config/company-os-runtime-config.ts` | Requires `FOUNDER_WORKSPACE_ID` plus `FOUNDER_PRINCIPAL_ID`; returns Founder IDs under existing organization/principal names downstream | Define server-owned Founder workspace and actor IDs with explicit actor kind. Do not alias a workspace ID to organization ID or actor ID to principal ID. |
| HTTP startup | `src/interfaces/http/server.ts` | Constructs `OrganizationContext`; configures `FounderWorkspaceAuthorization`; starts a loopback-bound Fastify listener | Separate dependency construction from transport startup; use the new Founder context and keep host binding/remote gateway policy explicit. |
| HTTP request context | `src/interfaces/http/app.ts`, `src/interfaces/http/organization-context-guard.ts` | Request decoration is `organizationContext`; direct mode still returns principal/organization-shaped fields | Introduce a Founder workspace context with server-derived workspace and actor. Client headers/body must not select either. |
| Authorization adapter | `src/infrastructure/authorization/founder-workspace-authorization.ts` | Constructor uses `workspaceId + ownerPrincipalId`; `isAllowed` receives `actorPrincipalId + organizationId` | Replace principal/organization terminology and contracts with actor/workspace semantics. Preserve domain approval and execution rules separately. |
| Transaction helper | `src/infrastructure/postgres/tenant-transaction.ts` | Requires organization UUID; sets `app.organization_id`; optionally sets `app.principal_id`; sets `company_os_runtime` role | Introduce workspace/actor transaction-local context; do not let repositories set or override context independently. Preserve safe rollback/unknown-commit handling. |
| Projects | `src/infrastructure/postgres/project-repository.ts` | Queries `public.projects.organization_id`; checks owner/creator in `principal_memberships` | Use workspace key and explicit owner/creator actor or profile references; no membership table. Preserve the source UI's free-text `owner` until its semantics are mapped. |
| Tasks | `src/infrastructure/postgres/task-repository.ts` | Queries `organization_id`; checks creator, accountable owner and assignee against `principal_memberships`; backend task schema is narrower/different from browser TaskRecord | Map current TaskRecord losslessly; decide profile-vs-actor references explicitly; remove membership FKs; preserve incompatible status and acceptance-criteria values via tested mapping. |
| Personal Planner | `src/infrastructure/postgres/personal-planner-repository.ts` and `supabase/migrations/20261208000100_personal_planner_cloud_sync.sql` | Primary key is `organization_id + principal_id`; RLS checks `app.organization_id + app.principal_id`; FK requires `principal_memberships` | Key the private Planner document to the single Founder workspace; actor identity is audit metadata, not a second owner/tenant dimension. Preserve optimistic version checks. |
| Approvals | `src/infrastructure/postgres/postgres-approval-repository.ts` and `supabase/migrations/20261205000200_company_approval_foundation.sql` | Requester, decider, revoker, consumer and event actor FKs reference `principal_memberships`; row policy is organization-scoped | Retain immutable approval snapshots/events and state invariants, but use workspace and typed actors; no configurable organization roles/membership. |
| Work management | `supabase/migrations/20261205000100_company_work_management_foundation.sql`, project/task repositories | Project/task tables use organization IDs, principal ownership, and tenant RLS | New schema must use the explicit singleton workspace boundary, domain actor identities and reviewed policies. Do not patch legacy tables into a faux workspace. |
| Workforce | `src/infrastructure/postgres/workforce-profile-repository.ts`, hiring/department repositories and initial migrations | Profile/department/requisition relationships use organization ID; workforce principal links use membership | Separate a workforce profile (definition) from an executable actor/worker instance. No staff login or membership provisioning. |
| Import ledger | `src/infrastructure/postgres/postgres-workspace-import-ledger-repository.ts` and `supabase/migrations/20261205000300_workspace_import_ledger.sql` | Import actor and target references use old organization/principal identity | Preserve exact source digest, idempotency, preview and audit guarantees with workspace/actor identity. |
| Frontend workspace | `frontend/App.tsx`, `frontend/workspace.ts`, `frontend/workspace-operations.ts` | Main collections are still read/written to browser `localStorage` | Load/save the agreed records through versioned APIs. Keep browser storage only as cache, backup or explicit migration source. |
| Frontend Planner | `frontend/PersonalPlanner.tsx` | Calls `/api/v1/personal-planner`; Vercel currently has no Fastify API route | Connect only after the correct backend and single-workspace storage contract is implemented. |

## 3. Refactor sequence

### Phase A — identity and API contracts

1. Introduce explicit types for `FounderWorkspaceContext`, `FounderActor` and actor kinds. A workspace ID is not an organization ID; an actor ID is not a principal ID.
2. Derive Founder workspace and Founder actor entirely from server configuration and verified deployment access. Reject client-supplied workspace or actor identifiers.
3. Refactor Fastify request context, authorization ports and application service contracts together. Keep approval self-review prevention, evidence, execution admission and consequential-action approval as domain invariants.
4. Keep old organization-context code only where required by an explicitly deferred legacy route; the current Founder routes must not depend on it.

### Phase B — transaction and database contract

1. Specify one database-enforced singleton Founder workspace and typed actor records. This is a single-instance model, not a tenant provisioning mechanism.
2. Design transaction-local workspace/actor context and least-privilege runtime grants. Do not accept caller-provided context GUCs or use `SET ROLE` as a substitute for request-level verification.
3. Define RLS or equivalent database enforcement using the fixed workspace context. Test missing context, mismatched context, invalid actor kind and cross-transaction leakage.
4. Keep existing legacy identity tables untouched. New application tables must not reference organizations, principal memberships, or enterprise role assignments.
5. Preserve atomic transactions, optimistic versions, append-only evidence, rollback behavior and idempotent commands.

### Phase C — repository/domain migration

1. Refactor project/task/Planner/approval/import/workforce repositories to use workspace and actor contracts.
2. Preserve the exact UI source data shapes and unknown fields until each field has an explicit mapping.
3. Keep product classification as the current Project `type=Product` unless a separate product lifecycle is confirmed.
4. Refactor Plans, Decisions, Notes and other current UI records as first-class persisted domains; do not claim the whole workspace is cloud-backed after only Planner works.
5. Add integration tests against a clean isolated PostgreSQL database; no tests may require the production database.

### Phase D — UI, Vercel and private runtime

1. The Vercel routing fix is complete for static delivery, but the current Vercel project deploys only Vite static files. The Fastify server is not deployed as an API.
2. Select a backend topology only after comparing a Vercel Serverless Function adapter with a separately hosted always-on Fastify service. The chosen topology must preserve the requested private HTTPS boundary and server-only database credentials.
3. Add and test the backend transport adapter only after the persistence architecture is ready. Do not connect Vercel to the existing membership-scoped schema.
4. Connect frontend collections to the real APIs, with version conflict handling and migration/backup UI.
5. Verify the private access policy from both approved devices and demonstrate denial from a non-approved device.
6. Stage Preview, run browser/API/database acceptance checks, then obtain Founder approval before assigning a Production domain or changing the Production Branch.

## 4. Required tests

- Founder actor and workspace context are injected server-side; forged browser identifiers are ignored/rejected.
- One singleton workspace exists; no additional workspace can be created through application APIs.
- No current application repository queries or foreign keys reference `organizations` or `principal_memberships`.
- All repositories fail closed when workspace/actor transaction context is absent.
- RLS/equivalent blocks a transaction with mismatched workspace context.
- Project/task/planner/decision/plan records preserve IDs, timestamps, relationships and unknown source fields across read/write round trips.
- Optimistic conflicts prevent a stale device from overwriting newer state.
- Approval payload snapshots and events remain immutable and actor-provenanced.
- Backup restore, import preview, duplicate detection, idempotent retry and rollback are tested.
- Vercel Preview tests static assets and API routes separately; a static 200 response is not considered backend readiness.

## 5. Safety boundary

This inventory authorizes no production migration, import, Vercel setting change, domain promotion, new secret or gateway configuration. Do not populate Vercel environment variables until the new schema, runtime role, Founder actor mapping and backend topology have been implemented and verified.
