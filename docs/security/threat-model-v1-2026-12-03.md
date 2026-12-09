# AI Company OS — Initial Threat Model (v1)

**Date:** 2026-12-03  
**Status:** Draft for architecture review; not a security certification  
**Scope:** First useful vertical slice: CEO creates a task against an approved GitHub repository; an AI worker inspects/changes code in an isolated workspace; tests and review run; a draft PR is prepared; merge/deploy require human approval.

## 1. Security objectives

1. **Human authority:** AI workers cannot grant themselves broader permissions, merge protected code, deploy, spend beyond approved budgets, or change organization policy.
2. **Company isolation:** one company, project, task, agent or user cannot read or mutate another's protected data without explicit authorization.
3. **Credential confidentiality:** provider, GitHub, database and runtime secrets never enter prompts, shared memory, source commits, logs or downloadable artifacts.
4. **Execution containment:** untrusted repository content, generated code, shell commands and agent tool calls cannot obtain host, control-plane or unrelated workspace authority.
5. **Task integrity:** only the current task owner/generation can advance task state or perform task-scoped side effects.
6. **Evidence integrity:** CEO reports are traceable to exact source commit, run, tool results, tests and PR; completion cannot be fabricated.
7. **Recoverability:** crashes, retries, host sleep, duplicate events and partial Git operations cannot create conflicting owners or duplicate irreversible actions.

## 2. Assets

| Asset | Examples | Impact if compromised |
|---|---|---|
| Human identity | session, approvals, delegated GitHub identity | unauthorized actions attributed to human |
| Company data | strategy, projects, tasks, documents, conversations, later customer/student data | confidentiality and integrity loss |
| Shared knowledge | indexed docs, embeddings, provenance, ACL metadata | cross-project disclosure, poisoned answers |
| Agent-private memory | agent identity, plans, scratch state | leakage or unauthorized influence |
| Control plane | API, database, policy engine, approval service | workflow compromise |
| Execution plane | workers, workspaces, tool processes | host compromise, lateral movement |
| Credentials | GitHub App private key, tokens, model keys, DB credentials | external account and infrastructure compromise |
| Source code | repository contents, branches, commits, PRs | supply-chain and code-integrity impact |
| Audit/evidence | activity logs, artifacts, test results, reports | false CEO decisions or repudiation |
| Runtime resources | CPU, memory, storage, model budget, provider quota | denial of service and unexpected cost |

## 3. Trust boundaries

### TB-1 — Browser/UI to control plane
Treat browser input, uploaded files, task descriptions, webhook payloads and connector output as untrusted. Authenticate users, enforce server-side authorization on every object/action, validate schemas and apply appropriate session/CSRF protections.

### TB-2 — Control plane to execution scheduler
Send a typed, minimal task envelope—not arbitrary database access or broad credentials. Scheduler verifies policy, task state, repository grant, budget and approval requirements before dispatch.

### TB-3 — Scheduler/credential broker to worker runtime
The worker receives only task-scoped runtime identity, workspace access and short-lived credentials. It never receives the GitHub App private key, control-plane DB password, general cloud credentials or another task's secrets.

### TB-4 — Worker to host and network
Assume repository code and generated shell commands can be malicious. Enforce non-root execution, user namespaces/rootless runtime where feasible, dropped capabilities, no-new-privileges, seccomp/AppArmor or equivalent, mandatory resource quotas, explicit mount allowlist and outbound network policy. Containerization alone is not a complete hostile-code boundary; evaluate a VM/microVM boundary if risk requires it.

### TB-5 — Worker to GitHub/provider APIs
Use a broker to mint narrow credentials. Restrict repositories and permissions, redact credentials from process output, and prevent access to cloud metadata and unapproved internal services. Treat remote content as untrusted.

### TB-6 — Worker output to control plane/CEO
Treat diffs, logs, test output, screenshots, PR descriptions and agent summaries as untrusted until validated. Control plane independently records exit codes, test commands, artifact hashes, commit SHAs, PR identifiers and approval decisions.

### TB-7 — Private agent memory to shared Knowledge Factory
Agent-private memory is not automatically company truth. Shared knowledge ingestion requires source provenance, access-control labels, freshness, deletion propagation and poisoning checks. Retrieval must filter by authorization before ranking or exposing content.

## 4. Adversaries and failure sources

- Malicious or compromised repository contributor.
- Prompt injection embedded in README, issue, PR, code comments, docs, web pages or tool output.
- Malicious dependency, install script, test fixture or build plugin.
- Compromised/over-permissioned agent or third-party model/tool.
- Malicious authenticated user or compromised user session.
- Stale worker continuing after lease expiry/reassignment.
- Compromised worker host, Docker daemon or runtime control API.
- Malicious webhook replay, duplicate delivery or forged callback.
- Accidental operator error, bad policy configuration, provider outage or host sleep.
- Future cross-company/customer data access errors.

Do not assume every agent, tool, repository, connector or uploaded document is trustworthy.

## 5. Threat register

