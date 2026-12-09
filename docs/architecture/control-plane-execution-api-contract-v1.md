# Control-plane and execution API contracts v1

- Date: 2026-12-03
- Status: Proposed protocol contract; transport and concrete schema remain open
- Related: domain-model-v1.md, state-machines-v1.md, execution-runtime-contract-v1.md, authorization-matrix-v1.md, ADR 0001, ADR 0002, ADR 0003, ADR 0007

## 1. Design objective

Define a narrow, versioned protocol between the Company OS control plane and untrusted execution workers. The protocol must preserve the core trust rule:

The control plane owns business state, authorization, approvals, task ownership and external credentials. A worker receives one bounded attempt manifest and returns events/artifacts. It cannot choose its own identity, broaden its capabilities, update canonical task state arbitrarily, or call privileged external APIs directly.

This document is a logical contract, not a selected HTTP/gRPC transport or finalized OpenAPI schema.

## 2. Trust zones and components

| Component | Trust zone | Owns |
|---|---|---|
| CEO UI / API | Control plane | Human authentication, user commands, read models |
| Policy decision service | Control plane | Identity/scope checks, policy decisions and reason codes |
| Work manager / scheduler | Control plane | Task state, workflow state, dispatch and retry decisions |
| Credential broker | Privileged integration zone | Provider credentials, scoped token issuance and outbound action checks |
| Evidence service | Control plane / artifact boundary | Artifact metadata, hashes, provenance and retention |
| Runtime dispatcher | Boundary service | Attempt provisioning, manifest delivery, heartbeat and event intake |
| Execution worker | Untrusted execution zone | Running agent/tool process within one attempt |
| Agent graph runtime | Execution/orchestration zone | Planning, delegation and model/tool state; not canonical authority |
| Knowledge connector worker | Restricted integration zone | Source reads, ingestion and ACL sync under installation grants |

The coding worker must not have direct network access to the control-plane database, GitHub App private key, unrestricted provider credentials, approval tables or organization-wide knowledge store.

## 3. Control-plane to dispatcher commands

### CreateExecutionAttempt

Input (conceptual):
- protocol_version
- task_execution_id
- task_id
- organization_id (server-derived, never accepted from worker)
- requested_agent_identity
- attempt_generation
- attempt_id
- immutable_execution_manifest
- manifest_hash
- expires_at
- idempotency_key

Preconditions:
- task is assigned and eligible;
- current attempt generation is reserved atomically;
- delegation and capability ceiling are valid;
- required approvals for starting this type of work are present;
- budget and concurrency limits are reserved;
- repository/resource grants are active.

Response:
- accepted/rejected;
- dispatcher_job_id;
- accepted_manifest_hash;
- rejection_reason_code.

The dispatcher must reject duplicate idempotency keys with a stable response and must not silently replace a manifest.

### CancelExecutionAttempt

Input: attempt_id, generation, reason_code, request_id.

Cancellation is best-effort. It does not prove the process has stopped. The attempt remains fenced from side effects once cancellation/revocation is committed, even if the worker is still running.

### RevokeAttemptCapabilities

Input: attempt_id, generation, revoked_capability_ids, reason_code.

Revocation must be enforced at brokers and service boundaries. Merely sending a cancellation event to the worker is insufficient because the process may be partitioned or malicious.

## 4. Worker to control-plane events

All events carry:
- protocol_version
- event_id (globally unique)
- attempt_id
- task_execution_id
- generation
- worker_id (issued by dispatcher)
- event_sequence (monotonic per attempt)
- occurred_at (worker time, untrusted)
- received_at (control-plane time, authoritative)
- event_type
- payload_hash
- correlation_id / trace_id

Control plane must authenticate the worker channel and bind it to the issued attempt. Worker-supplied organization_id, principal identity, role, approval state or capability grants are not authoritative.

Supported event classes:

