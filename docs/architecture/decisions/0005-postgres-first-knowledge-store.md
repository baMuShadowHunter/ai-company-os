# ADR 0005: PostgreSQL-first canonical knowledge store with replaceable retrieval adapters

- Status: Proposed; requires prototype and workload validation
- Date: 2026-12-03

## Context

The Knowledge Factory needs transactional canonical records for companies, sources, source objects, revisions, ACL grants, ingestion runs, checkpoints, tombstones and retrieval audit. It also needs lexical and semantic retrieval. A separate vector/search service may improve specialized retrieval scale, but creates cross-service consistency, authorization propagation, backup and operational boundaries.

## Decision proposal

Use PostgreSQL as the first canonical relational store to prototype. Evaluate pgvector as the initial semantic retrieval implementation in the same database, behind a Company OS-owned retrieval interface.

Canonical source identity, versions, ACLs, lifecycle, provenance and ingestion state remain relational and authoritative. Chunks and embeddings are derived records tied to a canonical source revision and can be rebuilt. Search/vector metadata filters only narrow candidate retrieval; they do not define user authority.

The authenticated principal and authorization decision are supplied by trusted server-side Company OS code. Model output cannot supply identity, tenant, roles or ACL predicates.

Add PostgreSQL row-level security (RLS) as defense in depth on tenant-scoped canonical tables where appropriate. The application runtime role must not own protected tables, be superuser or have BYPASSRLS; policies must be tested under the real connection-pool and transaction model. Consider FORCE ROW LEVEL SECURITY to subject table owners to policies. RLS does not replace explicit application authorization or retrieval-service tests.

Do not adopt Qdrant or OpenSearch in the first implementation by default. Keep an adapter boundary and introduce a separate engine only after representative benchmarks demonstrate that PostgreSQL misses agreed latency, recall, scale, relevance or operational requirements.

## Alternatives

### Qdrant

Strong specialist vector retrieval, payload filtering, hybrid dense/sparse/multivector capabilities and configurable multitenancy. Not selected as the initial canonical store because it does not replace the relational source of truth and introduces another service and ACL synchronization boundary. Retain as a benchmark/scale-out candidate.

### OpenSearch

Strong search-oriented capabilities and document-level security. Retain as a candidate if lexical search, analytics or search-cluster scale justify it. DLS semantics and write permissions require careful review; it does not replace canonical Company OS authorization.

### Separate relational DB + vector DB immediately

Not selected for the initial prototype because it adds distributed consistency, ACL propagation, deletion reconciliation, backup and monitoring before workload evidence requires it.

## Connector proposal

Define a Company OS-owned connector contract and ingestion lifecycle. Evaluate Airbyte CDK selectively for supported source extraction, incremental streams, pagination and checkpoints. Do not assume Airbyte owns Company OS ACL mapping, revocation semantics, tombstones, provenance, live operational reads or final authorization.

## Consequences

Positive:
- One transactional source of truth for core domain and knowledge metadata.
- Lower initial operational complexity.
- Retrieval engine can be replaced without changing canonical source records.
- Clear authorization boundary independent of model and search engine.

Costs:
- PostgreSQL may eventually need workload separation or specialized search infrastructure.
- pgvector approximate search under selective filters requires recall testing.
- RLS policies, transaction-local identity context and pool reuse require security tests.
- Connector lifecycle and source permission semantics remain Company OS responsibilities.

## Required validation before approval

- Prototype schema and migrations for canonical source/revision/ACL/run/checkpoint/tombstone records.
- RLS tests using the actual least-privilege runtime role and pooled connections.
- Cross-tenant and cross-user retrieval tests across all retrieval surfaces.
- Exact-vs-HNSW recall/latency benchmark under realistic ACL selectivity.
- Compare PostgreSQL against Qdrant and OpenSearch only using a representative corpus and agreed metrics.
- Verify backup/restore, reindex/rebuild, deletion and ACL-revocation workflows.
- Define source connector contract and test idempotent incremental sync, partial failures and tombstones.

## References

- [Knowledge storage and connector options research](../../research/knowledge-storage-and-connectors-2026-12-03.md)
- [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [pgvector](https://github.com/pgvector/pgvector)
- [Qdrant multitenancy](https://qdrant.tech/documentation/manage-data/multitenancy/)
- [OpenSearch document-level security](https://docs.opensearch.org/latest/security/access-control/document-level-security/)
- [Airbyte connector development](https://github.com/airbytehq/airbyte/blob/master/docs/platform/connector-development/README.md)
