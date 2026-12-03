# Execution-boundary deep dive — task claims, coding sandboxes and credentials

**Date:** 2026-12-03  
**Branch:** dev  
**Purpose:** Extend the initial source audit with a closer look at the execution boundary: who owns a task, how duplicate workers are prevented, how coding runtimes receive credentials, and what must remain under our control.

## 1. Paperclip: task claims are fenced leases, not a simple status flag

Repository: https://github.com/paperclipai/paperclip

### Additional source inspected

- server/src/services/headless-task-queue.ts
- server/src/services/heartbeat/queued-run-dispatch-order.ts
- server/src/services/heartbeat/agent-status.ts
- doc/plans/2026-11-30-queues-leases-and-concurrency.md
- packages/db/src/schema/issues.ts

### Verified implementation details

1. The queue claim operation runs inside a database transaction.
2. For a specific task, the implementation locks the issue row using PostgreSQL FOR UPDATE before re-reading its current state.
3. Pool selection uses FOR UPDATE SKIP LOCKED. This allows concurrent workers to pop different eligible tasks rather than block on the same candidate.
4. Before claiming, it checks company/channel access, actor eligibility, assignee ownership, allowed status, existing claim lease, checkout run and execution run.
5. It generates a random opaque claim token, stores only its SHA-256 hash, and verifies incoming tokens using timingSafeEqual.
6. It increments a monotonically increasing claim epoch and attempt counter, records holder identity and lease expiry, and writes an activity-log entry plus a board event.
7. The dispatch ordering explicitly distinguishes person-requested work, normal agent work and recovery work. The scheduler includes bounded recovery shares and aging so recovery does not permanently starve ordinary work.

The queue design document also describes lease renewal, release, expiry, claim invalidation and poison-task handling. That design document is a project plan/spec; implementation evidence above comes from the current headless-task-queue source. We should not treat every planned behavior as implemented without tracing its corresponding code and tests.

### What this means for our OS

A task must not simply be marked “in progress” and handed to an agent. We need an atomic ownership protocol:

- task ID and company/project scope
- claim holder (agent identity + runtime identity)
- opaque claim credential (store only a hash)
- monotonically increasing fencing generation
- lease expiry and renewal
- max attempts and retry policy
- release/cancel/reassign semantics
- audit event for every ownership transition

The fencing generation is important: if a worker loses its lease and another worker takes over, the stale worker must not be able to publish a result or mutate the task using an old claim. Wall-clock expiry alone is not enough to fence stale writers.

**Potential design for our product:** use PostgreSQL transactions and row-level locking for the first implementation. Start with one clear claim model. Only introduce queue/channel abstractions when there is a concrete need for fungible worker pools.

---

## 2. OpenHands: inspect the Agent Server, not only the Canvas UI

Repositories:
- Canvas: https://github.com/OpenHands/OpenHands
- Agent Server / SDK: https://github.com/OpenHands/software-agent-sdk

The initial review of OpenHands/OpenHands showed the Canvas UI and ACP adapter. The deeper inspection found that the actual Agent Server is maintained in the separate software-agent-sdk repository. That distinction matters: the Canvas is not itself the security boundary.

### Additional source inspected in software-agent-sdk

- openhands-agent-server/openhands/agent_server/dependencies.py
- openhands-agent-server/openhands/agent_server/auth_router.py
- openhands-agent-server/openhands/agent_server/docker_runtime/provisioning.py
- openhands-agent-server/openhands/agent_server/docker_runtime/mediation.py
- openhands-agent-server/openhands/agent_server/docker_runtime/routers.py
- openhands-agent-server/openhands/agent_server/conversation_lease.py
- openhands-agent-server/openhands/agent_server/_secrets_exposure.py
- openhands-agent-server/openhands/agent_server/_secret_redaction.py
- tests/agent_server/test_api_authentication.py
- tests/agent_server/docker_runtime/test_mediation.py
- tests/agent_server/test_persistence_secret_detection.py

### Verified implementation details

**A. Session authentication is explicit.** The inspected dependency checks the X-Session-API-Key header against configured session keys. A separate workspace cookie is accepted only by workspace static-file routes; the source comments explain that this is intentionally restricted to reduce CSRF exposure on other API routes.

**B. Per-conversation runtime identity is persisted.** Docker runtime provisioning creates a distinct conversation identity containing a conversation ID, API key, encryption key and workspace path. The provisioning store:
- rejects symlinked storage roots and mount paths;
- creates control/data roots with restrictive directory permissions;
- validates that the manifest is a regular file and belongs to the expected conversation;
- prevents an existing local conversation from silently becoming a Docker runtime;
- writes the manifest atomically via a temporary file and replace;
- serializes secret fields with a cipher context.

**C. Secrets are mediated across the runtime boundary.** The Docker runtime router resolves the launch request and secrets on the host side, creates/loads the conversation runtime identity, then forwards a payload to the container with the container's session API key. The mediation helper resolves secret sources before crossing the runtime boundary. This is more deliberate than blindly passing all host environment variables into an agent process.

