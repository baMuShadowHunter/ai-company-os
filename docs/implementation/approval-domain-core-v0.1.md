# Approval domain core v0.1 — implementation record

- Date: 2026-12-03
- Status: Source and tests committed; CI verified successfully
- Branch: `dev`
- Scope: pure immutable approval lifecycle domain module
- Source: `src/domain/approval.ts`
- Tests: `test/approval.test.mjs`
- Related: `docs/architecture/identity-and-authorization-implementation-contract-v1.md`, `docs/architecture/state-machines-v1.md`, `docs/architecture/domain-state-transition-and-concurrency-test-contract-v1.md`

## 1. What exists

The approval domain core implements these states:
- draft
- requested
- approved
- rejected
- changes_requested
- expired
- revoked
- consumed

Commands:
- request
- decide
- consume
- revoke
- expire

Invariants enforced by the pure transition function:
- Draft approval creation requires an ID, organization, requester and valid creation timestamp.
- Only the recorded requester can submit the request.
- Request binds an action type, exact target, payload hash, policy version and future expiry.
- The requester cannot decide their own request.
- Decision identity is derived from the trusted transition context.
- Rejection and requested changes require a reason; requested changes also require actionable findings.
- Decision payload hash is copied from the immutable request.
- Decisions cannot be changed after the request leaves Requested.
- Expiry cannot be decided or consumed after its deadline.
- Revoke is only available while a request/approval is active and requires a reason.
- Expiry transition is only valid at or after the deadline.
- Consumption requires exact action type, target and payload hash.
- Consumption is single-use; duplicate consumption is rejected.
- Unknown commands, malformed context and malformed decision values fail closed.
- Accepted transitions increment the aggregate version and emit an attributable event value.

## 2. Important execution semantics

The `consume` transition records that the broker has confirmed the exact approved provider action. It must not be called merely because a worker requested the action or because the broker started an HTTP request.

If the provider result is ambiguous, the ExternalAction ledger must enter reconciliation. Only after reconciliation proves the approved action occurred should the approval be marked consumed. If the provider proves the action did not occur, the broker must re-check current grant, expiry, policy and idempotency before any retry.

The payload hash is supplied to this pure domain function by the application. The application must canonicalize the action payload and compute the hash consistently. This module does not choose the canonical serialization format or hash algorithm.

## 3. What this code does not do

It does not:
- authenticate requester, approver or broker identities;
- prove the approver is an eligible human or has the required permission/quorum;
- authorize organization membership, resource grants or delegation;
- canonicalize action payloads or calculate cryptographic hashes;
- persist immutable payload snapshots or prevent database-level mutation;
- persist approval events/audit/outbox records;
- execute provider actions or prove a provider action occurred;
- provide idempotency or provider timeout reconciliation;
- enforce database concurrency or transaction boundaries.

The application and broker must enforce these controls. In particular, a model or worker must not be allowed to call `consume` directly.

## 4. Verification evidence

GitHub Actions run #21 completed successfully for source/test commit `010fe86923cf16c352f57eba5bd18d5a7dce6722`:
- Node.js 26.14.0 setup passed.
- TypeScript 7.0.2 strict type-check passed.
- All 49 combined task and approval tests passed; 0 failed.
- Approval module contributes 22 test cases.

The workflow run is available at:
https://github.com/baMuShadowHunter/ai-company-os/actions/runs/47082396835

## 5. Remaining semantic and security decisions

1. Exact approver eligibility, human-only restriction, role scope and quorum remain policy-service decisions.
2. Exact canonical payload serialization and digest algorithm remain to be specified.
3. The payload snapshot must be immutable and retrievable for audit; storing only a hash is insufficient for human review.
4. Approval expiry and revocation must be checked immediately before provider dispatch, not only when the request is created.
5. Provider success/timeout reconciliation belongs to ExternalAction, not ApprovalRequest.
6. The first slice assumes one-time consumption. Any multi-step or reusable approval policy requires an explicit product decision and a different model.
7. The product must define emergency revocation and break-glass policy separately.

## 6. Next gate

Implement the ExecutionAttempt domain lifecycle and then connect Task, ApprovalRequest, ExecutionAttempt and ExternalAction through application commands. Only after those pure state machines are covered should PostgreSQL persistence be added. Real database tests must then prove version compare-and-swap, claim/lease/fencing, approval immutability, transactional audit/outbox and tenant isolation.
