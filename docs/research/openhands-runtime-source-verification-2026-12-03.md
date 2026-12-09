# OpenHands runtime source verification — execution isolation follow-up

- Date: 2026-12-03
- Status: Pinned-source inspection; no container was launched and no adversarial test was run
- Upstream repository: https://github.com/OpenHands/software-agent-sdk
- Inspected revision: `main` at source blobs recorded below

## Executive finding

The current Agent Server Docker conversation registry has several useful hardening controls, but it is not a complete Company OS sandbox policy. It runs a per-conversation container with all Linux capabilities dropped, no-new-privileges, a host-derived UID/GID, loopback-only published port and separate conversation/workspace mounts. However, network access is not denied by this launch command; a host-gateway mapping is added; mounts are read-write by default; resource limits are conditional; and the command does not set a read-only root filesystem or an explicit seccomp/AppArmor profile.

The standalone SDK `DockerWorkspace` is a different launch path and must not inherit the Agent Server registry's hardening claims. Runtime choice and exact source revision must be pinned before implementation.

## 1. Exact source revision inspected

- `openhands-agent-server/openhands/agent_server/docker_runtime/registry.py`
  - Blob SHA: `800def79f3799e2121508f1328bef83f6844b379`
  - Source: https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/registry.py
- `openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py`
  - Blob SHA: `99143bf4592147eb0058fdc9933b1f9925a8361c`
  - Source: https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py
- Standalone SDK `openhands-workspace/openhands/workspace/docker/workspace.py`
  - Source: https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-workspace/openhands/workspace/docker/workspace.py

## 2. Agent Server registry launch controls observed

The inspected `DockerConversationRegistry._build_container` launch command includes:

- `--user <host uid>:<host gid>`
- `--cap-drop ALL`
- `--security-opt no-new-privileges`
- `--ulimit core=0`
- `-p 127.0.0.1::8000` and a subsequent check that the published address is loopback
- A host-gateway mapping for `host.docker.internal`
- An owner label used for stale-container cleanup
- Optional `--memory`, `--cpus` and `--pids-limit` flags

The container receives per-conversation API and encryption keys. Its environment is constructed from a sanitized host environment plus explicit variables and a selected observability allowlist. The observability allowlist includes header variables such as `OTEL_HEADERS`; operators must treat these values as secrets and review where they can be read or exported.

### Important qualifications

1. The UID/GID comes from the host process. If the host process runs as root, this flag does not magically create a non-root identity. Our runtime must enforce and test a nonzero, dedicated identity.
2. Memory and CPU values depend on options/configuration. The PID limit is also conditional. Missing values mean those limits are not supplied by this code path.
3. The command does not include `--network none`, a named restricted network, or an egress-deny policy. It explicitly adds a host-gateway route. Do not claim network isolation from this code.
4. Bind mounts are created with ordinary `-v host:container` arguments, without a read-only suffix. Conversation, persistence, workspace and worktree paths are therefore mounted read-write by default. Repository and Git common-directory mounts may also be added.
5. The command does not set `--read-only`, explicit tmpfs mounts, a disk quota, or an explicit seccomp/AppArmor profile. Docker's daemon defaults may still apply, but this source does not establish our required profile.
6. The registry's lease counters, generation counters, locks and container maps are in-process state. This source alone does not prove safe multi-host or multiple-registry coordination.
7. Stopping/removing a container does not revoke GitHub installation tokens, provider credentials or secrets already copied elsewhere.

These are observations about this launch path, not claims about every OpenHands deployment or Docker configuration.

## 3. Workspace and mount implications

The registry provisions separate per-conversation paths for conversation data, persistence, workspace and worktrees. It may also mount a repository path and a Git common directory so Git worktrees can resolve their metadata across host/container filesystem namespaces.

This is useful as a workspace lifecycle reference, but Company OS should not blindly reproduce broad or shared mounts. The first coding workflow should provide a dedicated task-attempt worktree and only the minimum repository metadata needed to operate it. No developer home directory, control-plane source, Docker socket, database credentials, GitHub App private key or unrelated project directory should be mounted into an agent runtime.

A worktree is writable agent-controlled input/output. Before publishing, the trusted control plane must inspect the resulting diff, verify repository/branch/base commit and check the task's permitted file/action scope.

