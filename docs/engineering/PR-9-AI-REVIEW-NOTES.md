# PR #9 — AI-Assisted Independent Review Notes

**Review date:** 2026-12-06  
**Repository:** `baMuShadowHunter/ai-company-os`  
**PR:** [#9 — Add atomic CEO approval for high-risk task readiness](https://github.com/baMuShadowHunter/ai-company-os/pull/9)  
**Reviewed head:** `532e59a9fb4d398536f2738e751575b767f1a189`  
**Scope:** Read-only inspection of PR metadata, changed-file inventory, approval service/domain code, PostgreSQL approval/task repositories, authorization migration, HTTP composition and integration-test excerpts. This is AI-assisted review evidence, not a substitute for an independent human reviewer or target-environment security assessment.

## Verified repository/CI state

- PR #9 is open, draft, unmerged and GitHub reports `mergeable=true`. Mergeable is not approval.
- Current PR head returned by GitHub: `532e59a9fb4d398536f2738e751575b767f1a189`.
- CI #47638576853 is completed/successful for the current PR head.
- Earlier corrected commit `0660edbb64a284b34c83f8332a32b9274624e2af` also has successful runs #47638025801 and #47638574782.
- Current review queries returned zero submitted reviews and zero inline review threads.
- No code was changed, no review was submitted to GitHub, and no merge/deployment/production write occurred.

## Finding 1 — Readiness-request creation is not serialized with task edits

**Provisional severity:** Medium (consistency/availability; no direct unauthorized readiness transition established).  
**Status:** Needs targeted concurrency test and fix/rebuttal before merge.

### Evidence inspected

1. `TaskReadinessApprovalService.request` reads the task with `tasks.get`, checks owner/version/state, then reads plan provenance in separate repository calls before calling `approvals.createRequest`.
2. `PostgresApprovalRepository.createRequested` serializes concurrent readiness-request submissions with a task-scoped advisory transaction lock and checks for an existing active request. It does not, in the inspected path, lock/re-read the task row or revalidate that the task still has the exact version and provenance represented by the snapshot before inserting the approval request.
3. `TaskService.transition` reads the task, checks `readinessApprovalState === "requested"` for `revise_draft`, then separately calls repository update.
4. `PostgresTaskRepository.update` uses optimistic `WHERE ... version=$3`, but the inspected SQL does not itself reject a pending readiness approval or acquire the same task-scoped advisory lock used by request creation.

### Race scenario

- An owner begins a task revision and reads the task while no readiness request exists.
- A manager/owner concurrently creates a readiness request from the same pre-update task snapshot; the request transaction takes the advisory lock but does not lock/revalidate the task row.
- The revision transaction and request transaction can interleave such that both persist: the task is revised while a pending request still contains the previous snapshot, or the request is created from a snapshot that became stale before insertion.
- CEO approval later correctly fails the expected-version/current-snapshot check, so the stale snapshot should not move the task to Ready. However, the request may remain pending and the service blocks subsequent draft revisions while a request is pending, leaving the task blocked until the request is resolved or expires.

This is a race inferred from the inspected transaction boundaries; it has not been reproduced against a running database in this review.

### Recommended correction

Use one consistent serialization boundary for both task revision and readiness-request creation. Within the request transaction, lock the task row and relevant criteria/provenance, recompute/validate the exact snapshot/version, and only then insert the request. Ensure the task-revision transaction obtains the same lock and checks for a live pending request inside the transaction before changing task fields/criteria. Preserve tenant scoping and lock ordering. Do not rely only on service-layer pre-reads.

### Required regression tests

- Concurrent revision vs readiness request: force both interleavings and prove exactly one operation commits.
- If request commits first, revision must fail with `approval_pending`.
- If revision commits first, request must fail with `version_conflict` and create no approval row/event.
- No stale pending request can be created; no task revision can mutate a snapshot after request creation.
- Retry/replay of the same request remains idempotent and cross-tenant attempts remain isolated.

## Finding 2 — Duplicate implementation-status sentence in architecture document

**Severity:** Low (documentation correctness).  
**File:** `docs/architecture/high-risk-plan-task-approval.md`

The implementation-status paragraph repeats the sentences stating that the feature is opt-in and that no production configuration/live write/deployment has occurred. Remove the duplicate and update the status to include the current PR head CI run #47638576853. This does not change runtime behavior.

## Positive controls observed (not exhaustive proof)

- Readiness approval is bound to a canonical snapshot and payload hash.
- The approval transition locks the request row and applies task readiness within the same tenant transaction.
- The approval path checks a narrow database authorization helper for an active human executive with `approval.decide`.
- The task applier re-locks the task, re-reads acceptance criteria and provenance, recomputes the binding and compares both hash and snapshot before moving Draft → Ready.
- The Ready transition does not assign a specialist or start execution.
- Runtime feature enablement is gated on server-side policy-version and TTL configuration.

## Review disposition

**Do not mark independently reviewed or merge-ready yet.** Resolve or explicitly rebut Finding 1 with transaction-level evidence and regression tests; clean up Finding 2; then request a separate human review. CI success remains necessary but does not replace these steps.