| Event | Purpose | Canonical handling |
|---|---|---|
| AttemptStarted | Worker confirms process start | Record receipt; verify current generation |
| Heartbeat | Liveness and progress hint | Update lease only for current generation |
| ProgressReported | Human-readable progress | Store as untrusted claim |
| PlanProposed | Agent plan/delegation proposal | Policy-check before creating durable delegation |
| ToolRequested | Request a tool operation | Re-authorize through broker; never execute solely from worker assertion |
| ArtifactUploaded | Report an output artifact | Verify storage, hash, size, type and provenance |
| CheckCompleted | Report command/test outcome | Verify execution receipt and capture exit status |
| ApprovalRequired | Request human approval | Create immutable approval request through governance service |
| AttemptCompleted | Worker reports finished | Move to review only after evidence and state validation |
| AttemptFailed | Worker reports failure | Apply retry policy and persist failure reason |
| AttemptCancelled | Worker acknowledges cancellation | Record acknowledgement; does not substitute for fencing |

Events are at-least-once. Deduplicate by event_id and enforce per-attempt sequence handling. Out-of-order events must not roll state backwards.

## 5. Attempt manifest

Manifest is immutable and attempt-scoped. Suggested fields:

- manifest_version
- attempt_id, task_execution_id, generation
- agent_identity_id and assigned role/skill profile version
- task description and acceptance criteria snapshot
- allowed repository/resource identifiers
- checkout base commit and target branch policy
- workspace policy and immutable runtime image digest
- tool allowlist with per-tool operation/resource scopes
- credential broker audience and permitted capability IDs (not raw tokens)
- network egress policy
- CPU, memory, process, disk and wall-clock limits
- data classification and allowed knowledge scopes
- artifact output allowlist and maximum sizes
- policy version, issued_at, expires_at, manifest_hash

The manifest must not contain:
- GitHub App private key;
- long-lived PAT or provider refresh token;
- broad database credential;
- CEO session cookie;
- secrets copied from unrelated projects;
- an unbounded “all repositories” permission.

A worker cannot edit or renew its own manifest. Renewals and capability changes are new control-plane decisions with audit records.

## 6. Tool request and credential broker protocol

A worker tool request contains:
- attempt_id and generation;
- manifest capability ID;
- tool name and operation;
- target resource identifier;
- canonical request payload/hash;
- idempotency key;
- expected target version where supported.

Broker sequence:
1. Authenticate worker and bind it to attempt.
2. Check attempt generation is current and lease is valid.
3. Load immutable manifest and capability.
4. Re-check current resource grant, principal delegation and policy.
5. Check any required human approval is valid for this exact payload hash and target.
6. Enforce rate, budget, data classification and environment limits.
7. Issue the narrow provider token or execute the provider call inside the broker.
8. Record request and response receipt, redacting secrets.
9. Reconcile uncertain provider outcomes before retrying.

Workers must not receive a GitHub token with broader repository/permission scope than the operation needs. For especially sensitive actions, the broker should perform the operation itself and return a receipt, rather than disclose a token to the worker.

## 7. Approval protocol

Approval is not a worker event that changes authority. The worker may propose an action and request approval; the governance service creates an ApprovalRequest.

ApprovalRequest binds:
- requester and approver-eligible scope;
- action type;
- exact target (repository, branch, commit, environment, resource);
- canonical payload hash;
- risk class;
- policy version;
- expiry;
- required separation-of-duties constraints.

ApprovalDecision binds the same payload hash and target. Any change to payload, target, commit, branch or environment invalidates approval and requires a new request.

The broker revalidates approval at execution time. A previously approved action is denied if the underlying grant was revoked, attempt generation changed, approval expired or policy now prohibits the action.

## 8. Evidence and artifact protocol

Artifacts are uploaded to an attempt-scoped staging area using short-lived upload authorization. The worker cannot write arbitrary object-store paths or overwrite finalized artifacts.

