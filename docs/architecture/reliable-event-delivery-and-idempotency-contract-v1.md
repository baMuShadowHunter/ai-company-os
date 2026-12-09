# Reliable event delivery and idempotency contract v1

- Date: 2026-12-03
- Status: Proposed implementation contract; PostgreSQL-first option, not yet an approved runtime choice
- Related: state-machines-v1.md, control-plane-execution-api-contract-v1.md, ADR 0003, ADR 0005, ADR 0007

## 1. Purpose

The Company OS must remain correct when processes crash, messages are redelivered, networks time out, workers restart, or an external provider completes an action but its response is lost.

This contract defines how canonical database changes create durable events, how consumers deduplicate them, how dispatch retries work, and how external side effects are reconciled.

Core rule: **at-least-once delivery + idempotent processing + durable evidence**. Do not promise exactly-once execution across independent systems.

## 2. Failure model and guarantees

Assume all of the following can happen:
- A process crashes before or after a database commit.
- A process crashes after publishing a message but before marking it published.
- A consumer receives the same event multiple times.
- Events arrive late or out of order.
- A network timeout occurs after a provider has already performed a write.
- A worker resumes after its lease expired and another generation owns the task.
- A database transaction is rolled back after application code prepared an event.
- A downstream service is unavailable for an extended period.

Required guarantees:
1. A committed canonical state transition and its outbox event are atomic in one database transaction.
2. A rolled-back state transition produces no committed outbox event.
3. Outbox delivery is at least once; duplicate publication is expected and safe.
4. Each consumer applies a given event at most once to its own transactional state, using an inbox/dedup record committed atomically with that state change.
5. Per-aggregate ordering is explicit and validated with aggregate sequence/version, not assumed from broker arrival order.
6. A provider write with an uncertain outcome is reconciled before a retry can create another effect.
7. Stale attempt generations cannot create new external side effects even if an old worker is still running.
8. Poison events are visible and recoverable; they are never silently discarded.

These are local guarantees. A database transaction cannot atomically commit a write in PostgreSQL and a separate write in GitHub, Slack, or a message broker.

## 3. Recommended first implementation shape

Start with PostgreSQL-backed outbox and inbox tables in the control-plane database. Keep the interfaces transport-neutral so a broker or CDC relay can be added after measured need.

Do not introduce Kafka, RabbitMQ, Redis Streams, or a managed queue merely to implement the first vertical slice. A database-backed relay is simpler to operate at the current scale and keeps the canonical transaction boundary clear. Re-evaluate when throughput, fan-out, latency, or independent consumer deployment demonstrates a need.

Logical flow:

```text
Command / API
    |
    v
Control-plane transaction
  - validate actor + policy
  - update canonical aggregate
  - append audit event
  - insert outbox event
    |
    v
Outbox relay (leased batch)
    |
    v
Transport / internal dispatcher
    |
    v
Consumer inbox transaction
  - insert event_id (unique)
  - validate aggregate sequence
  - apply local state change
  - append consumer outcome
    |
    v
Next workflow step / notification / projection
```

The outbox relay is delivery infrastructure, not business authority. It cannot independently authorize a task, tool call, approval, or provider write.

## 4. Canonical event envelope

Every event should include:
- event_id: globally unique UUID/ULID generated once by the producer;
- event_type and schema_version;
- organization_id: server-derived and validated;
- aggregate_type, aggregate_id and aggregate_version;
- occurred_at: producer timestamp for diagnostics, not ordering authority;
- recorded_at: database timestamp;
- correlation_id and causation_id;
- actor_kind and actor_id (human, agent, service or system);
- workflow_run_id, task_id, task_execution_id and attempt_id when applicable;
- attempt_generation when applicable;
- payload: minimal event facts, not a full mutable database row;
- payload_hash;
- trace context where available.

Never trust worker-supplied organization, actor role, approval status or permission claims. Those values are resolved from authenticated server-side records.

Events are immutable facts. Do not edit an event payload after publication; emit a compensating/correction event with a new ID and causal link.

## 5. Transactional outbox

### Write path

Within the same PostgreSQL transaction:
1. Authenticate and authorize the command.
2. Lock or compare-and-swap the relevant aggregate version.
3. Apply the canonical state transition.
4. Increment aggregate_version.
5. Append the audit record.
6. Insert one or more outbox rows with stable event IDs and aggregate sequence.
7. Commit.

If any step fails, the transaction rolls back as a whole.

Application code must not commit the business row and then separately call a broker publish function as the only event record. That is the dual-write failure the outbox prevents.

### Relay claim and publish

- Claim a bounded batch using row locks and a short lease.
- PostgreSQL `FOR UPDATE SKIP LOCKED` is a candidate for queue-like concurrent claiming; it intentionally provides a queue-oriented, not globally consistent, view.
- Commit the claim before network publication; do not hold database row locks while waiting on a remote broker.
- Publish with stable event_id as message ID/idempotency key where supported.
- Mark delivered only after the transport acknowledges publication.
- If the relay crashes after publication but before marking delivered, it republishes. Consumers must deduplicate.
- A relay lease expiry permits another relay to retry; it does not prove the old relay process stopped.
- Use bounded batch size and bounded publish concurrency.

