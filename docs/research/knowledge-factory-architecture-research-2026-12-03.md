# Knowledge Factory: Permission-Aware Ingestion and Retrieval Research

**Research date:** 2026-12-03  
**Working branch:** dev  
**Status:** Research and proposed design; no component selected or integrated.

## 1. Executive conclusion

The Knowledge Factory is not just a vector database or a RAG chatbot. It is an organization data system with four responsibilities:

1. **Source registry and connectors** — know which apps, databases, repositories and document stores are connected, under whose authority, and what can be synchronized.
2. **Canonical knowledge layer** — normalize source objects, preserve provenance/version/deletion state, attach authorization metadata and make historical information searchable.
3. **Retrieval and answer layer** — retrieve only content the requesting person/agent may see, cite the original source and distinguish historical facts from live state.
4. **Live operational query layer** — fetch current status, pending tasks, progress and other changing data from the authoritative application when needed.

This matches the chosen Hybrid Knowledge Factory direction: centralize historical documents and conversations for retrieval, but fetch live operational status from original systems at query time.

**Recommendation:** own the Knowledge Factory's canonical source, permission, provenance, freshness and policy model. Reuse parsing, embedding and retrieval libraries behind interfaces. Do not adopt a complete enterprise-search product as the system of record without a license and security fit review.

## 2. Projects inspected

### 2.1 Onyx — closest full enterprise knowledge/search reference

Repository: https://github.com/onyx-dot-app/onyx

Source-level findings:
- Connectors are separated from chunking, embedding and index writes. A connector yields source documents, hierarchy and failures; a downstream indexing pipeline handles parsing/chunking/indexing.
- Connector interfaces support checkpointed runs, so interrupted ingestion can resume.
- Connector configuration edits are classified by impact: full re-index, scoped backfill, prune or no-op. Scope widening and narrowing are treated differently.
- A prune compares source IDs with indexed IDs; documents that failed to fetch are retained rather than silently deleted.
- Pushed events use an inbox keyed by connector pair and event key to deduplicate deliveries; events are drained through the normal indexing pipeline.
- The document index stores chunks with vectors and metadata, and combines vector and keyword retrieval.
- ACL metadata is stored on indexed chunks. The user's ACL is computed from the authenticated user, and all index search paths are expected to share one central filter builder. Tenant, visibility, ACL and knowledge-scope filters are combined.
- Document sets narrow the knowledge searched; they do not grant access to documents the user cannot otherwise read.
- Permission synchronization records source-level document permissions and external group membership, then metadata sync updates indexed ACLs.

Important security and licensing findings:
- Onyx's own feature map says document permission sync and external group sync are Enterprise Edition only. Community Edition has no equivalent source permission sync.
- The root LICENSE says code outside EE directories is MIT; code under EE directories is under the Onyx Enterprise License. The inspected EE license requires valid subscription terms for production use and restricts distribution.
- The inspected access-control notes describe eventual permission updates: access changes may remain stale until the next permission sync and subsequent index metadata sync. Failed sync can leave old permissions in place; a failed group sync can retain old memberships until a later successful cycle.
- The feature map warns that a custom retrieval path bypassing the central ACL filter can leak data, and every chunk-returning path must apply the appropriate censoring hook.

Assessment:
- Study and reuse as architectural reference: yes.
- Copy the full product: not recommended for our company OS.
- Copy EE permission-sync code: do not do so without a separate license agreement and legal review.
- Adopt core connector/retrieval code: only after dependency, license, data-model and integration review.

Source files inspected:
- .agents/feature-map/components/access-control.md
- .agents/feature-map/components/permission-sync.md
- .agents/feature-map/components/connectors.md
- .agents/feature-map/components/document-index.md
- backend/onyx/document_index/FILTER_SEMANTICS.md
- backend/onyx/document_index/opensearch/search.py
- LICENSE
- backend/ee/LICENSE

### 2.2 Haystack — modular ingestion and retrieval pipeline

Repository: https://github.com/deepset-ai/haystack

Confirmed capabilities:
- Apache-2.0 license.
- DocumentStore abstraction with document IDs, metadata, write/update/delete and filtering.
- Retriever patterns for keyword/BM25 and embedding retrieval.
- Metadata filters can be composed with logical AND/OR and comparison operations.
- Components can be assembled into pipelines rather than adopting a complete company portal.

Assessment:
- Candidate for parsing/normalization/retrieval pipeline experiments.
- Metadata filtering is not a complete authorization system. Our own policy service must derive filters from authenticated identity and enforce them consistently.
- Test the exact selected DocumentStore backend's filter semantics, deletion behavior, consistency and performance.

Sources:
- https://docs.haystack.deepset.ai/docs/document-store
- https://docs.haystack.deepset.ai/docs/3.2/metadata-filtering
- https://github.com/deepset-ai/haystack/blob/main/LICENSE

### 2.3 RAGFlow — document parsing and citation workflow reference