**D. Secret export and persistence are treated as separate risks.** The inspected secret-exposure helper defaults to redaction unless an explicit exposure mode is requested. The trajectory redaction helper masks both plaintext secret fields and Fernet ciphertext before exported artifacts leave the server.

**E. Conversation ownership is leased.** The conversation lease uses a file lock and records owner instance, generation and expiry. A different live owner cannot simply take over an unexpired lease. If ownership changes, the generation increases; stale owners are expected to be fenced from writes.

**F. The project has targeted tests.** The inspected test files cover API authentication, Docker runtime secret mediation and detection of secret-bearing persisted settings. This is useful test coverage evidence, but not proof of complete isolation or absence of vulnerabilities.

### What this means for our OS

- Treat the execution worker as a separate trust boundary from the company API and dashboard.
- Issue a short-lived, task-scoped runtime credential rather than sharing a broad GitHub token with every agent.
- Keep secrets in a dedicated secret store; pass references to the runtime and resolve them at the boundary.
- Bind each run to a specific workspace and repository snapshot.
- Make runtime ownership/leases explicit so two controllers cannot concurrently mutate the same workspace.
- Redact secrets from logs, transcripts, exported reports and PR artifacts.
- Make workspace artifact access a separate permissioned route.

### OpenHands limitations / questions still open

- Source inspection does not prove the effective Docker daemon configuration, kernel isolation, capabilities, seccomp profile, rootless mode, network egress policy or mount safety in every deployment.
- The Agent Server supports multiple runtime backends; their isolation guarantees may differ. We must evaluate the exact backend we would deploy.
- A session API key authenticates to the Agent Server; it does not automatically scope what the coding agent can do to GitHub or the network.
- Need to inspect credential revocation, container cleanup, workspace retention and failure recovery end-to-end.

---

## 3. Combined architecture implications

The two projects reveal complementary layers:

| Concern | Useful pattern | Our implementation boundary |
|---|---|---|
| Prevent duplicate task ownership | Paperclip transactional row lock + fenced claim token | Our Task/Claim service |
| Prevent stale worker writes | Monotonic fencing epoch | Our Run/Workspace coordinator |
| Select work fairly | Paperclip queue eligibility + dispatch tiers | Our scheduler policy |
| Isolate coding execution | OpenHands Agent Server / runtime boundary | Our Execution Gateway |
| Agent protocol | ACP subprocess contract | Replaceable CodingAgentAdapter |
| Runtime authentication | Per-session API key | Short-lived task-scoped identity |
| Secret handling | Secret references, encrypted persistence, redaction | Our Secret Broker + audit policy |
| Workspace ownership | Runtime lease and workspace binding | Our Workspace service |

## 4. Proposed first vertical slice (for later implementation)

Do not build the entire virtual office first. Prove one complete, safe workflow:

1. CEO creates a task and selects an existing GitHub repository.
2. Control plane records the task, repo grant, base branch and approval policy.
3. A worker atomically claims the task and receives a short-lived claim credential.
4. Execution gateway creates an isolated workspace/branch for that task.
5. Coding adapter starts Claude Code or another ACP-compatible agent with scoped credentials.
6. Worker streams logs and records changed files and test results.
7. QA/reviewer step checks the diff and evidence.
8. The system opens a draft PR.
9. Merge/deploy remain blocked until a human approves.

Acceptance criteria:
- two workers cannot claim the same task;
- an expired/stale worker cannot publish a completion;
- a task cannot access an ungranted repository;
- credentials do not appear in logs or exported artifacts;
- the task workspace cannot write outside its assigned root;
- cancellation and restart do not leave an orphaned active claim;
- no merge or deployment happens without an explicit human approval record.

## 5. Decisions and next checks

### Supported by source evidence

- Paperclip's claim/lease mechanism is worth studying closely and may inform our initial task-ownership implementation.
- OpenHands Agent Server is a more relevant coding-execution reference than the Canvas UI alone.
- ACP is a promising adapter protocol, but runtime isolation must be evaluated separately.
- Our control plane must own repository grants, approvals, claim fencing and audit history.

### Still not approved

- Reusing Paperclip source code.
- Running OpenHands Agent Server in production.
- Choosing Docker as the final sandbox boundary.
- Choosing ACP as the only coding-agent protocol.
- Any broad GitHub token or host credential passthrough.
- Automatic merge/deploy.

### Next audit work

1. Inspect OpenHands Docker runtime registry and container launch configuration, including actual resource limits, capabilities, network and volume mounts.
2. Trace secret lifecycle from creation to injection, revocation and container termination.
3. Inspect Paperclip claim renewal, completion/failure/release endpoints and corresponding concurrency tests.
4. Compare GitHub App installation tokens versus fine-grained PATs for task-scoped repository access.
5. Turn the acceptance criteria into architecture and security tests before implementation.

## Evidence and review limits

This is a static source review of selected files on the repositories' current default branches as of 2026-12-03. We did not build or run the systems, inspect every deployment manifest or exercise a live attack scenario. File-level source references should be rechecked against exact commits before implementation.
