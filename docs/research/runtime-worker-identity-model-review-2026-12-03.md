# Runtime worker identity model review — 2026-12-03

- Status: Research and recommendation; no schema change approved
- Decision affected: whether RuntimeWorker belongs in the Principal registry or is an attempt-scoped WorkerInstance
- Related: identity-and-authorization-implementation-contract-v1.md, atomic-execution-claim-and-generation-fencing-contract-v1.md, execution-runtime-contract-v1.md, ADR 0006, ADR 0009

## 1. Question

The current identity contract models four principal kinds: HumanUser, AgentIdentity, ServicePrincipal and RuntimeWorker. The PostgreSQL proof therefore includes a RuntimeWorker subtype.

Before adding production TaskExecutionRun/ExecutionAttempt tables, verify whether a short-lived runtime process should be a first-class organizational principal or an execution-scoped workload instance.

This matters because the runtime process:
- is not a human or workforce member;
- should not receive an organization role or broad membership;
- must be bound to one execution attempt/generation;
- must authenticate to a narrow tool broker;
- must not access the control-plane database or provider credentials directly;
- must be attributable to the durable AgentIdentity that was assigned the task.

## 2. Source evidence

### Paperclip: durable Agent identity and separate execution runs

Paperclip describes AI employees as persistent company agents. An agent is invoked through an adapter; the adapter spawns a runtime process, captures output/usage/session state, and records a run. The runtime process is an execution instance of the durable agent, not a new employee/principal in the org chart.

Sources:
- How Agents Work: https://github.com/paperclipai/paperclip/blob/master/docs/guides/agent-developer/how-agents-work.md
- Agent run subsystem: https://github.com/paperclipai/paperclip/blob/master/doc/spec/agent-runs.md
- Core concepts: https://github.com/paperclipai/paperclip/blob/master/docs/start/core-concepts.md

### OpenHands: conversation identity and isolated runtime are distinct

OpenHands Agent Server documents a Docker conversation runtime in which an isolated container is provisioned on demand and tracked with active leases. This is a runtime boundary associated with a conversation, not a new company employee identity.

Source:
- OpenHands Agent Server runtime lifecycle: https://github.com/openhands/software-agent-sdk/blob/main/openhands-agent-server/openhands/agent_server/README.md
- OpenHands architecture: https://github.com/OpenHands/OpenHands/blob/main/docs/architecture.md

### SPIFFE: cryptographic workload identity is a separate concept

SPIFFE defines a Workload API for a running workload/process to obtain identity material such as X.509-SVID or JWT-SVID. This supports a distinct workload identity that can authenticate to other services without making the process an organizational user or employee.

Sources:
- SPIFFE Workload API: https://github.com/spiffe/spiffe/blob/main/standards/SPIFFE_Workload_API.md
- SPIFFE concepts: https://spiffe.io/docs/latest/spiffe-about/spiffe-concepts/
- SPIFFE Workload Endpoint: https://github.com/spiffe/spiffe/blob/main/standards/SPIFFE_Workload_Endpoint.md

### OAuth JWT access-token profile: bind tokens to audience and scope

RFC 9068 defines standard JWT access-token claims and requires scopes to have meaning for the resource identified by the audience. This supports narrow broker-specific tokens rather than giving a runtime process broad organization permissions.

Source:
- RFC 9068: https://www.rfc-editor.org/rfc/rfc9068.html

These sources establish patterns and concepts; they do not prescribe our product's final identity model.

## 3. Two models compared

### Model A — RuntimeWorker is a Principal

Advantages:
- all actors share a generic principal reference;
- worker identity can appear directly in actor fields;
- the runtime process can have a distinct cryptographic identity.

Costs/risks:
- ephemeral processes become global identity-registry rows;
- subtype completeness and lifecycle triggers become more complex;
- accidental membership/role grants become possible unless every path excludes workers;
- claim creation has a circular dependency between worker principal, attempt and generation;
- audit may confuse the process identity with the durable agent that was assigned the work;
- token revocation and generation fencing still require the broker/database; the principal row alone grants no safe execution semantics.

### Model B — RuntimeWorker is a WorkerInstance, not a Principal

Durable principals remain:
- HumanUser
- AgentIdentity
- ServicePrincipal