Repository: https://github.com/infiniflow/ragflow

Confirmed capabilities:
- Apache-2.0 repository license.
- Document parsing, chunking, retrieval and citations are included as a platform.
- Quickstart demonstrates uploading a document, parsing it into chunks, asking questions and checking citations.

Assessment:
- Candidate to benchmark for difficult PDFs, tables, scanned documents, layout extraction and citation quality.
- Do not assume its knowledge-base boundary is equivalent to our company/department/role/task authorization model. Verify ACL, tenant isolation, deletion and connector semantics in source before adopting.
- Consider it a parser/evaluation reference rather than the Knowledge Factory control plane.

Sources:
- https://github.com/infiniflow/ragflow/blob/main/LICENSE
- https://ragflow.io/docs

## 3. Design lessons from Onyx

### 3.1 Connector must not own retrieval policy

A connector's job is to retrieve source objects and source metadata. It should not decide what a later user is allowed to see. The canonical knowledge layer should preserve:
- source system and source object ID;
- source tenant/workspace/project;
- owner/creator and source ACL;
- source revision/etag and modified timestamp;
- ingestion cursor/checkpoint;
- source URL and content type;
- deletion/tombstone state;
- connector credential reference, never the credential itself.

This keeps connectors replaceable and authorization centralized.

### 3.2 One authorization path for every content-returning route

Every route that returns document text must use the same authorization policy: chat retrieval, search API, agent tools, citations/previews, adjacent-chunk expansion, exports/downloads and background summaries exposed to a user.

A separate custom vector query or direct object-ID fetch must not bypass policy. The identity used for ACL evaluation must come from authenticated request/task context, never a model-generated argument.

### 3.3 Permission freshness is a security property

An indexed ACL is a snapshot. If the source removes a person's access but permission sync fails, an old ACL can remain searchable.

Proposed rules:
- Store last successful permission-sync time and source permission version/watermark per connector.
- Track permission-sync failures separately from content-index failures.
- For sources with reliable source-side permission APIs, fail closed for affected documents/groups when the permission snapshot exceeds a defined freshness SLA.
- For sensitive sources, revalidate access against the source or a trusted permission cache immediately before returning content.
- Permission revocation events should invalidate affected ACL/cache entries quickly; periodic sync is reconciliation, not the only revocation mechanism.
- A permission sync that fails halfway must not replace a complete known-good ACL with a partial one. Use staged generations and atomic activation, or mark affected scope unavailable until a complete sync succeeds.
- Make access changes and index metadata lag observable with status and error counts.

### 3.4 Incremental sync needs a correctness contract

For each connector define:
- stable source object identity;
- incremental cursor semantics (timestamp, change token, sequence or provider cursor);
- tie-breaker for equal timestamps;
- full-sync/backfill operation;
- deletion/tombstone detection;
- retry and checkpoint behavior;
- idempotency key for source events;
- handling of partial failures and permission-fetch failures;
- connector configuration version/hash;
- reconciliation interval.

Do not infer deletion from a failed fetch. A transient error must not become a tombstone. If a source cannot reliably list deletions, schedule periodic full reconciliation.

### 3.5 Knowledge scope and authorization are different

A user may ask the assistant to search a particular project, course, department or document set. That scope narrows what is relevant; it does not grant access.

Conceptually, the filter is:

authenticated identity AND tenant/company boundary AND source ACL AND requested knowledge scope AND lifecycle/status filters

The LLM must never remove or broaden the identity, tenant or ACL clauses.

## 4. Proposed Knowledge Factory architecture

### Layer A — Source registry

A source connection represents provider/type, account/installation and owner, approved scopes, credential reference in the secrets broker, connector version/configuration hash, sync capabilities (poll, checkpoint, webhook, permission sync, live query), health, last success, last error and freshness SLA.

### Layer B — Ingestion control plane

A durable job system schedules initial full sync, incremental sync, scoped backfill, permission sync, deletion reconciliation and re-index after parser/embedding changes.

Each run records cursor before/after, connector config version, counts, failures, lease owner, duration and source watermark. Runs are idempotent and resumable.

### Layer C — Canonical knowledge store

Use a relational source of truth for source objects and versions, documents and chunks, ACL principals and grants, company/project/course/department tags, provenance/source links, deletion/supersession state and ingestion state.

A vector/search index is a derived read model. It can be rebuilt from canonical records. Embeddings must not be the only copy of a document or its permission state.

### Layer D — Retrieval service

1. Authenticate the requesting user or agent.
2. Resolve company, role, department, project and delegated task scope from trusted server-side context.
3. Build mandatory tenant and ACL predicates.
4. Apply requested knowledge scope as additional narrowing.
5. Run hybrid lexical + vector retrieval.
6. Revalidate high-sensitivity permissions/freshness where needed.
7. Return content with source citations, revision and freshness metadata.
8. Log which source objects were retrieved for audit and evaluation.