### Ordering

The default requirement is ordering within one aggregate, not global ordering across the company.

- Allocate monotonically increasing aggregate_version in the same transaction as the state change.
- Include aggregate_version in each event.
- A consumer that requires ordered application stores last_applied_version and detects duplicates, gaps and stale versions.
- Do not let a later event silently overwrite an earlier state transition.
- If a consumer receives version N+2 while expecting N+1, buffer/retry or mark the aggregate stream blocked; do not invent missing state.
- Events for unrelated aggregates may be processed concurrently.

## 6. Consumer inbox and idempotent processing

Each durable consumer maintains an inbox/processed-event table with a unique key on (consumer_name, event_id). For tenant-scoped systems, organization_id is also stored and checked, but it must not weaken event ID uniqueness or authorization.

Consumer transaction:
1. Validate message schema and authenticated producer/transport.
2. Insert inbox receipt with event_id and consumer_name.
3. If the unique key already exists, return the previously recorded outcome without repeating the business effect.
4. Validate organization, aggregate identity, expected version and current policy.
5. Apply the consumer's local state change.
6. Store outcome/result metadata.
7. Commit.

The inbox receipt and the local state change must commit together. Do not mark an event processed in one transaction and apply its business effect in another.

If processing requires a slow external call, do not hold the inbox transaction open. Instead, atomically create a durable local work item/outgoing command, commit the inbox receipt, and let a separately leased executor perform the external operation with its own idempotency and reconciliation protocol.

Deduplication retention must exceed the maximum redelivery/replay window. For high-impact actions, retain a durable action ledger beyond ordinary broker retention.

## 7. External action ledger and provider reconciliation

An event inbox does not make a GitHub write idempotent. External systems have independent state and failure semantics.

Before a consequential provider write, create an ExternalAction record containing:
- action_id and organization_id;
- actor and originating task/attempt/generation;
- provider and installation/account identity;
- action_type and exact target resource;
- canonical request hash and redacted request metadata;
- stable idempotency_key;
- expected target version / precondition where supported;
- approval_request_id and approved_payload_hash where required;
- state, timestamps, attempt count and reconciliation status.

Suggested states:
- Proposed
- Authorized
- Dispatching
- OutcomeUnknown
- Confirmed
- Rejected
- ReconciliationRequired
- Cancelled

Execution protocol:
1. Broker authenticates the attempt and checks current fencing generation.
2. Broker re-checks current resource grant and policy.
3. Broker validates approval against exact target and payload hash.
4. Broker reserves the action idempotently; the same key + same request hash returns the same action record.
5. The same key with a different request hash is rejected as an idempotency conflict.
6. Broker performs the provider operation using provider idempotency support or a conditional request when available.
7. Persist provider response/receipt and resulting object IDs.
8. On timeout or connection loss after dispatch, mark OutcomeUnknown and reconcile by querying provider state before another write.
9. If the provider cannot support idempotency or conditional writes, serialize by target/action identity and use read-before-retry reconciliation; surface ambiguity for human review where safe determination is impossible.

Do not generate idempotency keys from timestamps. Use a stable action identity scoped to organization + provider + operation, with a canonical request hash.

Approval is not transferable to a modified action. Any changed target, branch, commit, environment or payload hash requires a new approval.

## 8. Retry policy

Retries are policy decisions, not an automatic reaction to every exception.

Classify outcomes:
- Transient transport/service failure: retry with exponential backoff and full jitter, bounded by max attempts and task deadline.
- Rate limit: honor provider retry guidance and shared provider budget.
- Authentication/permission denial: do not retry blindly; revalidate grant/credential and surface a policy failure.
- Validation/schema/business conflict: permanent until input or state changes.
- Unknown external write outcome: reconcile first; never blind retry.
- Poison event or incompatible schema: quarantine and alert; no infinite hot loop.

Every retry records:
- attempt number;
- classified error code;
- next retry time;
- backoff decision;
- prior action/event ID;
- policy version and exhausted budget outcome.

Use a retry budget at both workflow and provider levels to prevent retry storms. Backoff must include jitter so many agents do not synchronize after an outage. Dead-letter/quarantine is an operational state requiring inspection and controlled replay, not deletion.

## 9. Cancellation, leases and stale workers

- Cancellation first commits canonical cancellation/revocation and increments or invalidates the attempt generation.
- Worker termination is best effort.
- Broker checks current generation immediately before each external side effect.
- A stale worker may emit diagnostics, but cannot mutate canonical task state or invoke privileged tools.
- Outbox events created by a valid transaction remain durable even if the originating worker later crashes.
- A cancellation event delivered late cannot resurrect a task; consumers enforce state transition guards and aggregate versions.
- A retry creates a new attempt generation, not a replay of old authority.

## 10. Suggested logical schema

Names and SQL types are provisional; final DDL follows database selection and schema review.

### outbox_events

