# Knowledge storage and connector options — research note

- Date: 2026-12-03
- Branch: dev
- Status: Evidence review; no database or connector framework approved

## Executive finding

The best first prototype to benchmark is PostgreSQL as the canonical relational store, with pgvector as an optional derived retrieval index in the same database. Keep source identity, revisions, ACLs, ingestion runs, cursors, tombstones and audit records relational. Keep chunks and embeddings rebuildable and tied to canonical revision IDs.

This is a provisional recommendation, not a final approval. It reduces early infrastructure and consistency boundaries while leaving an adapter seam for Qdrant or OpenSearch if measured workload requires a separate search engine.

No vector-store metadata filter should be the sole authorization boundary. Company OS policy must decide access from the authenticated principal and canonical grants; search filters only narrow candidates.

## 1. PostgreSQL + pgvector

### Evidence

- PostgreSQL row-level security (RLS) can restrict rows returned and rows modified. With RLS enabled and no applicable policy, normal access is default-deny. Table owners are typically exempt unless row security is forced; superusers and roles with bypass privileges are also privileged. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
- pgvector supports exact nearest-neighbor search and approximate HNSW / IVFFlat indexes. Exact search offers perfect recall; approximate search trades recall for speed. [pgvector README](https://github.com/pgvector/pgvector).
- pgvector documents that approximate-index filtering happens after the index scan. Selective ACL/tenant filters may return fewer matches than requested. Iterative scans can search further, with bounded scan limits; partial indexes or partitioning may help. [pgvector filtering](https://github.com/pgvector/pgvector#filtering).
- pgvector notes that a shared approximate index can cause one tenant's vectors to affect another tenant's recall/performance; it recommends list partitioning or separate tables for tenant isolation. This is not a substitute for authorization. [pgvector multitenancy](https://github.com/pgvector/pgvector#multitenancy).

### Fit

- Strong fit for business entities, task/approval transactions, source metadata, provenance, ACL snapshots, ingestion checkpoints and audit events.
- One transactional boundary for canonical records and initial chunk/vector metadata.
- Fewer services to deploy, secure, back up and monitor in the first vertical slice.
- Can start with exact vector search for correctness and benchmark HNSW later.

### Risks and controls

- RLS is defense in depth, not a substitute for application authorization. The application runtime role must not own protected tables, be superuser or have BYPASSRLS. Use FORCE ROW LEVEL SECURITY where appropriate; set principal/tenant context transaction-locally; test connection-pool context reset and rollback.
- Never trust model-supplied tenant, user, role or SQL filter.
- Apply server-generated authorization predicates before ranking. Test every path, including hybrid search, snippets, counts, exports and background jobs.
- Benchmark filtered recall with realistic ACL selectivity before enabling approximate indexes.
- RLS does not automatically secure a separately deployed search index.

## 2. Qdrant

### Evidence

- Qdrant supports JSON payload filtering and payload indexes, with compound must/should/must_not conditions. [Payload](https://qdrant.tech/documentation/concepts/payload/) and [payload indexing](https://qdrant.tech/documentation/manage-data/payload/).
- Its multitenancy guidance describes payload partitioning, tenant-aware payload indexes, dedicated shard keys and tiered multitenancy. Dedicated shards suit fewer larger tenants; payload partitioning suits many smaller tenants. [Qdrant multitenancy](https://qdrant.tech/documentation/manage-data/multitenancy/).
- Qdrant notes that shared-shard BM25/IDF statistics can mix tenant corpora unless statistics are scoped separately, affecting relevance even when retrieval filters are present. [Qdrant multitenancy](https://qdrant.tech/documentation/manage-data/multitenancy/).

### Fit and controls

Qdrant is a strong candidate if vector retrieval becomes separately scaled or needs dense, sparse and multivector retrieval. But payload filters are query constraints, not a complete identity/authorization service. Only a trusted retrieval service may construct them from authenticated policy decisions. Canonical ACL and lifecycle remain outside Qdrant; reconcile deletions, revisions and revoked grants, and fail closed if payload generations are stale. It adds another service, backup/restore plan, monitoring and reconciliation boundary.

## 3. OpenSearch

### Evidence

OpenSearch provides document-level security (DLS) for read operations such as search and get, with role queries and user/role substitutions. [OpenSearch DLS](https://docs.opensearch.org/latest/security/access-control/document-level-security/).
The same documentation warns that DLS does not normally restrict write operations: a principal with index/delete permissions may overwrite or delete documents hidden by DLS. It also documents role-combination behavior and Unicode analyzer edge cases that can unintentionally affect access filtering.

### Fit and controls

OpenSearch is worth benchmarking if the product needs substantial lexical search, complex filtering, analytics or a separately operated search cluster. DLS can add defense in depth, but Company OS authorization remains canonical. Test role unions, roles without DLS, field rules, keyword mapping, analyzer behavior and write permissions. It adds cluster and operational burden; do not select it solely because it has DLS.

## 4. Comparative assessment

| Criterion | PostgreSQL + pgvector | Qdrant | OpenSearch |
|---|---|---|---|
| Canonical relational state | Strong | Not its purpose | Not its purpose |
| Vector retrieval | Good; exact and approximate | Specialized strength | Available; benchmark |
| Lexical search | PostgreSQL full-text | Sparse/BM25-style; validate corpus | Search-oriented strength |
| ACL enforcement | App policy + RLS defense in depth | App policy must generate safe filters | DLS can add defense in depth |
| Canonical transaction boundary | Same database | Cross-service reconciliation | Cross-service reconciliation |
| Initial operational complexity | Lowest | Additional service | Additional cluster |
| Recommendation | Benchmark-first baseline | Scale-out/benchmark candidate | Benchmark if lexical needs justify |

This is a qualitative assessment, not a benchmark. No load, latency, recall or cost tests have been run.

## 5. Connector framework assessment

Airbyte connector-development docs describe Connector Builder for common HTTP API sources and a low-code CDK with stream schemas, primary keys, incremental sync, cursors, pagination and partition routing. [Connector development](https://github.com/airbytehq/airbyte/blob/master/docs/platform/connector-development/README.md) and [low-code CDK](https://github.com/airbytehq/airbyte/blob/master/docs/platform/connector-development/config-based/low-code-cdk-overview.md).

These are useful ingestion concepts, but Company OS needs more than extraction: source ACL mapping, identity translation, tombstones, permission revocation, source-version provenance, per-user live queries and authorization-aware retrieval. Do not assume Airbyte provides these end to end.

### Proposed approach

Define a small Company OS-owned connector contract first. Source adapters own:
- OAuth/API authentication through a credential broker;
- source object enumeration and fetch;
- stable source IDs and revision identifiers;
- cursor and incremental sync semantics;
- explicit tombstone/deletion evidence;
- source ACL/group extraction where supported;
- rate-limit and retry classification;
- source-specific live read methods where required.

The Company OS ingestion orchestrator owns:
- durable run state and checkpoints;
- idempotency and duplicate event handling;
- permission-generation publication;
- canonical object/revision upserts;
- reconciliation and deletion policy;
- retry/backoff, dead-letter handling and observability;
- authorization policy, retrieval and audit.

Airbyte may be evaluated as an optional extraction implementation after connector-by-connector permission and lifecycle gap analysis. It must not sit inside the authorization trust boundary.

## 6. Proposed next decision

1. Prototype canonical source/document/revision/ACL/run/checkpoint tables on PostgreSQL, with pgvector behind a retrieval interface.
2. Implement tenant and source ACL predicates in the application retrieval service; optionally add RLS as defense in depth.
3. Benchmark exact retrieval first, then HNSW with realistic selective ACL filters and iterative scans.
4. Compare Qdrant and OpenSearch only if PostgreSQL misses explicit latency, recall, scale or relevance targets.
5. Keep search adapters replaceable; canonical records and ACLs remain authoritative.

## 7. Required acceptance tests

- RLS enabled on tenant-scoped canonical tables; runtime role is not owner, superuser or BYPASSRLS.
- Cross-tenant and cross-user access denied in SQL, API retrieval, snippets, counts, exports and background tasks.
- Connection-pool reuse cannot leak principal/tenant context.
- Model-generated identity and ACL values are ignored.
- ACL revocation takes effect within a defined SLA even if search payload refresh is delayed.
- Stale/missing ACL generation fails closed for protected sources.
- Filtered vector retrieval returns sufficient results under realistic ACL selectivity, or falls back to a correctness-preserving strategy.
- Confirmed deletion/revision replacement removes old chunks; transient errors do not create tombstones.
- Search indexes rebuild from canonical records without losing provenance or ACL behavior.
- Connector retries, duplicate webhooks, cursor restarts and partial syncs are idempotent.

## Open questions

- First two source connectors and their actual ACL APIs.
- Single-company prototype or multi-tenant deployment from day one.
- Document/vector counts, query concurrency, latency and recall targets.
- Retention, legal deletion and audit retention requirements.
- User-level vs group-level vs inherited source permissions.
- Whether scanned-PDF/table extraction requires a specialized parser.