For each artifact, record:
- artifact_id and attempt_id/generation;
- content hash and byte length;
- declared media type plus server-detected type;
- artifact kind (diff, log, test output, screenshot, report, build output);
- producer worker and agent identity;
- repository/base/head commit where relevant;
- command/check identifier and exit code where relevant;
- runtime image digest and policy version;
- timestamps and redaction status.

The evidence service verifies hash, size, allowed type, ownership, generation and malware/content policy before making the artifact available to reviewers. Evidence is immutable after finalization; a new version is a new artifact.

A worker's “tests passed” event is not sufficient. A check result must link to a captured process receipt, command, exit status and relevant output artifact.

## 9. Lease, fencing and recovery

- The control plane owns generation and lease state.
- Worker heartbeat is a liveness signal, not proof that the worker is safe or dead.
- Lease renewal is accepted only for the current generation and valid attempt.
- Expired lease allows recovery to begin; it does not prove the old process stopped.
- Reclaim increments generation atomically and fences the old attempt.
- Broker checks generation immediately before each external side effect.
- A stale worker may upload diagnostic artifacts into a quarantined area, but cannot mutate task state or trigger external actions.
- External actions with uncertain outcomes use idempotency keys and reconciliation, not blind retries.

## 10. Failure semantics

| Failure | Required behavior |
|---|---|
| Dispatcher unavailable | Keep durable attempt queued; retry with backoff |
| Worker process crash | Expire/recover attempt; increment generation before reassignment |
| Worker network partition | Stop accepting stale generation side effects; reclaim after policy timeout |
| Duplicate event | Idempotent acknowledgement; no duplicate state transition |
| Out-of-order event | Reject or quarantine; never regress canonical state |
| Manifest expired | Deny new tool calls; request control-plane renewal |
| Resource grant revoked | Broker denies immediately; cancel worker as best effort |
| Approval payload changed | Require new approval |
| Upload hash mismatch | Reject artifact and record security event |
| Provider timeout after write | Reconcile target state before retry |
| Control-plane DB unavailable | No new authority decisions or external side effects; fail closed |
| Worker sends forged organization/user | Ignore supplied identity; use authenticated attempt binding |

## 11. Versioning and compatibility

- Version protocol messages independently from workflow definitions and agent graph state.
- Include explicit schema version on every command/event/manifest.
- Reject unsupported major versions.
- Additive fields may be backward-compatible only if consumers ignore unknown fields safely.
- Keep compatibility tests for current and previous worker protocol version during rolling upgrades.
- Persist manifest and runtime image digests so historical evidence is interpretable.
- Workflow upgrades must not mutate in-flight attempt manifests.

## 12. Acceptance tests

- Worker cannot access control-plane DB or credential vault.
- Worker cannot change its own organization, identity, generation or manifest.
- Duplicate/out-of-order event delivery is idempotent and monotonic.
- Old generation cannot heartbeat, change task state, invoke broker or publish PR.
- Revoked repository grant blocks broker call even if worker still holds an old process.
- Approval bound to one PR head/commit cannot approve a changed head.
- Token scope is restricted to exact repository and permission subset.
- Raw secrets never appear in worker events, logs, evidence or prompts.
- Artifact hash mismatch and oversized upload are rejected.
- Cancellation plus partition cannot bypass fencing.
- Provider timeout triggers reconciliation before retry.
- Worker restart and control-plane restart recover from persisted state.
- A human can inspect the exact manifest, tool calls, approvals and evidence for a completed attempt.

## 13. Transport and implementation decisions still open

- HTTP callbacks/polling vs gRPC streaming vs message broker.
- Whether a worker can maintain outbound-only connections (preferred for reducing inbound exposure).
- Artifact store and upload protocol.
- Event bus/outbox implementation.
- Runtime adapter(s): OpenHands Agent Server, Claude Code adapter, or a smaller first adapter.
- Whether agent graph runs inside worker process or a separate orchestration service.
- Concrete timeout, heartbeat, retry and retention values based on measured workloads.

Do not choose transport before a prototype demonstrates event ordering, reconnect behavior, backpressure, credential boundary and operational simplicity.