A WorkerInstance is an execution-scoped entity:
- worker_instance_id;
- organization_id;
- task_execution_run_id;
- execution_attempt_id;
- generation;
- runtime_instance/container reference;
- runtime image/attestation metadata;
- credential reference/JTI;
- issued_at, expires_at, revoked_at, status.

ExecutionAttempt records the durable AgentIdentity responsible for the run and the WorkerInstance that performed this attempt.

Advantages:
- ephemeral processes do not enter the workforce identity registry;
- no worker membership or role assignment exists to misconfigure;
- one-to-one attempt/generation binding is explicit in the execution domain;
- audit can separately record responsible agent principal and executing worker instance;
- claim transaction can create WorkerInstance and ExecutionAttempt without creating a generic identity principal.

Costs/risks:
- broker must authenticate WorkerInstance and resolve its attempt/agent relationship;
- generic actor columns cannot use WorkerInstance as a principal; audit schema needs separate actor and execution-context fields;
- workload credential issuance, rotation, revocation and broker checks must be implemented.

## 4. Recommendation

Prefer Model B: represent the runtime process as an attempt-scoped WorkerInstance, not a Principal.

The durable AgentIdentity remains the actor for delegated work. The WorkerInstance proves which runtime process is presenting a request and which attempt/generation it belongs to. The broker authorizes the requested action using the AgentIdentity's current grants/delegation plus the attempt's immutable manifest and generation.

Suggested request authorization:
1. Validate workload credential signature, issuer, exact audience, expiry and token ID.
2. Resolve WorkerInstance from the credential's immutable subject/reference.
3. Verify WorkerInstance is active and bound to the exact organization, task execution run, attempt and generation.
4. Load the canonical ExecutionAttempt and TaskExecutionRun.
5. Verify the run still points to this attempt/generation and the attempt remains in an allowed state.
6. Resolve the durable AgentIdentity from the attempt.
7. Re-evaluate the agent's current membership, task grant, delegation, action scope, budget and approval.
8. Execute the provider operation only through the broker and record an ExternalAction receipt.

A signed short-lived broker token with an exact tool-broker audience and narrow attempt capabilities is a candidate. SPIFFE/SPIRE is an optional future workload identity provider, not an MVP dependency. Do not place long-lived signing keys or provider credentials in the agent workspace. Do not expose a broad bearer token to model context.

Audit should distinguish:
- `actor_principal_id`: durable AgentIdentity (or authenticated human/service);
- `worker_instance_id`: runtime process;
- `execution_attempt_id` and `generation`: exact execution authority;
- `delegation_id`, `policy_decision_id` and `approval_id`: why the action was permitted.

## 5. Required proof before adopting Model B

1. Update the principal registry to three durable kinds only.
2. Add a WorkerInstance table with attempt/generation uniqueness and lifecycle.
3. Define the workload credential format, issuer/key custody, exact audience, expiry, rotation and revocation behavior.
4. Prove that a copied credential cannot act after generation fencing or grant revocation.
5. Prove that a worker cannot change organization, agent, task, attempt, generation or scope claims.
6. Prove that a runtime worker cannot access PostgreSQL or provider APIs directly.
7. Prove audit attribution remains clear when one agent has multiple sequential attempts.
8. Revisit the PostgreSQL subtype proof and identity authorization matrix.
9. Keep a provider-neutral interface so SPIFFE/SPIRE can be added later if deployment needs justify it.

## 6. Alternative-model proof added

A disposable PostgreSQL proof for Model B now exists at `docs/implementation/worker-instance-alternative-model-proof-v0.1.md`. It uses an isolated `worker_model` schema with three durable principal kinds and a separate WorkerInstance entity. It checks attempt/generation/organization binding, one worker per attempt, membership separation, broker-audience/expiry structure and audit attribution to the assigned AgentIdentity. The proof is wired into CI; do not claim it passes until the corresponding workflow run is observed.

The proof deliberately does not implement credential signature verification, replay protection, live revocation, broker authorization or runtime network isolation.

## 7. Decision status and scope

This is a recommendation, not an approved schema change. The current RuntimeWorker-principal prototype remains useful as a proof of deferred subtype integrity, but it must not be treated as a final production model.

Do not implement the atomic claim repository until this identity decision and the worker-credential delivery/replay strategy are resolved.
