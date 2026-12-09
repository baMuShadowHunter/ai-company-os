# ADR 0010: Model runtime workers as attempt-scoped WorkerInstances

- Date: 2026-12-03
- Status: Proposed — CEO review required before schema changes
- Decision owners: Founder/CEO approval; architecture owner to validate implementation proof
- Related: ADR 0002, ADR 0003, ADR 0006, ADR 0007, ADR 0009, runtime worker identity model review, identity/authorization contract, atomic execution claim contract

## Context

The current identity implementation contract includes RuntimeWorker as a fourth Principal kind. The PostgreSQL proof validates the mechanics of a registry-plus-subtype model, including deferred subtype integrity.

However, a runtime process is ephemeral execution infrastructure, not a durable company employee. The durable AgentIdentity is the actor to whom the task is delegated. A process/container performs one attempt under a narrow execution capability. Treating each process as a Principal may create unnecessary identity-registry, membership and audit complexity.

Research on Paperclip's adapter/agent-run separation, OpenHands' isolated conversation runtime, SPIFFE workload identity and RFC 9068 audience/scope-bound access tokens supports keeping organizational principal identity separate from process/workload identity. These are architectural patterns, not product requirements.

See:
- `docs/research/runtime-worker-identity-model-review-2026-12-03.md`

## Proposed decision

Prefer three durable Principal kinds:
- HumanUser
- AgentIdentity
- ServicePrincipal

Represent a runtime process as an attempt-scoped `WorkerInstance`, not a Principal.

WorkerInstance should be bound to:
- organization;
- TaskExecutionRun;
- ExecutionAttempt;
- generation;
- runtime instance/container;
- runtime image/attestation metadata where available;
- short-lived credential reference/JTI;
- lifecycle/expiry/revocation.

ExecutionAttempt stores both:
- `agent_principal_id`: durable AgentIdentity responsible for the work;
- `worker_instance_id`: runtime process that executed this attempt.

The broker authenticates WorkerInstance, resolves the associated attempt and AgentIdentity, checks current generation and then authorizes the action using the AgentIdentity's current grants/delegation and the attempt's immutable manifest. WorkerInstance receives no organization role or normal workforce membership.

A broker-issued short-lived credential with an exact tool-broker audience and narrow attempt capabilities is the MVP candidate. SPIFFE/SPIRE remains an optional future provider, not an MVP dependency.

## Consequences

Positive:
- ephemeral runtime processes do not pollute the durable principal registry;
- worker instances cannot accidentally receive workforce roles/memberships;
- process authentication and organizational authorization are distinct;
- audit records can attribute responsibility to the AgentIdentity while preserving runtime/attempt provenance;
- claim persistence no longer needs to create a generic Principal merely to start a process.

Costs:
- broker must resolve and validate WorkerInstance → attempt → AgentIdentity;
- audit schema needs separate actor and execution-context fields;
- credential issuance, rotation, expiry, revocation and replay handling become explicit requirements;
- the existing four-kind principal proof must be revised if this ADR is accepted.

## Required proof

A disposable alternative-model PostgreSQL proof has been added at `docs/implementation/worker-instance-alternative-model-proof-v0.1.md` and `db/proof/worker-instance/`. It is included in the `dev` CI workflow; its result must be checked before treating the relational proof as passed. It does not prove credential cryptography, runtime revocation, broker enforcement or network isolation.

1. Add WorkerInstance relational constraints tying exactly one worker to one attempt/generation.
2. Define credential issuer, key custody, audience, expiry, rotation, revocation and idempotent delivery.
3. Prove a copied credential is rejected after fencing or grant revocation.
4. Prove caller cannot forge organization, agent, task, attempt, generation or scope.
5. Prove runtime process has no direct database/provider credential access.
6. Verify audit attribution and separation of duties.
7. Update identity contract, authorization matrix, database blueprint and PostgreSQL proof.

## Not decided

- JWT/SVID/mTLS/opaque token format.
- Credential issuer implementation and key management.
- Runtime isolation provider and workload attestation.
- Whether SPIFFE/SPIRE is ever warranted.
- Exact token lifetime and renewal protocol.
- Whether one WorkerInstance can ever span multiple attempts (default proposal: no).

This ADR is proposed. Do not change the production principal model or build claim migrations until the CEO approves the model and the credential proof passes.
