# Execution Boundary, Lease Recovery, and GitHub Authority — Deep Dive 2

**Research date:** 2026-12-03  
**Repository:** `baMuShadowHunter/ai-company-os`  
**Working branch:** `dev`  
**Status:** Source-level research; no runtime deployment or adversarial security test has been performed.

## Executive findings

This audit sharpens three boundaries that must not be conflated:

1. **Company control plane:** owns task identity, policy, authorization, approvals, audit, budgets, and durable task state.
2. **Execution runtime:** runs untrusted agent/tool/code activity in a task-scoped workspace with explicit resource and network policy.
3. **External authority:** grants narrowly scoped, short-lived access to GitHub or other systems; the agent should not inherit a founder's broad personal credentials.

The strongest reusable patterns observed are:
- OpenHands Agent Server's per-conversation Docker runtime: unprivileged UID/GID, all Linux capabilities dropped, no-new-privileges, optional memory/CPU/PID limits, loopback-only published port, per-conversation workspace and persistence mounts, per-conversation API/encryption keys, active-request leases and guarded idle eviction.
- Paperclip's native execution lease: database-clock expiry, row-lock-before-recheck, exact owner/attempt/controller identity checks, fencing by controller generation, and a carefully tested host-sleep/recovery race.
- GitHub App installation tokens: server-side, one-hour credentials that can be restricted to an explicit repository set and permission subset.

These are reference patterns, not proof that either project is secure for our threat model. Our own security tests and deployment policy remain required.

## 1. OpenHands: distinguish two Docker paths

A key source-level distinction emerged.

### 1.1 Standalone SDK `DockerWorkspace`

Source: [openhands-workspace/.../docker/workspace.py](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-workspace/openhands/workspace/docker/workspace.py)

This helper:
- Starts a Docker container through `docker run`.
- Publishes the agent-server port on `127.0.0.1`.
- Supports explicit volumes and an optional Docker network.
- Forwards a configurable set of environment variables.
- Uses `--rm` and a file-descriptor ulimit.

The inspected launch command does **not** itself add the stronger flags found in the Agent Server's conversation registry (for example `--cap-drop ALL`, `no-new-privileges`, or a non-root UID). Do not assume that every OpenHands Docker integration uses the same hardening profile.

### 1.2 Agent Server `DockerConversationRegistry`