## 4. Credential provisioning observations

The inspected provisioning store:

- Requires a configured outer cipher before Docker runtime can be used.
- Creates per-conversation random API and encryption keys.
- Stores runtime identity in an encrypted manifest.
- Creates control/data roots with restrictive `0700` permissions.
- Uses file locking and atomic replacement for manifest writes.
- Rejects symlinked roots/paths and validates that a manifest is a regular file with the expected conversation ID.
- Passes the conversation-specific keys into the container environment.

This is a useful pattern for runtime identity and encrypted provisioning. It is not a complete external credential lifecycle. Company OS still needs to define token scope, task binding, exposure, rotation/revocation, expiry, redaction and audit. Container deletion is not credential revocation.

## 5. Do not conflate the two OpenHands Docker paths

The standalone SDK `DockerWorkspace` builds a separate `docker run` command. The inspected implementation supports port mapping, configured volumes, optional network selection and environment forwarding, but it does not itself add the Agent Server registry's `--cap-drop ALL`, `no-new-privileges` or host-derived user flags.

Therefore, if we integrate the SDK workspace directly, we must implement our own hardened runtime driver. Do not assume the Agent Server registry's hardening is inherited by the SDK workspace abstraction.

## 6. Company OS requirements derived from this review

The execution runtime contract should require:

- A dedicated nonzero runtime UID/GID; fail startup if the host/runtime identity would run as root.
- All capabilities dropped and no-new-privileges.
- An explicit, reviewed seccomp/AppArmor policy.
- Read-only container root filesystem where compatible, with narrowly scoped writable tmpfs/workspace mounts.
- Explicit mount allowlist; task-specific workspace only; no Docker socket or control-plane secrets.
- Mandatory CPU, memory, PID, disk and wall-clock limits.
- Default-deny egress, with explicit proxy-mediated destinations; block metadata endpoints and internal control-plane/database networks.
- Per-attempt runtime identity and workspace; immutable runtime image digest and policy version.
- Credentials delivered through a trusted broker or short-lived constrained capability; never the GitHub App private key or founder PAT.
- All consequential GitHub/provider effects mediated by a broker that validates task scope, current execution generation, permission grant and approval.
- Independent cleanup and credential-revocation lifecycle.
- Evidence capture for actual runtime flags, image digest, mount list, network policy, resource limits, test results and cleanup outcome.

## 7. Required verification tests

- Inspect the live container configuration and prove nonzero UID, zero capabilities, no-new-privileges, seccomp/AppArmor profile and read-only root filesystem.
- Attempt to reach host gateway, cloud metadata endpoints, internal database/control-plane endpoints and unapproved internet destinations; all must be blocked.
- Prove only the assigned task worktree and approved artifact paths are mounted and writable.
- Prove CPU, memory, PID, disk and timeout limits are enforced under load.
- Run two attempts concurrently and prove they cannot read/write each other's workspace or runtime identity.
- Search process environment, logs, traces, crash output and artifacts for token/key leakage.
- Revoke repository grant while a runtime is alive; broker must reject future external actions.
- Terminate a worker during Git operations and prove recovery reconciles external state without duplicate PRs or false completion.
- Verify cleanup is safe, repeatable and does not delete another attempt's resources.

## 8. Decision impact

OpenHands Agent Server remains a candidate coding-runtime adapter, not an approved sandbox implementation. Reuse its per-conversation identity, bounded workspace and lifecycle ideas. Build the Company OS execution policy and broker independently, and only select an adapter after the above controls can be enforced and tested.

## References

- [OpenHands Agent Server registry source](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/registry.py)
- [OpenHands runtime provisioning source](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py)
- [OpenHands standalone DockerWorkspace source](https://github.com/OpenHands/software-agent-sdk/blob/main/openhands-workspace/openhands/workspace/docker/workspace.py)
- [OpenHands Docker sandbox documentation](https://docs.openhands.dev/openhands/usage/sandboxes/docker)
- [Docker seccomp profiles](https://docs.docker.com/engine/security/seccomp/)
- [Docker rootless mode](https://docs.docker.com/engine/security/rootless/)
