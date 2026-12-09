# ADR 0004: Hybrid Knowledge Factory with Canonical Source Records

- **Status:** Proposed baseline; storage and connector frameworks not selected
- **Date:** 2026-12-03

## Context

The Company OS needs organization-specific knowledge from documents, conversations, repositories and business systems. Some facts are historical and benefit from central indexing; other facts are volatile operational state and must be read from the authoritative application.

A vector index is useful for semantic retrieval, but it is not an adequate source of truth for document identity, permissions, revisions, deletions, connector cursors or audit history.

## Decision proposal

Adopt a Hybrid Knowledge Factory with two distinct data paths.

### Historical knowledge path

Synchronize approved historical content into a canonical knowledge model. Preserve source identity, version, provenance, access grants, timestamps, deletion state and connector run history. A lexical/vector search index is a derived read model that can be rebuilt from canonical records.

### Live operational path

For current status, pending work, progress and other rapidly changing facts, query the authoritative source system through a read-only, scoped adapter at request time. If live access fails, report that the current value could not be verified. Do not silently substitute a stale indexed snapshot.

### Ownership boundaries

The Company OS owns:
- Source registry and approved connection scopes.
- Canonical source-object and version identities.
- Normalized access principals and source-derived grants.
- Ingestion run/checkpoint/deletion state.
- Knowledge scopes (company, department, project, course, task and collections).
- Retrieval policy, provenance, citations and retrieval audit.

A connector owns source-specific extraction and cursor semantics, not final user authorization. A search/vector store owns retrieval acceleration, not canonical permissions or source truth.

## Retrieval authorization contract

Every content-returning path must apply the same server-side authorization policy. The identity comes from authenticated user/task context, never from a model-generated user ID or ACL filter.

The mandatory scope is:

authenticated identity AND company/tenant boundary AND source ACL AND requested knowledge scope AND document lifecycle state

Requested project/course/department scope may narrow retrieval but can never grant access beyond source ACL.

For sensitive sources, access must be revalidated or fail closed when the permission snapshot exceeds its defined freshness SLA. Permission-sync failure must not silently widen access or publish a partial ACL snapshot.

## Consequences

Positive:
- Historical context and live operational truth are not confused.
- Search technology can change without migrating the canonical knowledge model.
- Source permissions, provenance and deletion become first-class product data.
- New courses, departments and source systems can be introduced without hardcoding them into one chatbot prompt.

Costs:
- Requires connector lifecycle, permission synchronization, reconciliation and freshness monitoring.
- A relational canonical model plus derived index introduces synchronization work.
- Live adapters require source-specific API permissions, rate limits and availability handling.

## Alternatives considered

- **Vector database as the only knowledge store:** rejected; it cannot be the sole authority for source identity, access grants, revisions, deletion and audit.
- **Copy all operational data into RAG and answer from it:** rejected for current status because it can become stale and misleading.
- **Query every source live for all historical questions:** rejected as the only path because it creates latency, rate-limit and cross-system availability dependencies.
- **Adopt Onyx as the complete Knowledge Factory:** not selected; its permission-sync implementation has Enterprise Edition licensing and our organization-specific policy/domain model remains our responsibility.

## Required tests

- Cross-user and cross-company retrieval is denied across chat, search, tools, previews and exports.
- Revoked source permissions stop retrieval within a documented source-specific SLA.
- Partial permission sync cannot replace a complete ACL generation.
- Failed fetch does not imply deletion; confirmed deletion does remove content from retrieval.
- Live-source outage is reported as unavailable, not answered with stale status.
- Every citation resolves to the exact source object and revision used.
- Project/course/department scope narrows results but cannot override source ACL.
- Search index can be rebuilt from canonical source records without losing permission or provenance state.

## Open questions

- First source systems and their supported permission APIs.
- Single-user/single-company prototype versus multi-company design from day one.
- Revocation SLA by data classification.
- Retention/deletion behavior for source disconnects and source deletions.
- Parsing requirements for PDFs, scanned documents, tables and multilingual content.
- Choice of relational store, vector index and connector framework after representative benchmarks.

## References

- [Knowledge Factory architecture research](../../research/knowledge-factory-architecture-research-2026-12-03.md)
- [Onyx connector documentation](https://github.com/onyx-dot-app/onyx/blob/main/documentation/overview/core_features/connectors.mdx)
- [Haystack DocumentStore](https://docs.haystack.deepset.ai/docs/document-store)
- [RAGFlow quickstart](https://ragflow.io/docs)