Sources:
- [registry.py](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/registry.py)
- [provisioning.py](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py)
- [mediation.py](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/mediation.py)
- [Agent Server runtime documentation](https://github.com/openhands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/README.md)

The registry's inspected `docker run` command includes:
- `--user <host uid>:<host gid>`
- `--cap-drop ALL`
- `--security-opt no-new-privileges`
- `--ulimit core=0`
- Optional `--memory`, `--cpus`, and `--pids-limit`
- Port publication bound to `127.0.0.1`
- A runtime-owner label for stale-container cleanup
- A host-gateway mapping (`host.docker.internal:host-gateway`)

It creates per-conversation mounts for conversation data, persistence, workspace, and worktrees. A repository worktree path and, where separate, its Git common directory can also be mounted. This is materially safer than mounting an entire developer home directory, but the exact host paths and Git common directory scope still need validation before reuse.

**Network qualification:** the inspected command does not specify `--network none` or an explicit egress-deny policy. The host-gateway mapping is intentional. Therefore we must not claim that the container has no network access or cannot reach host services. Network egress and host-service access need a separately enforced policy at the runtime/network layer.

**Resource qualification:** memory, CPU and PID controls are conditional on configuration. A deployment with these values unset does not receive those limits from this code path. Our runtime must make safe limits mandatory for untrusted work rather than rely on optional defaults.

## 2. OpenHands credential lifecycle and workspace identity

### 2.1 Per-conversation runtime identity

The provisioning store creates a distinct random API key and encryption key for each conversation. The identity includes the conversation ID and workspace path, and may also contain worktree paths, agent profile, and container options.

The inspected implementation:
- Requires a configured outer encryption cipher for Docker runtime.
- Uses restrictive `0700` permissions for runtime control/data roots.
- Rejects symlinked storage roots and validates direct-child paths.
- Requires the manifest to be a regular file and checks that the embedded conversation ID matches the requested ID.
- Serializes the identity with cipher context and writes it through a temporary file plus atomic replacement.
- Uses a file lock around identity creation/save.

The registry passes the per-conversation API key and encryption key into the inner container environment. It also uses the per-conversation key for proxy authentication. This gives each conversation a distinct runtime identity rather than sharing one universal inner-server key.

### 2.2 Secret mediation

The runtime forwarding path resolves SDK secret sources on the host before the request crosses the runtime boundary. The mediation helper materializes resolved values into secret objects; the forwarding tests check that source credentials, model keys and selected values do not appear as plaintext in the outer forwarded payload, and that the inner runtime can decrypt/use the forwarded values with its conversation-specific cipher.

This is a useful pattern: **resolve a secret at the trusted boundary, encrypt for the receiving runtime, and never forward the outer credential itself.**

### 2.3 What stop/cleanup does not prove

The inspected registry stops containers and uses `--rm`; it persists conversation identity and data so a runtime can be recreated. This is not equivalent to revoking every external credential that an agent may have used. For our system:
- GitHub installation tokens must expire or be revoked independently.
- Provider/API secrets need an explicit per-task exposure policy and revocation/rotation strategy.
- Container termination must not be described as credential revocation.
- Workspace deletion, retained artifacts, logs, and secret references need separate retention rules.

### 2.4 Runtime leases and lifecycle

The registry maintains active request/WebSocket lease counts, lease generations, last-access timestamps, and per-conversation startup/stop coordination. Idle eviction checks execution status, elapsed idle time, active request leases, attached sessions, and generation/container identity before stopping. This reduces the chance that an active stream is stopped merely because the conversation appears idle.

The inspected registry uses in-process locks and maps for much of this lifecycle coordination. Its startup cleanup uses a runtime-owner label derived from resolved storage paths. We have not established multi-host or multi-registry correctness from this code alone; our own deployment topology must be explicit and tested.

## 3. Paperclip: lease renewal and stale-owner fencing

Sources:
- [native-execution-lease.ts](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease.ts)
- [native-execution-lease-reacquire.test.ts](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease-reacquire.test.ts)
- [workspace-runtime-leases.ts](https://github.com/paperclipai/paperclip/blob/master/server/src/services/workspace-runtime-leases.ts)

### 3.1 Native execution lease behavior

The inspected implementation uses:
- A 20-minute native session execution lease TTL.
- A 5-minute renewal cadence.
- A 10-second SQL statement timeout for renewal.
- Database time (`clock_timestamp()`) for lease expiry, rather than trusting a worker's local wall clock.
- A transaction that locks the coordinator row before checking expiry and renewing.
- Exact matching on run, company, issue, lease owner, attempt, controller boot ID, PID and process start time.
- Controller generation as an additional fence when a local owner is allowed to reacquire its own lapsed lease.
- A share lock on the run row after a lapsed lease is detected, so a concurrent run-status writer cannot be bypassed by a stale read.

This addresses a subtle failure mode: a worker may be paused by host sleep while database time continues. Expiry alone does not prove the old owner is dead. The code only permits the same local owner to reacquire a lapsed lease when the run/recovery evidence remains unchanged and the generation matches. If another actor records a recovery or failure transition first, the former owner stays fenced out.

The implementation also batches renewals, uses `FOR UPDATE SKIP LOCKED` for the batch path, and sends busy/lapsed cases through a single-row path. The code comments and tests explicitly distinguish retryable SQL cancellation/deadlock from actual loss of lease ownership.

### 3.2 Test evidence

The fetched embedded-Postgres tests cover:
- Same owner taking back a lease that lapsed untouched after simulated host sleep.
- Restart/recovery claims that the same owner may continue under the recorded generation.
- Refusal to renew/release when the recovery claim changed, generation/boot identity differs, or a later state transition was recorded.
- A post-result lease being releasable but not renewable.
- A race where either the owner renews or the recovery claimant wins, but not both.
- Waiting for an in-flight run-status write rather than reading past it.
- Simultaneous starts with exactly one winner.

This is a strong example of testing the concurrency contract against a real PostgreSQL engine rather than relying only on mocked unit tests.

### 3.3 What we should adopt

For our own task execution, use a durable database lease with:
- Task ID and company/project scope.
- Exact worker/run identity.
- Opaque claim token stored only as a hash.
- Monotonically increasing fencing generation.
- Attempt number and max-attempt policy.
- Database-clock expiry and bounded renewal.
- Explicit release, cancel, timeout, retry, recovery and reassignment transitions.
- Audit event for every claim/renew/release/reclaim/failure.
- Worker-side check before every consequential write/action that the same lease generation is still current.

Do not treat TTL expiry by itself as proof that an old process has stopped. A replacement worker must fence the previous generation, and all side effects must validate the current generation or use an equivalent idempotency/fencing contract.

## 4. GitHub authority: prefer GitHub App installation tokens

Official documentation:
- [Generate an installation access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
- [Authenticate as an installation](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation)
- [GitHub App best practices](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app)

GitHub documents that an installation token:
- Expires after one hour.
- Can be restricted to selected repository names or IDs (up to 500).
- Can be restricted to a subset of the permissions granted to the GitHub App.
- Cannot expand beyond the repositories/permissions granted to the installation.
- Can be used for HTTP Git access when the App has the required Contents permission.

### Recommended authority model for our OS

1. Register/install a dedicated GitHub App for the AI Company OS.
2. Ask the human to choose which repositories the company OS may access.
3. Request only the required permissions for the task type. For an initial coding task, separate read-only inspection from write-capable branch/commit/PR work.
4. Mint a short-lived installation token server-side for the exact repository set and minimum permission subset needed.
5. Inject the token only into the task's trusted execution boundary, not into agent memory, prompts, logs, artifacts or shared environment variables.
6. Revoke it when work completes where practical; otherwise rely on the one-hour expiry and never persist it as a long-lived credential.
7. Use a separate human approval for merge, release, deploy, permission expansion or other high-impact action.

A GitHub App installation token represents the App installation, not the human CEO. If an action must be performed as the human user, that is a separate delegated-user authorization flow with different audit and permission semantics. Do not blur the two.

Fine-grained PATs may be a temporary bootstrap for a single-user prototype, but they should not be the default architecture. Avoid classic PATs and never use a founder's broad personal token as the permanent agent credential.

## 5. Architecture decisions proposed for our project

These are proposals for ADR review, not yet implemented decisions.

| Area | Proposed direction | Why |
|---|---|---|
| Control plane | Our own domain model and API | Keeps company policy, approval and task semantics under our control |
| Durable task state | PostgreSQL transactions and row-level locking | Provides atomic claim and auditable state transitions without introducing a queue prematurely |
| Worker ownership | Lease + opaque claim token hash + fencing generation | Prevents stale workers from acting after reassignment |
| Execution boundary | Separate worker/runtime service | Keeps untrusted code away from API/dashboard credentials |
| Workspace | Task-scoped worktree from a pinned repository commit | Reproducibility and bounded file access |
| Runtime hardening | Non-root, drop capabilities, no-new-privileges, mandatory CPU/memory/PID limits, read-only root filesystem where compatible, explicit mount allowlist, egress policy | Makes the sandbox policy explicit and testable |
| GitHub access | GitHub App, exact repository selection, short-lived least-privilege installation tokens | Avoids founder-wide PATs and limits blast radius |
| Agent protocol | Adapter interface; ACP can be one adapter | Protocol compatibility is not a security boundary |
| Merge/deploy | Human approval gate | High-impact side effects remain under human authority |

## 6. Security and correctness acceptance tests

Before enabling real repository writes, require at least these tests:

### Task ownership and concurrency
- Two workers attempt to claim the same task concurrently: exactly one succeeds.
- Old worker continues after lease expiry and a new generation is assigned: all old-generation writes/actions are rejected.
- Worker host sleeps beyond TTL: recovery either safely reclaims or explicitly fences the old worker; no dual ownership.
- Renewal races with cancel/reassign/failure: one serialized outcome, durable audit trail.
- Duplicate completion/webhook/retry event: idempotent result, no duplicate PR or external side effect.
- Worker dies between branch creation, commit, push and task-state update: restart reconciles actual Git state safely.

### Runtime isolation
- A task cannot read another task's workspace, manifests, logs, or artifacts.
- A task cannot access the control-plane database credentials or GitHub App private key.
- A task cannot mount arbitrary host paths or a developer home directory.
- Runtime rejects symlink/path traversal in workspace and artifact paths.
- CPU, memory, PID and disk limits are enforced, not merely configured in optional settings.
- Egress policy blocks metadata endpoints and unapproved internal services; allowed Git/provider destinations are explicit.
- Container is non-root, has no Linux capabilities, no-new-privileges, and a read-only root filesystem where supported.
- Runtime termination and artifact export redact secrets; test actual logs, traces and failure output.
- One task's cancellation cannot terminate another task's runtime.

### GitHub authority
- Token is limited to the approved repository and permission subset.
- Token expires/revokes; expired credentials fail closed and can be refreshed only by the trusted broker.
- Agent cannot mint broader tokens or read the GitHub App private key.
- A task cannot push to protected/default branch unless policy explicitly allows it.
- Merge/deploy is impossible without a separate human approval record.
- Revoking repository access blocks new tokens and future actions even if an agent session remains alive.

### Evidence and audit
- Every action records task, actor, run, lease generation, repository, commit SHA, tool, timestamp and outcome.
- Logs/artifacts are linked to the exact task and source commit.
- CEO review report includes tests actually run, failures, changed files, PR URL, permission scope and approval status.
- Never report a test, security property or action as completed unless its evidence exists.

## 7. Open questions before implementation

1. Will the first deployment run on one trusted host, or multiple worker hosts? This determines whether Docker lifecycle coordination can be local or needs a shared runtime scheduler.
2. Will tasks be allowed outbound internet access, and if so which destinations? Git clone, package managers and model APIs have different requirements.
3. Do we need arbitrary shell/code execution in v1, or can the first slice be limited to a fixed coding-agent runtime and a narrow tool set?
4. Which GitHub operations are allowed automatically: read, create branch, commit, push, open draft PR? Merge and deployment remain human-gated by default.
5. What is the artifact/log retention policy, especially for private source code and secrets?

## 8. Audit limits

- This is static source inspection of selected files and tests. No OpenHands container was launched, no adversarial sandbox escape testing was performed, and no Docker daemon configuration was inspected.
- No Paperclip test suite was executed in this research session; test source was inspected.
- GitHub's current official documentation was checked for installation-token scope and expiry. Enterprise-specific policy, organization approval requirements and endpoint-by-endpoint permissions still need validation.
- This document is not a legal review, formal threat model, penetration test or certification.

## Sources inspected

### OpenHands
- `openhands-agent-server/openhands/agent_server/docker_runtime/registry.py`
- `openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py`
- `openhands-agent-server/openhands/agent_server/docker_runtime/mediation.py`
- `openhands-agent-server/openhands/agent_server/README.md`
- `openhands-workspace/openhands/workspace/docker/workspace.py`
- `tests/agent_server/docker_runtime/test_registry.py`
- `tests/agent_server/docker_runtime/test_mediation.py`

### Paperclip
- `server/src/services/native-runtime/native-execution-lease.ts`
- `server/src/services/native-runtime/native-execution-lease-reacquire.test.ts`
- `server/src/services/workspace-runtime-leases.ts`

### GitHub
- Official GitHub App installation token generation/authentication/best-practice documentation linked above.
