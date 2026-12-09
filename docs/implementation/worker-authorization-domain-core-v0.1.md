# Worker tool-action authorization core v0.1 — experimental policy evaluator

- Date: 2026-12-03
- Status: Experimental pure TypeScript evaluator; verified by GitHub Actions run #117; not production-approved
- Branch: `dev`
- Source: `src/domain/worker-authorization.ts`
- Tests: `test/worker-authorization.test.mjs`
- Related: identity/authorization contract, authorization matrix, WorkerInstance domain core, credential protocol comparison, approval domain core, outbox/idempotency contract

## 1. Purpose and boundary

This is a pure deny-by-default policy evaluator for one worker-originated tool action. It does not authenticate a person or worker, load records, persist a policy decision, reserve budget, consume an approval, or execute an external action.

The application/broker must first authenticate the worker credential and load canonical, current snapshots from trusted repositories. The evaluator then checks whether those snapshots jointly permit the requested action.

It is not a replacement for database constraints, authorization at API ingress, RLS, or the external-action broker.

## 2. Evaluation sequence

1. Validate request, policy, time, budget and snapshot shape.
2. Derive the acting AgentIdentity from the canonical ExecutionAttempt; the request body cannot choose its actor.
3. Require an active AgentIdentity in the same organization.
4. Require current active organization membership.
5. Validate WorkerCredential → WorkerInstance → ExecutionAttempt → generation binding, exact tool-broker audience, credential revocation/expiry, active runtime state and current attempt lease.
6. Require the immutable attempt manifest to contain the exact action, resource type, resource ID and environment.
7. Require a current direct resource grant, or a complete valid delegation chain rooted in that grant.
8. Ensure budget spent + reserved + requested does not exceed the narrowest grant/delegation cost ceiling.
9. If policy requires human approval, validate an approved, unrevoked, unconsumed decision bound to the exact action, resource, environment, canonical payload hash and current policy version. The approver must be a distinct active human member with an exact-scope `approval.decide` grant.
10. Return a structured allow/deny decision with actor, worker, attempt generation, matched grant, delegation IDs, approval ID and policy version for the caller to persist as evidence.

## 3. Delegation invariants

- A direct grant must explicitly allow delegation before any delegation is accepted.
- The first delegation's delegator must be the direct grant holder.
- Every next delegation must name the previous delegatee as delegator and the previous delegation as parent.
- The final delegatee must equal the AgentIdentity assigned to the ExecutionAttempt.
- Each link preserves exact permission, resource type, resource ID and environment.
- A child delegation cannot start before its parent grant/delegation, expire after its parent, or increase the parent's cost ceiling.
- Subdelegation requires the previous delegation's explicit `canSubdelegate` permission.
- Cycles and repeated delegation IDs are rejected.
- Maximum delegation depth is an explicit policy input; it is not silently hard-coded.

## 4. Approval invariants

- Approval is separate from permission grant: approval cannot create missing authority.
- Approval must match organization, permission, target, environment, canonical payload hash and current policy version.
- Approval must be approved, not expired, revoked or consumed.
- Requester and approver must differ; the acting AgentIdentity and approver must differ.
- Approver must be an active HumanUser, active organization member, and hold an exact-scope `approval.decide` grant.
- The evaluator only checks `consumedAt` in the loaded snapshot. The broker must atomically consume the approval in the same transaction that records the external action intent/outbox event; otherwise concurrent requests could both observe an unconsumed approval.

## 5. Scope and safety choices

- Resource scope is exact-match only. There is no implicit organization/project/repository parent-child inheritance.
- Agent identity is derived from the attempt snapshot, not model-supplied fields.
- WorkerInstance is not a Principal and is not granted organization membership.
- Worker credential validity is necessary but not sufficient; current membership, grant, delegation, manifest, budget and approval are independently evaluated.
- Unknown/malformed input returns deny.
- The function returns a decision; it does not itself perform or authorize a side effect outside this pure evaluation.

Exact matching is intentionally restrictive until a separate resource hierarchy contract and adversarial tests prove any inheritance rules.

## 6. Test coverage authored

Tests cover direct grants, actor status, membership revocation, exact resource/environment, grant expiry/revocation, manifest mismatch, credential revocation, budget ceiling, single- and multi-hop delegation, delegation scope/expiry/cost widening, subdelegation, delegation revocation, approval requirement, payload mismatch, approver eligibility, self-approval, policy-version mismatch, consumed approvals and malformed input.

GitHub Actions run #117 completed successfully for source/test commit `96714785360a704804f243a670e40007ce6a285b`. Strict TypeScript checking and all 142 unit/domain tests passed. The same run passed the PostgreSQL principal/tenant proof, WorkerInstance alternative-model proof and all six live PostgreSQL transaction-helper integration tests.

Workflow: https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47093203709

## 7. Persistence proof follow-up

A separate PostgreSQL transaction proof now exists at `docs/implementation/authorization-transaction-proof-v0.1.md`. GitHub Actions run #128 verified atomic approval consumption, budget reservation, action-intent creation and outbox insertion, including concurrent approval, budget and idempotency races. That SQL proof currently supports direct exact-scope grants only; it does not yet lock/revalidate delegation rows. The pure evaluator's delegation support must not be treated as production-ready until the database transaction also rechecks the complete delegation chain.

## 8. What remains outside this prototype

- Principal authentication, membership/grant/delegation repository reads and trusted snapshot construction.
- Role definitions, role inheritance, resource hierarchy and cross-project sharing semantics.
- SQL transaction that locks budget and approval rows, consumes approval, records policy decision and inserts outbox action intent atomically.
- RLS and cross-tenant integration tests for this evaluator's repository adapter.
- Runtime credential cryptographic verification and anti-replay proof-of-possession.
- Tool-broker HTTP/gRPC API, provider adapters, external action reconciliation and audit persistence.
- Human approval UI and notification flow.

## 9. Next implementation gate

1. Pass strict type-check and all authorization unit tests.
2. Add property/model tests for arbitrary delegation chains and time-window boundaries.
3. Add database-backed concurrent tests proving budget reservation and approval consumption are atomic.
4. Add negative tests for cross-tenant snapshot substitution and stale grant/membership revocation.
5. Wire the evaluator only behind the authenticated broker boundary.
6. Do not claim production authorization until the real repository, transaction, RLS and broker tests exist.

This is an experimental policy core, not a production authorization service.
