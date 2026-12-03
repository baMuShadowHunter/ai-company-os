# Knowledge connector contract and permission-sync design v1

- Date: 2026-12-03
- Status: Proposed; source-specific adapters and revocation SLAs require validation
- Related: ADR 0004, ADR 0005, knowledge-factory-architecture-research-2026-12-03.md, knowledge-storage-and-connectors-2026-12-03.md, authorization-matrix-v1.md

## 1. Decision summary

Build a thin Company OS-owned connector control contract and canonical ingestion/authorization lifecycle. Reuse extraction implementations selectively where they materially reduce work, but do not let an external connector framework become the authority for organization identity, document ACL semantics, source revocation, canonical provenance, deletion or retrieval authorization.

The connector boundary must support two distinct workloads:

1. Historical knowledge sync: documents, conversations, source metadata, revisions and source ACLs.
2. Live operational reads: current task status, CI state, student progress, pending work or other changing facts fetched from the authoritative application at query time.

Do not force live operational state through a periodic document index. Conversely, do not call every source API for every historical knowledge query when a governed index is appropriate.

## 2. Connector responsibilities and non-responsibilities

A Company OS connector adapter is responsible for:
- authenticating to one approved provider installation/credential;
- discovering the exact allowed resources;
- enumerating and incrementally fetching source objects;
- preserving stable external IDs, revisions, timestamps and source links;
- mapping source users/groups to Company OS identities where supported;
- retrieving source ACLs where supported;
- reporting cursor/checkpoint state and partial failures;
- detecting updates, moves, permission changes and deletions;
- respecting provider rate limits and retry guidance;
- returning normalized records and explicit capability declarations.

It is not responsible for:
- deciding which Company OS user is allowed to ask a question;
- granting a Company OS role or project membership;
- overriding an external source ACL;
- turning a missing ACL into public access;
- making a model-generated interpretation canonical truth;
- authorizing external write actions;
- guaranteeing that a source permission change is visible instantly unless the provider and sync path prove that guarantee.

## 3. Capability declaration

Every adapter must declare capabilities explicitly. Unknown means unsupported, not implicitly supported.

| Capability | Meaning | Required behavior when unsupported |
|---|---|---|
| Full enumeration | List all in-scope objects | Do not claim complete sync |
| Incremental cursor | Fetch changes after a durable cursor | Use bounded full reconciliation or mark source as expensive |
| Stable object identity | Provider-stable ID | Do not deduplicate by title or URL alone |
| Immutable revision/version | Provider version or trustworthy content hash | Record observation time and content hash; do not invent source version |
| Source ACL read | Retrieve per-object access grants | Restrict visibility to safe configured policy or disable source-wide ingestion |
| Group membership read | Resolve source group membership | Do not infer membership from email similarity |
| Deletion detection | Confirm object deletion | Use tombstone only after authoritative confirmation |
| Webhook support | Receive provider change events | Poll as fallback; webhook is a hint, not canonical state |
| Live query | Fetch operational state at request time | Mark unavailable; never present stale indexed value as current |
| User identity mapping | Map source principal to Company OS principal | Treat unresolved identity as inaccessible for private content |

Persist the capability snapshot and adapter version on each connection and ingestion run. A capability downgrade must trigger a policy review, not silently widen access.

## 4. Canonical sync lifecycle

Recommended lifecycle:

1. Admin creates a ConnectorInstallation and grants exact provider resources.
2. Credential broker stores provider secret material; connector receives a short-lived scoped credential or brokered request capability.
3. Adapter validates connectivity and returns provider/account identity plus supported capabilities.
4. Company OS persists source configuration and policy: resource allowlist, classification, access mode, sync schedule, retention and revocation SLA.
5. An IngestionRun is created with a versioned config snapshot.
6. Adapter enumerates/fetches objects and emits normalized records.
7. Canonical source objects/revisions and ACL snapshots are written transactionally in batches with provenance.
8. Checkpoints advance only after the corresponding canonical writes commit.
9. Derived parsing/chunking/embedding and search indexing run asynchronously.
10. Reconciliation checks missed updates, deletions, ACL drift and provider-side resource removals.
11. Completion report records full/partial status, counts, errors, checkpoint and capability snapshot.