### Layer E — Live operational query adapters

For current operational questions (for example, "what tasks are pending today?" or "what is the student's current progress?"), query the authoritative application/API/database at request time through a read-only, scoped adapter.

Do not periodically copy volatile operational state into the vector index and then present it as current. Historical snapshots may be indexed for trend analysis, but must be labelled with an as-of timestamp.

### Layer F — Answer and evidence layer

The answer must distinguish current live data, indexed historical knowledge, inferred/derived analysis, and unknown/unavailable data.

Every factual claim should link to supporting source objects, revision/time and retrieval context. If live source access fails, say the data could not be verified rather than silently falling back to stale indexed state.

## 5. Canonical data model (conceptual)

| Entity | Key fields | Purpose |
|---|---|---|
| SourceConnection | id, company_id, provider, credential_ref, scopes, config_version, status | one authorized external connection |
| SourceObject | id, source_connection_id, external_id, external_parent_id, url, revision, modified_at, deleted_at | identity and current source state |
| DocumentVersion | id, source_object_id, revision, content_hash, captured_at, parser_version | immutable content snapshot |
| Chunk | id, document_version_id, ordinal, text, metadata, embedding_ref | retrieval unit |
| Principal | id, company_id, type, external_identity | user/group/service identity |
| AccessGrant | source_object_id, principal_id, permission, source_revision, synced_at, status | source-derived or OS-managed access |
| IngestionRun | id, source_connection_id, run_type, cursor_before, cursor_after, config_version, status | durable ingestion history |
| KnowledgeScope | id, company_id, type, owner_id, policy | project/course/department/collection narrowing |
| RetrievalAudit | id, actor_id, task_id, query_id, source_object_ids, policy_version, created_at | evidence of what informed an answer |

This is a conceptual model, not a finalized schema. Preserve provider-specific principal and permission information where necessary rather than reducing every source ACL to a generic boolean.

## 6. Component strategy (not a final stack selection)

| Capability | Candidate/reference | Recommendation |
|---|---|---|
| Connector lifecycle patterns | Onyx connector interfaces/checkpoints/edit plans | Study and implement our own narrow connector contract |
| Permission-aware search patterns | Onyx access-control source | Study deeply; EE permission-sync code has separate license restrictions |
| Parsing and retrieval pipelines | Haystack | Benchmark as a modular library |
| Difficult document parsing/citations | RAGFlow | Benchmark on representative PDFs/tables/scans |
| Canonical metadata and ACL source of truth | Our relational data model | Own it; do not delegate policy to a vector DB |
| Hybrid retrieval index | Postgres/pgvector or dedicated search engine | Benchmark on real corpus and ACL filters before deciding |
| Live operational data | Source-specific read-only adapters | Fetch at query time from authoritative systems |

## 7. Security and correctness acceptance tests

1. User A can retrieve a private document; User B cannot retrieve it through chat, search, agent tools, previews, exports or adjacent-chunk expansion.
2. Removing access at the source invalidates retrieval within the defined revocation SLA, including when the permission-sync worker crashes.
3. A permission sync that fails halfway does not publish a partial ACL generation as complete.
4. A document fetch failure does not delete the indexed document.
5. A confirmed source deletion removes content from retrieval and follows the defined retention policy for backups/artifacts.
6. Duplicate webhook delivery does not create duplicate versions or duplicate ingestion work.
7. A source cursor crash/retry does not skip changes with equal timestamps or lose the last page.
8. A project/course scope can narrow retrieval but cannot broaden source ACL.
9. A model-generated user ID, tenant ID, group ID or permission filter is ignored; identity comes from trusted auth/task context.
10. An agent cannot retrieve another task's private notes unless explicitly granted.
11. If live operational API is unavailable, answer states data is unverified; it does not silently present stale indexed status as current.
12. Every citation resolves to the exact source object and captured revision used to generate the answer.
13. Re-indexing parser/embedding versions does not change source permissions or duplicate source objects.
14. Source disconnection revokes credentials and blocks future sync/live queries; data deletion follows an explicit retention decision.

## 8. Open questions

1. Which sources are first: GitHub, Google Drive, Slack, email, database, internal APIs or local files?
2. Do connected source users map one-to-one to OS users, or will service accounts act for a whole department?
3. Which source ACLs must be mirrored exactly, and which sources can be explicitly marked shared/public by an admin?
4. What is the acceptable revocation delay for each source/data class?
5. What is the retention policy after source deletion or connector disconnection?
6. Which languages, PDFs, scanned documents, tables and media formats must be supported?
7. Is the first deployment single-company/single-user, or must multi-company isolation be designed from day one?

## 9. Audit limits

This is source/documentation inspection, not a benchmark or security test. Onyx's internal feature-map documents state their verification commit and date; selected files were inspected, not every repository path or connector. Haystack and RAGFlow were checked for documented capabilities and repository licenses, not integrated or load-tested. Production license review is required for every selected dependency and model.
