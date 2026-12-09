# ADR 0008 — PostgreSQL-first transactional outbox and inbox

- Date: 2026-12-03
- Status: Proposed; requires CEO review before implementation
- Related: ADR 0003, ADR 0005, ADR 0007, reliable-event-delivery-and-idempotency-contract-v1.md

## Context

The Company OS must reliably propagate committed task, workflow, attempt, approval and external-action state changes to dispatchers and consumers despite process crashes, duplicate delivery, network partitions and uncertain provider outcomes.

Publishing directly to a broker after a database commit creates a dual-write gap. Publishing before commit can expose an event for a transaction that later rolls back. A distributed queue alone does not solve this atomicity problem.

## Decision proposal

For the first implementation, use a PostgreSQL-backed transactional outbox and consumer inbox behind transport-neutral interfaces.

- Write canonical aggregate state, audit event and outbox event in one database transaction.
- Relay outbox events at least once using bounded leases and retries.
- Deduplicate each durable consumer with a unique inbox key, committed atomically with the consumer's local state change.
- Enforce aggregate ordering using aggregate versions/sequences; do not assume global ordering.
- Maintain a separate external-action ledger for provider writes.
- Use stable idempotency keys, request hashes and provider reconciliation for ambiguous outcomes.
- Re-check current task generation, grants and approval at the broker boundary before consequential side effects.
- Quarantine poison events and provide audited replay/reconciliation operations.
- Do not introduce Kafka/RabbitMQ/Redis Streams or a managed broker until load, fan-out, latency or independent deployment requirements justify it.

## Important non-guarantee

This proposal does not claim exactly-once delivery or exactly-once execution across PostgreSQL and external providers. The intended model is at-least-once delivery with idempotent local processing and explicit reconciliation of external side effects.

## Alternatives considered

1. **Direct database write then publish:** rejected because a crash between the two operations loses notification; publishing before commit can announce rolled-back state.
2. **Broker-first event publication:** rejected as canonical authority because it cannot atomically commit the Company OS domain state.
3. **Adopt a broker immediately:** deferred; introduces operational components without demonstrated first-slice need.
4. **CDC/logical decoding from day one:** viable alternative, but deferred until operational complexity and replay requirements are benchmarked against a polling relay.
5. **Full event sourcing:** not implied by an outbox. Canonical relational state remains authoritative; event sourcing requires a separate explicit decision.

## Consequences

Positive:
- Prevents the database/broker dual-write gap for local state transitions.
- Makes duplicate delivery expected and testable.
- Keeps first deployment operationally small.
- Creates a durable audit path from command to provider receipt.

Costs:
- Requires outbox relay monitoring, retention, cleanup and backpressure handling.
- Consumers must implement inbox deduplication and sequence checks correctly.
- External providers still require endpoint-specific idempotency/reconciliation.
- PostgreSQL polling load and event volume must be measured.

## Required validation before approval

- Failure-injection tests in the reliable event delivery contract pass.
- Concurrent relay and consumer tests prove no duplicate local business effect.
- Aggregate ordering and gap recovery are demonstrated.
- Provider timeout-after-write tests prove reconciliation before retry.
- RLS and tenant isolation tests cover outbox, inbox and action ledger.
- Throughput, lag, storage growth and recovery time are measured on representative workloads.

## References

- [Reliable event delivery and idempotency contract v1](../reliable-event-delivery-and-idempotency-contract-v1.md)
- [AWS transactional outbox pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)
- [PostgreSQL SELECT locking clause](https://www.postgresql.org/docs/18/sql-select.html)
- [AWS Well-Architected idempotency guidance](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel04-bp04.html)
