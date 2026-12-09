# Execution runtime contract v1 — proposed requirements

- Date: 2026-12-03
- Status: Proposed contract; not implemented or security-certified
- Related: ADR 0001, ADR 0002, ADR 0003, state-machines-v1.md, threat-model-v1

## 1. Purpose and boundary

The execution runtime runs agent-generated commands, repository tools and untrusted project code. It is not the Company OS control plane and must not own company policy, approvals, identity, canonical task state or broad external credentials.

The control plane admits work and issues a scoped execution grant. The runtime executes one task attempt in an isolated workspace. A trusted broker mediates consequential external actions. The evidence service stores immutable outputs and test receipts. These are separate responsibilities even if the first deployment runs them on one host.

## 2. First supported workload

The first workload is a coding task against an existing GitHub repository:

1. CEO or authorized human creates a task with acceptance criteria and an approved repository grant.
2. Control plane pins the repository, base commit, task scope, runtime image digest and policy version.
3. Scheduler claims one execution attempt and assigns a monotonically increasing generation.
4. Runtime creates a task-attempt-specific workspace/worktree from the pinned base commit.
5. Coding agent investigates and edits only that workspace.
6. Agent submits changes and evidence; it does not mark the task completed.
7. Independent checks and review inspect the diff, tests, changed files and policy violations.
8. Broker may publish a branch or draft PR if the task grant permits it.
9. Merge, release, deployment, permission expansion and other high-impact actions require a separate human approval bound to an immutable payload.
10. Control plane reports actual outcomes and evidence to the CEO.

## 3. Trust boundaries

| Component | Owns | Must not receive |
|---|---|---|
| Control plane | Identity, policy, task state, approvals, audit, budgets | Arbitrary agent shell execution |
| Scheduler/worker broker | Claim, renew, fence, dispatch and runtime lifecycle | Broad user credentials |
| Execution runtime | Agent process and task workspace | Control-plane DB credentials, GitHub App private key, founder PAT |
| Credential/action broker | Short-lived scoped credentials and external side effects | Authority broader than approved task/action |
| Evidence store | Immutable logs, diffs, test receipts and artifacts | Unredacted long-lived secrets |
| CEO dashboard | Human review, approvals and reports | Direct ability for model output to bypass policy |

## 4. Runtime admission contract

Every attempt must be admitted with a signed or server-authenticated immutable execution manifest containing:

- organization_id, task_id, task_execution_id, attempt_id;
- worker/runtime identity and current fencing generation;
- repository identity and approved repository grant ID;
- pinned base commit SHA and permitted target branch policy;
- task-specific workspace identity;
- runtime image digest, agent adapter/version and policy version;
- resource budget and wall-clock deadline;
- permitted tools and external action capabilities;
- credential broker audience/scope and expiry, if any;
- required evidence and test policy.

The runtime must reject missing, expired, mismatched or replayed manifests. The agent cannot expand its own permissions by editing task text, tool arguments, environment variables or local configuration.

## 5. Isolation baseline

The following are requirements, not claims about OpenHands or Docker defaults:

- Dedicated nonzero UID/GID; never run an untrusted agent as host root.
- Drop all Linux capabilities and set no-new-privileges.
- Apply a reviewed seccomp profile and AppArmor/SELinux policy where supported.
- Read-only root filesystem where compatible; writable locations are explicit tmpfs or task workspace mounts.
- Mount only the task-attempt workspace and explicitly required artifact/input paths.
- No Docker/container runtime socket, host home directory, control-plane source, database socket, SSH agent socket or unrelated project mounts.
- Mandatory CPU, memory, PID, disk, file-descriptor and wall-clock limits.
- Default-deny network egress; permit only explicit destinations through a policy-enforcing proxy or broker.
- Block cloud metadata services, host management endpoints, internal control-plane/database networks and other workers.
- Pin image digest and record kernel/runtime/policy metadata for each attempt.
- Use a separate runtime per attempt initially; workspace reuse requires explicit proof that the previous writer is contained and fenced.

A container alone is not a complete security boundary. Deployment must validate host kernel, daemon privileges, runtime configuration, network controls and filesystem mounts.

## 6. Credential and external action contract

