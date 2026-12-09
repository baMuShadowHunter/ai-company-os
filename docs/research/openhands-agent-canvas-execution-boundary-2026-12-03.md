# OpenHands / Agent Canvas current execution-boundary review

- Date: 2026-12-03
- Status: Documentation and repository-source review; no runtime launched or tested
- Upstream: https://github.com/OpenHands/OpenHands

## Executive finding

The current OpenHands repository presents Agent Canvas as a self-hosted developer control center that can connect to multiple agent backends, including OpenHands, Claude Code, Codex, Gemini, Pi and OpenCode. This makes it a useful execution-adapter and developer-workspace reference, not a complete AI Company OS control plane.

The current README distinguishes running the agent server directly on the host from using a Docker sandbox. The direct-host option explicitly warns that the agent gets full access to the machine filesystem. The self-hosting guide further warns that the agent can read/write files, execute shell commands and reach the network; anyone who can talk to the agent server can do the same. The Docker sandbox is therefore the relevant starting point for Company OS execution experiments, but it still requires our own threat-model validation.

## 1. Current product positioning

Inspected:
- [OpenHands repository README](https://github.com/OpenHands/OpenHands/blob/main/README.md)
- [Self-hosting guide](https://github.com/OpenHands/OpenHands/blob/main/docs/SELF_HOSTING.md)

README observations:
- Current product is titled Agent Canvas.
- It describes a developer control center for coding agents and automations.
- It supports multiple agent backends, including local, remote and cloud backends.
- It can use third-party coding agents such as Claude Code, Codex, Gemini CLI, Pi and OpenCode.
- It includes automations and integrations with services such as Slack, GitHub, Linear and Notion.
- The README presents two materially different execution paths: without a sandbox (agent server directly on host) and with a Docker sandbox.

Implication: Agent Canvas is a candidate user-facing coding-agent workspace or runtime integration reference. It does not establish our requirements for company hierarchy, CEO goals, durable task ownership, cross-agent governance, canonical organizational knowledge, approvals, budgets or organization-wide audit.

## 2. Direct-host execution is not isolation

The current README warns that the no-sandbox option runs the agent server directly on the installation machine and gives the agent full filesystem access.

The self-hosting guide is more explicit:
- The agent can read and write the machine filesystem, execute shell commands and reach the network.
- Anyone who can talk to the agent server can exercise that same access.
- It recommends treating the VM like a machine holding production credentials and securing the firewall before exposing the service.
- Public mode requires an API key for API calls; the guide describes the X-Session-API-Key header.
- The guide warns that the agent server itself runs directly on the host in this deployment mode.
- It also documents a same-origin/localStorage concern involving the editor and session API keys, and links the tracked issue.

This mode must not be used for untrusted Company OS workers or arbitrary repository execution.

## 3. Docker sandbox and workspace mounts

Inspected:
- [Current repository README](https://github.com/OpenHands/OpenHands/blob/main/README.md)
- [OpenHands sandbox Docker documentation](https://docs.openhands.dev/openhands/usage/sandboxes/docker)
- [OpenHands sandbox overview](https://docs.openhands.dev/openhands/usage/sandboxes/overview)

The docs describe Docker as the recommended sandbox provider for local execution and distinguish it from process execution, which has no container isolation, and remote sandboxes.

Important caveats:
- A workspace mounted read-write can be modified by the agent. Company OS must mount only the task-specific worktree, not a developer home directory or the control-plane repository.
- Host-network mode uses fixed shared ports and the docs warn that only one sandbox can run at a time; concurrent sandboxes can collide.
- Random host ports and URL/proxy configuration add deployment complexity.
- Documentation pages inspected for the V1 sandbox overview and Docker sandbox currently carry a legacy-documentation warning. Treat the concepts as useful, but verify exact config flags and launch behavior against the pinned source revision before implementation.

The older runtime architecture page is also explicitly marked legacy. It describes the old client/server ActionExecution model and volume mounting; it should not be used as the sole specification for the current Agent Canvas implementation.

## 4. Company OS execution boundary implications

1. Use OpenHands/Agent Canvas as an adapter candidate, not as the Company OS control plane.
2. Do not execute untrusted code in a host-process runtime.
3. Provision a separate task-specific workspace per execution attempt; mount only that directory.
4. Do not mount the Company OS control-plane source, database credentials, GitHub App private key, home directory, Docker socket or unrelated project directories into the worker.
5. Treat a read-write workspace as fully agent-controlled. The broker must validate Git diff, branch, repository and task scope after execution.
6. Keep GitHub credentials out of worker environment variables where possible. Use a credential broker or short-lived, least-privilege tokens with an explicit injection and revocation lifecycle.
7. Enforce CPU, memory, disk, process and execution-time limits outside model prompts.
8. Explicitly define network egress. A Docker container is not a complete security boundary if it can freely reach metadata services, internal control-plane endpoints or production networks.
9. Keep the execution service separate from the control-plane database and authorization secrets.
10. Pin runtime image and agent versions, record provenance, and make the execution adapter replaceable.

## 5. Required source-code review before adoption

The current documentation does not establish the exact effective security settings for our deployment. Before adopting the Docker sandbox, inspect the pinned implementation and verify:
- Docker create/run arguments and default capabilities;
- user ID, root status and privilege escalation;
- seccomp/AppArmor profile and Linux capabilities;
- network mode, DNS, egress filtering and access to host/metadata endpoints;
- bind mounts, named volumes, overlay behavior and mount propagation;
- cgroup CPU/memory/PID/disk constraints;
- container lifecycle, cleanup and orphan recovery;
- API authentication between control plane, agent server and sandbox;
- secret injection, process environment exposure, logs and redaction;
- workspace identity and isolation between concurrent conversations;
- whether a compromised agent server can reach the Docker daemon or other tenants.

No claim is made that these controls have been verified in this audit.

## 6. Recommendation

Retain OpenHands Agent Server / Docker sandbox as a candidate coding execution adapter. Build Company OS ownership, authorization, task lifecycle, workspace provisioning, credential mediation, evidence collection, review and approval outside it.

For the first vertical slice, use a task-specific isolated worktree and a narrowly scoped execution adapter. Require deterministic tests and an independent diff review before draft PR publication. Merge and deployment remain human-approved actions.

## References

- [OpenHands / Agent Canvas README](https://github.com/OpenHands/OpenHands/blob/main/README.md)
- [OpenHands self-hosting guide](https://github.com/OpenHands/OpenHands/blob/main/docs/SELF_HOSTING.md)
- [Docker sandbox documentation](https://docs.openhands.dev/openhands/usage/sandboxes/docker)
- [Sandbox overview](https://docs.openhands.dev/openhands/usage/sandboxes/overview)
- [Legacy runtime architecture documentation](https://docs.openhands.dev/openhands/usage/architecture/runtime)