A partial run must remain partial. Do not advance a cursor past uncommitted or failed records. Retrying a page/batch must be idempotent.

## 5. Separate content sync from permission sync

Content and permissions change on different schedules and have different risk profiles.

- Content sync may be incremental and throughput-oriented.
- Permission sync should be independently schedulable, observable and capable of emergency refresh.
- A group membership change can alter access to many documents without changing document text.
- A document ACL change must update canonical ACL state and invalidate/rebuild derived access metadata.
- Retrieval must consult canonical authorization state or a safely versioned projection; stale search-index ACL fields alone are not sufficient authority.

Each source has an ACL generation. Increment it whenever the effective permission snapshot changes. Retrieval traces should record the ACL generation/policy version used. If the indexed candidate generation is older than the authoritative required generation, revalidate or fail closed.

## 6. Access modes and safe defaults

Each connector installation must choose one explicit access mode:

| Mode | Meaning | Risk/control |
|---|---|---|
| Public-to-org | All members of this Company OS organization may read the indexed source scope | Admin must confirm the source scope is intended to be organization-wide |
| Explicit groups | Only configured Company OS groups may read | Group mapping and membership lifecycle must be maintained |
| Mirror source ACL | User must be mapped and allowed by the source system | Require source ACL capability and identity mapping |
| Owner-only | Only the credential owner or explicitly named principal can read | Do not silently widen if ownership changes |
| Disabled | No content is available through Knowledge Factory | Use during setup, ACL failure or incident response |

Never infer Public-to-org from missing source ACL data. If an adapter previously supported ACL sync and later cannot retrieve ACLs, keep the last safe policy only within a documented grace period; after that, fail closed or disable affected content. The exact grace period is a per-source revocation SLA and must be visible to administrators.

For highly sensitive sources, use live source authorization at query time or deny access when ACL freshness cannot be proven. A periodic sync necessarily creates a revocation delay.

## 7. Identity and ACL normalization

Normalize provider permissions without flattening away source semantics:

- ProviderPrincipal: immutable provider tenant/account + user/group ID.
- PrincipalMapping: explicit link from ProviderPrincipal to HumanUser or Company OS group, with verification source and lifecycle.
- SourceAccessGrant: source object, principal/group, permission, provider grant reference, observed time, ACL generation and validity.
- GroupMembershipSnapshot: provider group, mapped member, observed time, source generation.
- UnresolvedPrincipal: retained as unresolved evidence, never mapped by display name alone.

Do not use email alone as a universal immutable key. Emails can change, alias, be reused or be hidden. Use provider-issued immutable subject IDs and an explicit account-linking flow.

For a user who cannot be mapped confidently, private source content is inaccessible. Do not fall back to connector owner or organization-wide visibility.

## 8. Deletions, moves and revocation

- Webhooks are at-least-once hints; deduplicate by provider delivery ID where available.
- Confirm deletion through provider API or authoritative full reconciliation before writing a deletion tombstone.
- A move/rename should preserve object identity when the provider does; update path/URL metadata without creating duplicate knowledge objects.
- Revocation of connector installation or resource grant immediately blocks new fetches and retrieval authorization, even if stale chunks remain physically stored.
- Delete or quarantine derived chunks and embeddings asynchronously after access has been blocked.
- Keep tombstone and audit provenance sufficient to prevent accidental resurrection from an old checkpoint.
- Reconnection must not automatically restore previously revoked grants; require explicit admin confirmation where the scope changed.

## 9. Connector framework evaluation

### Company OS-owned thin adapter interface

Recommended as the stable product boundary. It keeps source ACL mapping, organization scoping, source provenance, deletion semantics, revocation SLA and live-query behavior under Company OS control. It costs adapter implementation and maintenance.

### Airbyte CDK / connectors

Potentially useful for extraction mechanics, source catalogs, stream definitions, incremental sync and checkpoints. It is primarily a data replication framework, not an authorization-aware Company OS knowledge system. Connector output still needs Company OS validation, canonicalization, ACL mapping and deletion/revocation processing. Verify the exact license and dependency tree for each component and connector version before embedding or distributing it.

