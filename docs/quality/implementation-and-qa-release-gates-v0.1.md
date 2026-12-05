# Company OS implementation and QA release gates v0.1

- Date: 2026-12-05
- Branch: `dev`
- Baseline: `60fda8790898e909424b5dc50437b775fbfdde2f`
- Status: release-gate plan; this document does not claim production readiness.

## Release rule

A capability is complete only when its implementation, authorization boundary, failure behavior, automated tests, and operational evidence are all present. A passing CI run validates only the checks actually executed; isolated PostgreSQL proofs do not prove the live Supabase project is configured or deployed.

## Verified baseline

The baseline CI run #329 passed:
- Type-check and React production build.
- Domain and HTTP API tests.
- Chromium browser interaction and accessibility tests.
- PostgreSQL principal/tenant proof.
- Isolated production work-management, approval, import-ledger, worker-instance, authorization-transaction, and tenant-transaction proofs.

The repository currently has durable work-management, approval, and import-ledger foundations. Import writes remain disabled.

## Workstream gates

| Workstream | Implemented foundation | Required before calling it complete |
|---|---|---|
| Founder workspace | React workspace, local projects/tasks/people, cloud account panel, approval inbox | End-to-end CEO journeys; mobile/responsive checks; keyboard and screen-reader review; empty/loading/error/recovery states; cross-browser regression |
| Organization and identity | Organization-scoped membership, role and permission foundations; tenant transaction helper | Live Supabase sign-in/session verification; membership lifecycle; token refresh/revocation; negative authorization matrix; tenant isolation under concurrent requests |
| Work management | Tenant-scoped projects/tasks, optimistic versions, lifecycle rules, acceptance criteria | Full UI-to-API CRUD journeys; race/conflict tests; project archive/task dependency behavior; audit history; pagination boundary tests |
| Approval | Immutable payload snapshots, append-only events, versioned state machine, human-only decision boundary, CEO inbox | Independent reviewer policy; approval expiry/revocation races; permission-change races; consume only within the import transaction; end-to-end request/approve/reject/revoke/expire/consume tests |
| Workspace import | Read-only preview model, source fingerprints, reviewed decision binding, tenant-scoped append-only ledger, unknown-COMMIT reconciliation read path | Server-generated preview; explicit principal/owner mapping; immutable approved-snapshot verifier; commit-time target locks and version checks; atomic target + ledger + approval consumption; replay/conflict/unknown-COMMIT tests; no browser-trusted preview |
| AI runtime and managers | Product architecture and planned manager/specialist roles | Server-side Gemini provider adapter; secret/config validation; model timeout/retry/budget controls; durable manager jobs; bounded delegation; cancellation; evidence collection; no self-approval; adversarial tool-permission tests |
| Knowledge Factory | Product architecture and hybrid-source direction | Connector contracts; ingestion and provenance; chunking/indexing; retrieval evaluation; source ACL propagation; incremental refresh/deletion; freshness and citation checks; prompt-injection isolation |
| Persistent memory | Requirements and product direction | Organization/project/user scopes; consent and retention policy; conflict resolution; source provenance; retrieval tests; correction/forget workflow; tenant-isolation and leakage tests |
| Reliability and operations | Transaction helper, versioning, durable approval and import ledger foundations | Structured logs/traces/metrics; health/readiness endpoints; retry/dead-letter policy; backup/restore drills; migration rollback plan; rate limits; incident runbooks; dependency/security scans |
| Product QA | CI type/build/domain/API/browser/DB checks | Full acceptance suite, accessibility audit, visual regression, performance budgets, browser/device matrix, security review, UAT checklist and signed release evidence |

## Import writer: non-negotiable transaction contract

The writer must use one checked-out tenant-scoped PostgreSQL client for all database work. It must:
1. Load and lock the approval request and immutable snapshot by authenticated organization and request ID.
2. Require the exact action type and target, canonical snapshot and payload hashes, approved state, unexpired approval, and a human approver different from the requester.
3. Re-derive source fingerprints from the approved snapshot; never accept a later browser payload as the source of truth.
4. Lock every reused project/task target and compare its current version with the version approved in the snapshot.
5. Resolve local owner/manager labels to active organization principal UUIDs through an explicit, reviewed mapping. Never guess a principal from a display name or silently substitute the caller.
6. Validate all project/task field mappings against the production schema. Imported tasks start as drafts; unsupported local-only fields remain in the source snapshot and are not silently converted into cloud behavior.
7. Enforce project-before-task dependencies and tenant-scoped foreign keys.
8. Insert each created/reused/skipped outcome into the immutable import ledger in the same transaction as target writes.
9. Consume the exact approval and append its transition event in that same transaction.
10. Treat unique conflicts and unknown COMMIT outcomes as reconciliation cases. Never blindly replay a create.

If any check fails, roll back the whole transaction. No partial import is acceptable.

## Required QA suites

### Security and tenant isolation
- Anonymous, authenticated non-member, ordinary member, manager, specialist, runtime worker, and Founder permission matrix.
- Cross-tenant read/write attempts for every resource and every identifier-bearing route.
- Request-body organization/principal spoofing.
- RLS enabled and forced; direct browser-role writes denied.
- Approval requester self-approval denied; agent cannot decide or consume.
- Stored snapshot, event, and ledger mutation denied.
- Secret values absent from browser bundles, logs, and error responses.

### Concurrency and recovery
- Two concurrent approvals against one expected version.
- Two imports racing on the same source identity or idempotency key.
- Reused target updated after preview but before commit.
- Approval expires or is revoked during a commit attempt.
- Connection loss before, during, and after COMMIT.
- Reconciliation after unknown COMMIT returns the prior durable outcome or a conflict; never creates a duplicate.
- Retry, timeout, cancellation, and partial dependency failures.

### Browser and accessibility
- Founder happy path and every empty/loading/error state.
- Keyboard-only navigation, focus order/return, dialogs, accessible names and status announcements.
- Narrow mobile viewport, tablet and desktop layouts.
- No misleading success state when a provider action has not executed.
- Visual regression for CEO dashboard, project/task screens, approval inbox and import review.

### Release acceptance
A release candidate is not production-ready until all applicable suites pass against a deployed staging environment using real authentication and a non-production Supabase project, followed by explicit human approval for production migration/deployment. CI against isolated PostgreSQL remains necessary but is not a substitute for staging verification.

## Current blockers and safeguards

- The source workspace uses free-form owner/manager labels, while cloud projects/tasks require organization principal UUIDs. An explicit reviewed mapping flow is required before import writes can be enabled.
- Cloud inventory versions in a client preview are evidence for review, not a lock. Commit-time row locks and revalidation are mandatory.
- The import ledger reconciliation repository is read-only. There is not yet an atomic import writer.
- Live Supabase credentials/connection and deployment have not been verified. No live migration has been applied.
- A Gemini Pro consumer subscription does not establish server-side Gemini API credentials or runtime quota. Runtime integration remains unconfigured.
- AI manager execution, Knowledge Factory ingestion, and persistent memory are not yet complete.

## Definition of done

Each workstream must have: implementation merged to the working branch, domain/API/browser/DB tests appropriate to its risk, security negative tests, documented operational behavior, and a passing CI run. Staging verification and production approval are separate release gates. No feature may be marked complete based solely on UI appearance or a mocked browser test.