- id UUID primary key
- organization_id UUID not null
- aggregate_type text not null
- aggregate_id UUID not null
- aggregate_version bigint not null
- event_type text not null
- schema_version integer not null
- payload jsonb not null
- payload_hash bytea not null
- correlation_id UUID
- causation_id UUID
- occurred_at timestamptz
- recorded_at timestamptz not null default clock_timestamp()
- available_at timestamptz not null default clock_timestamp()
- published_at timestamptz
- lease_owner text
- lease_expires_at timestamptz
- delivery_attempts integer not null default 0
- last_error_code text

Indexes/constraints:
- unique (organization_id, aggregate_type, aggregate_id, aggregate_version, event_type) only if the domain guarantees one event of a type per aggregate version; otherwise use an explicit event ordinal or unique event ID only.
- partial index on (available_at, recorded_at) where published_at is null.
- index on (organization_id, aggregate_type, aggregate_id, aggregate_version).

### consumer_inbox

- consumer_name text not null
- event_id UUID not null
- organization_id UUID not null
- aggregate_type text not null
- aggregate_id UUID not null
- aggregate_version bigint not null
- received_at timestamptz not null
- processed_at timestamptz
- outcome text not null
- error_code text
- primary key (consumer_name, event_id)

### external_actions

- action_id UUID primary key
- organization_id UUID not null
- provider text not null
- provider_account_id text not null
- action_type text not null
- target_resource text not null
- idempotency_key text not null
- request_hash bytea not null
- task_id UUID
- attempt_id UUID
- attempt_generation bigint
- approval_request_id UUID
- approved_payload_hash bytea
- state text not null
- provider_object_id text
- provider_receipt jsonb
- created_at timestamptz not null
- updated_at timestamptz not null
- unique (organization_id, provider, provider_account_id, idempotency_key)

Do not store raw secrets or full sensitive provider payloads in these tables. Apply tenant RLS, append-only audit policy and retention controls.

## 11. Observability and operations

Required metrics:
- oldest unpublished outbox age;
- pending outbox count and delivery attempts;
- publish success/failure rate;
- consumer lag and oldest unprocessed event age;
- duplicate event count;
- sequence gap / out-of-order count;
- retry count by provider/error class;
- quarantined event count and age;
- OutcomeUnknown external action count and age;
- reconciliation success/failure rate;
- stale-generation broker denials.

Every event/action should be traceable from CEO command → task → workflow → attempt → outbox event → consumer receipt → external action → provider receipt → evidence artifact.

Provide controlled operator actions: inspect, pause, retry, quarantine, replay and reconcile. Replay must preserve original event ID and include a replay audit record; it must not bypass current authorization or state guards.

## 12. Required failure-injection tests

1. Roll back canonical update: no outbox event is visible.
2. Commit canonical update then crash before relay: event is eventually published.
3. Publish event then crash before marking published: duplicate is delivered and consumer effect occurs once.
4. Deliver the same event concurrently to two consumer instances: one durable effect.
5. Deliver aggregate versions out of order: no state regression; gap is visible.
6. Consumer crashes before transaction commit: inbox and local state both roll back.
7. Consumer commits then crashes before acknowledgement: redelivery is deduplicated.
8. Provider performs write but response is lost: action enters OutcomeUnknown and reconciles without duplicate write.
9. Same idempotency key with changed request hash: rejected.
10. Worker generation changes during execution: broker rejects old generation.
11. Grant revoked after worker starts: next broker operation is denied.
12. Poison event: quarantined, alert raised, controlled replay possible.
13. Retry storm simulation: jitter and budgets bound request volume.
14. Database outage: no unrecorded privileged action is issued.
15. RLS tests: cross-organization outbox, inbox and action records are inaccessible.

## 13. Adoption and unresolved choices

Proposed first slice:
- PostgreSQL transaction + outbox table;
- small internal relay process;
- inbox table for each durable consumer;
- action ledger for GitHub writes;
- provider reconciliation adapter;
- no external broker until measurements justify one.

Open decisions:
- Polling relay vs PostgreSQL logical decoding/CDC.
- Poll interval, lease duration, batch size and retention based on load tests.
- Whether the first deployment needs a broker for worker events or can use authenticated HTTP with durable inbox.
- Which GitHub operations expose sufficient idempotency/conditional semantics; verify per endpoint.
- Whether event history should later become a full event store. An outbox is not automatically event sourcing.

## 14. Sources

- AWS Prescriptive Guidance, Transactional outbox pattern: https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html
- PostgreSQL 18 SELECT locking clause, including SKIP LOCKED queue use and its inconsistent-view warning: https://www.postgresql.org/docs/18/sql-select.html
- AWS Well-Architected, Make mutating operations idempotent: https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp04.html
- AWS Builder Center, Reliable microservices with SQS and the outbox pattern (consumer inbox example): https://builder.aws.com/content/3JoT1IGGqqckc82pZpWlBuRClcP/building-reliable-microservices-with-amazon-sqs-and-the-outbox-pattern
- AWS Builder Center, Dual-write limitations and ordering/retention considerations: https://builder.aws.com/content/3LQDVpSimZohBSEHp5kibrwXcjK/the-dual-write-dilemma-engineering-reliab

These sources establish patterns and failure modes; they do not prove that any particular broker or AWS service should be adopted by this project.