### Onyx connectors

Useful reference implementation for broad application coverage and permission-aware enterprise search. Its documentation distinguishes content indexing from source permission sync and describes a scheduled permission refresh. However, permission sync is edition-gated in Onyx documentation; do not assume the community code gives a reusable, complete permission-sync capability. Audit exact source files and license boundaries before reusing code.

### LlamaIndex / Unstructured and provider SDKs

Potential extraction/parsing helpers, not the connector authority. Evaluate per adapter and per document format. Keep normalized output independent of their internal document classes.

## 10. Required connector contract shape

The product contract should be provider-neutral and versioned. Suggested conceptual methods:

- validateConnection(config, credentialHandle) -> ProviderIdentity + CapabilitySet
- listResources(scope, cursor?) -> ResourcePage
- listChanges(scope, cursor, window?) -> ChangePage
- fetchObject(externalObjectId, versionHint?) -> SourceObjectSnapshot
- fetchPermissions(externalObjectId) -> PermissionSnapshot (only when declared)
- fetchGroupMemberships(groupIds, cursor?) -> MembershipPage (only when declared)
- confirmDeletion(externalObjectId) -> Confirmed | Exists | Unknown
- queryLive(request, principalContext) -> LiveResult (only for explicit live adapters)
- healthCheck() -> HealthReport

Every result must carry provider, installation, external object identity, observed_at, adapter version, source URL when available, and a typed error/result state. The interface must support cancellation, bounded timeouts, rate-limit metadata and retry-after hints.

Do not expose raw provider credentials to agent prompts or execution containers. Connector adapters run in a restricted ingestion/integration process; their outbound network policy and secret access are narrower than general coding workers.

## 11. Required tests and acceptance criteria

- Duplicate webhook delivery does not duplicate source objects or revisions.
- Replaying the same cursor/page is idempotent.
- Cursor advances only after canonical writes commit.
- Partial page failure is visible and recoverable.
- ACL change without content change still changes effective retrieval results.
- Group removal blocks access within the declared revocation SLA.
- Unmapped source user cannot read private content.
- ACL fetch failure never widens visibility.
- Connector credential revocation blocks fetch and retrieval.
- Resource grant removal blocks new reads immediately.
- Confirmed deletion removes content from retrieval and prevents stale replay resurrection.
- Stale ACL generation causes revalidation or denial.
- Source document move/rename preserves stable identity where provider supports it.
- Query-time live state is labelled with source and observation timestamp; stale indexed facts are not described as current.
- Provider rate limits, outages and token expiry produce bounded retries and operator-visible partial status.
- Tenant isolation holds across ingestion, chunks, search, citations, caches and exports.

## 12. Open decisions

1. Which first sources matter for the initial vertical slice (GitHub, Google Drive, Slack, Linear, etc.)?
2. Which source systems expose immutable principal IDs and reliable ACL APIs?
3. What revocation SLA is acceptable for each data classification?
4. Should the first connector be a native TypeScript adapter or a wrapped external connector?
5. Which formats need first-class parsing and what benchmark corpus will represent them?
6. Which sources need live query adapters versus indexed history?
7. How will source identity linking and user offboarding be handled?

## References

- Onyx connector overview: https://github.com/onyx-dot-app/onyx/blob/main/documentation/overview/core_features/connectors.mdx
- Onyx open-source connector access modes and permission sync behavior: https://github.com/onyx-dot-app/onyx-foss/blob/main/documentation/admins/connectors/overview.mdx
- Onyx access-control architecture: https://github.com/onyx-dot-app/documentation/blob/main/security/architecture/access_controls.mdx
- Onyx connector interfaces: https://github.com/onyx-dot-app/onyx/blob/main/backend/onyx/connectors/interfaces.py
- Airbyte connector model: https://docs.airbyte.com/platform/connector-development/
- Airbyte GitHub source connector docs: https://docs.airbyte.com/integrations/sources/github

The cited Onyx documentation is evidence of documented product behavior, not proof that every feature is present in every edition or reusable under the same license. Exact code/license audit is required before reuse.