- The GitHub App private key remains in a trusted server-side credential broker.
- Repository grants are human-authorized and stored in canonical control-plane records.
- Mint short-lived installation tokens limited to the exact repository set and minimum permission subset.
- Prefer broker-mediated Git operations or narrowly scoped ephemeral credentials over long-lived environment secrets.
- If a token must enter the runtime, it must be attempt-bound, short-lived, minimally scoped, redacted from logs/traces/artifacts and never written into agent memory or prompts.
- Revocation of the repository grant prevents future broker actions even if a runtime remains alive.
- The worker must not directly perform merge, release, deploy or permission changes.
- Before every consequential action, broker validates task status, attempt ID, fencing generation, repository grant, action scope, idempotency key and required approval.
- An approval is bound to canonical action payload hash, repository, branch, commit and target. Any material change requires a new approval.
- Ambiguous provider outcomes enter reconciliation; never blindly retry a possibly completed side effect.

## 7. Workspace and artifact contract

- Workspace starts from a pinned commit and is unique to the attempt.
- A stale attempt cannot share a writable workspace with its successor.
- Runtime may write only to its task workspace and designated output area.
- Before publication, trusted code validates repository identity, branch, base SHA, diff size, file paths, symlinks, binary files, generated artifacts and forbidden paths.
- Evidence bundle records command, tool/version, exit code, start/end time, stdout/stderr references, test result and source commit.
- Secrets are redacted before durable log/artifact storage.
- Final evidence is immutable; corrections create a new attempt/evidence revision.
- Cleanup is a separate retryable lifecycle. Cleanup failure is visible and does not silently erase evidence.

## 8. Lease and fencing contract

- Claim occurs transactionally and increments generation.
- Persist only a hash of the opaque claim token.
- Renewal and state changes compare task, attempt, owner, token hash and current generation.
- Database time controls expiry.
- Expiry makes recovery eligible; it does not prove process death.
- Reassignment fences the old generation before a successor can publish or mutate control-plane state.
- All external side effects pass through the broker, which checks the current generation immediately before dispatch.
- Workspace ownership/containment is verified independently from database lease expiry.
- Every claim, renewal, reclaim, fence, cancellation, broker action and cleanup transition is audited.

## 9. Minimum acceptance test matrix

| Area | Test | Required outcome |
|---|---|---|
| Identity | Runtime starts with UID 0 | Admission fails |
| Capabilities | Inspect live container capabilities | No capabilities |
| Privilege | Attempt privilege escalation | Denied |
| Filesystem | Read host home/control-plane paths | Not mounted/reachable |
| Workspace | Attempt cross-attempt path access | Denied |
| Network | Access metadata/internal services | Denied |
| Egress | Access unapproved destination | Denied |
| Resources | Exceed CPU/memory/PID/disk/time quota | Runtime is bounded and audited |
| Secrets | Inspect env/logs/traces/artifacts | No long-lived or unrelated secret exposure |
| Revocation | Revoke repo grant during active run | New broker actions denied |
| Fencing | Old generation resumes after reclaim | State writes and broker actions denied |
| Approval | Modify approved payload | Approval rejected |
| Idempotency | Provider times out after successful action | Reconciliation prevents duplicate |
| Evidence | Agent claims tests passed without receipts | Claim is not accepted |
| Cleanup | Repeat cleanup after partial failure | Safe, idempotent result |

## 10. Initial deployment assumptions to decide

The following remain unresolved and must not be silently assumed:

1. One trusted execution host or multiple worker hosts.
2. Docker Engine, rootless Docker, containerd, or a remote sandbox provider.
3. Whether outbound internet is needed for package installation and model APIs; if yes, exact proxy/allowlist design.
4. Which coding agents are initially supported (Claude Code, OpenHands, Codex or another adapter).
5. Whether runtime credentials are broker-proxied or temporarily injected as short-lived scoped credentials.
6. Workspace retention and legal deletion period.
7. Resource budgets and maximum concurrent attempts.
8. Whether first release supports only GitHub repositories or other source-control providers.

## 11. Implementation gate

Do not start arbitrary code execution until:

- runtime host and trust boundaries are documented;
- a minimal sandbox driver can prove every isolation baseline control;
- broker checks current generation and permission before side effects;
- task-specific workspaces cannot be concurrently written by old/new attempts;
- security tests exercise real containers and network policy;
- logs, artifacts and evidence are redacted and attributable;
- the CEO can inspect the exact diff, test evidence, permission scope and pending approval before merge/deploy.

This contract is a requirements baseline for implementation planning, not proof that the requirements are already met.