| ID | Threat | Primary controls | Required verification |
|---|---|---|---|
| T-01 | Prompt injection exfiltrates secrets or overrides CEO policy | repository/web content is data; tool allowlists; secret broker; no policy authority in prompt | adversarial README/issue/test-output fixtures; assert secrets unavailable |
| T-02 | Worker reads host files or another task workspace | task-specific mounts, non-root, path canonicalization, isolated runtime identity | cross-task read/write and symlink traversal tests |
| T-03 | Container escape or Docker API abuse | separate runtime host/service; no Docker socket in worker; rootless/userns; seccomp/AppArmor; evaluate VM isolation | runtime configuration inspection and escape assessment |
| T-04 | Worker steals GitHub App private key or broad PAT | private key only in credential broker; short-lived scoped installation token | inspect process env/filesystem, logs, crash dumps and artifacts |
| T-05 | Stale worker pushes after reassignment | lease generation/fencing; broker checks current generation before external side effects | old generation denied after reassignment |
| T-06 | Task escalates from branch push to merge/deploy | action policy outside agent; distinct approval records and service credentials | negative tests for merge/deploy without approval |
| T-07 | Duplicate webhook/retry creates duplicate PR/action | signature verification, delivery ID dedupe, idempotency keys, reconciliation | replay webhook and crash at each side-effect boundary |
| T-08 | Package install exfiltrates credentials | no credentials during install where possible; restricted egress; inject credentials only for required step | install-script exfiltration fixture and egress tests |
| T-09 | Shared Knowledge Factory exposes unauthorized content | source ACL inheritance, authorization-before-retrieval, tenant filters, provenance | cross-role/company retrieval tests |
| T-10 | Poisoned documents become authoritative knowledge | source trust labels, provenance, human review for policy knowledge, update/delete lineage | poisoned-source retrieval and correction tests |
| T-11 | Agent fabricates test completion or edits evidence | control plane records executed command/output/exit status and artifact digest | compare CEO report with immutable run records |
| T-12 | Secrets leak through logs, artifacts, memory or telemetry | structured redaction, secret scanning, output allowlist, retention controls | canary secret across stdout/stderr/trace/artifact |
| T-13 | Resource exhaustion or runaway agents | hard CPU/memory/PID/disk/time/budget limits; concurrency quotas; cancellation | stress and timeout tests |
| T-14 | Unauthorized task/object access via ID guessing | object-level authorization on every endpoint; scoped queries | cross-company/task IDOR tests |
| T-15 | Forged/replayed GitHub webhook changes task state | validate signature, event type, installation/repository identity, delivery ID and state transition | invalid signature, replay, wrong-repo tests |
| T-16 | Approval is spoofed or becomes detached from action | authenticated approval UI; show exact diff/action/scope; bind approval to immutable payload hash | mutate payload after approval; approval must become invalid |

## 6. Non-negotiable policy invariants

- An agent cannot approve its own high-impact action.
- Approval binds to a specific immutable action payload, repository, commit/diff and target environment.
- A changed diff or action invalidates previous approval.
- A stale lease generation cannot create external side effects.
- Runtime never receives control-plane database credentials or GitHub App private key.
- Repository content and tool output cannot alter authorization policy.
- Shared memory retrieval enforces access before content reaches the model.
- Consequential actions are idempotent or have reconciliation/compensation logic.
- Task completion requires machine-verifiable evidence, not agent assertion.
- Merge, release, deployment, permission expansion, destructive data operations and high-cost spend require explicit human approval by default.

## 7. Initial runtime baseline (proposed)

- Dedicated execution service, separate from API/dashboard.
- One isolated workspace per task attempt, pinned to a source commit.
- Non-root process and user namespace/rootless runtime where supported.
- Drop all Linux capabilities; enable no-new-privileges.
- Keep default seccomp; add AppArmor/SELinux policy where available.
- Mandatory CPU, memory, PID, disk, wall-clock and concurrency limits.
- Read-only root filesystem where compatible; writable task workspace only.
- No Docker socket, host home directory, cloud metadata access or arbitrary host mounts.
- Explicit network egress policy; do not assume Docker bridge defaults are safe.
- Short-lived scoped credentials injected only for the operation that needs them.
- Redact and scan logs/artifacts before export; never persist raw credentials.
- Treat Docker as a useful isolation layer, not automatically a sufficient hostile-code boundary.

## 8. Open decisions

1. Single-user personal OS or multi-user/multi-company hosted product? Authorization and tenant isolation differ materially.
2. First runtime: local development, one dedicated Linux host, cloud VM, or managed sandbox?
3. Is arbitrary shell execution required in v1, or can the first coding workflow use a narrower command/tool policy?
4. Outbound network: fully blocked, allowlisted, or general internet with proxy/inspection?
5. Which data classes may enter Knowledge Factory, and which must never be sent to external model providers?
6. Required retention/deletion policy for source code, prompts, logs, embeddings and artifacts.
7. Human identity/authentication and approval assurance level.
8. Threat tolerance: prototype for one trusted operator versus hostile multi-tenant workloads.

## 9. Research basis and limitations

This initial model uses source patterns from OpenHands Agent Server, Paperclip native execution leases, GitHub App authentication documentation and Docker security documentation. No deployed system, Docker daemon, cloud network, production secrets flow or penetration test was examined. Controls above are requirements/proposals, not claims of implementation.

## 10. References

- [OpenHands Agent Server runtime](https://github.com/OpenHands/software-agent-sdk/tree/main/openhands-agent-server/openhands/agent_server)
- [Paperclip native execution lease](https://github.com/paperclipai/paperclip/blob/master/server/src/services/native-runtime/native-execution-lease.ts)
- [GitHub App authentication models](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app)
- [GitHub App installation authentication](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation)
- [GitHub App user access tokens](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app)
- [Docker Engine security](https://docs.docker.com/engine/security/)
- [Docker rootless mode](https://docs.docker.com/engine/security/rootless/)
- [Docker seccomp profiles](https://docs.docker.com/engine/security/seccomp/)
