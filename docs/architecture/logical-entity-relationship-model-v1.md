# Logical entity relationship model v1 — proposed

- Date: 2026-12-03
- Status: Conceptual ER model; not SQL migrations or approved schema
- Related: domain-model-v1.md, state-machines-v1.md, authorization-matrix-v1.md

## 1. Modeling conventions

- Every tenant-owned record carries `organization_id` directly or is reachable through an immutable organization-owned parent with enforced composite foreign keys.
- Primary keys are opaque UUIDs. External provider IDs are stored separately with provider and installation scope.
- Mutable records include created_at, updated_at and version where optimistic concurrency is useful.
- Append-only records (audit events, approval decisions, evidence receipts, webhook inbox events) are immutable except for narrowly defined processing metadata.
- All timestamps are UTC instants. Lease expiry uses database time.
- Secrets and raw tokens are not stored in ordinary entity tables. Store encrypted secret references in a dedicated credential vault/broker.

## 2. Identity and organization

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| organizations | id, slug, display_name, status | Root tenant boundary |
| human_users | id, email_identity_ref, status | Identity provider subject is unique; avoid using email as immutable identity |
| principal_memberships | id, organization_id, principal_type, principal_id, status | Unique active membership per principal/org; server-verified |
| role_definitions | id, organization_id nullable, key, description | System templates and organization-defined roles |
| permissions | key, description | Stable permission catalog |
| role_permissions | role_definition_id, permission_key | Unique pair |
| principal_role_assignments | id, organization_id, principal_type, principal_id, role_definition_id, scope_json, valid_from, valid_until, revoked_at | Explicit scope and time validity |
| departments | id, organization_id, parent_department_id, name | Parent must belong to same organization |
| org_positions | id, organization_id, department_id, reports_to_position_id, title | Position is not a permission role |
| agent_identities | id, organization_id, stable_key, status | Durable AI principal |
| agent_profiles | agent_identity_id, role_definition_id, model_policy_id, memory_policy_id, config_version | Agent configuration; changes audited |
| org_assignments | id, organization_id, principal_type, principal_id, position_id, valid_from, valid_until | Time-bound person/agent to position assignment |

Composite uniqueness and foreign keys must prevent cross-organization references. A client-supplied organization_id is never sufficient to establish access.

## 3. Goals, projects and tasks

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| company_goals | id, organization_id, title, owner_principal, success_metric, status, target_date | Organization-owned |
| initiatives | id, organization_id, title, status | May support multiple goals |
| goal_initiatives | organization_id, goal_id, initiative_id | Many-to-many with composite FKs |
| projects | id, organization_id, initiative_id nullable, name, owner_principal, status | One project may support multiple goals through links |
| project_goals | organization_id, project_id, goal_id | Many-to-many |
| tasks | id, organization_id, project_id, parent_task_id nullable, title, description, priority, status, created_by, due_at, budget_limit | Durable work item; not a runtime attempt |
| task_acceptance_criteria | id, organization_id, task_id, criterion, required, sort_order | Completion requires evidence for required criteria |
| task_dependencies | organization_id, task_id, depends_on_task_id, dependency_type | No self-dependency; prevent cycles at application/domain level |
| task_assignments | id, organization_id, task_id, principal_type, principal_id, scope_json, assigned_by, valid_from, revoked_at | Assignment history; delegation does not grant extra authority |
| task_reviews | id, organization_id, task_id, execution_id, reviewer_principal, outcome, reason, created_at | Reviewer identity must differ from author for independent review |
| task_comments | id, organization_id, task_id, author_principal, body, created_at | Access follows task policy |

## 4. Orchestration and execution

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| workflow_definitions | id, organization_id nullable, key, version, definition_json | Versioned workflow |
| workflow_runs | id, organization_id, workflow_definition_id, task_id nullable, status, started_at, ended_at | Durable orchestration instance |
| delegations | id, organization_id, workflow_run_id, from_principal, to_agent_identity_id, task_id, scope_json, decision_reason | Delegation cannot exceed delegator authority |
| task_executions | id, organization_id, task_id, status, current_generation, current_attempt_id | Durable execution lifecycle for a task |
| execution_attempts | id, organization_id, task_execution_id, generation, attempt_number, owner_worker_id, claim_token_hash, lease_expires_at, status, runtime_manifest_hash | Unique generation per task execution; only current generation can mutate state |
| runtime_workers | id, organization_id, worker_type, host_id, status, last_heartbeat_at | Ephemeral identity; no durable user permissions |
| workspaces | id, organization_id, execution_attempt_id, path_ref, base_commit_sha, status, cleanup_status | Unique writable workspace per attempt |
| tool_invocations | id, organization_id, execution_attempt_id, tool_key, request_hash, policy_decision_id, status, idempotency_key | All tools have attributable policy decision |
| execution_manifests | id, organization_id, execution_attempt_id, manifest_hash, image_digest, policy_version, issued_at, expires_at | Immutable attempt capabilities |
| runtime_events | id, organization_id, execution_attempt_id, event_type, payload_ref, occurred_at | Append-only event stream or durable event records |

Do not use an in-memory worker ID as durable execution ownership. The attempt generation and broker authorization are authoritative.

## 5. Governance and audit

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| approval_requests | id, organization_id, requester_principal, task_id, action_type, target_ref, payload_hash, payload_ref, risk_class, policy_version, expires_at, status | Payload and target immutable after request |
| approval_decisions | id, organization_id, approval_request_id, approver_principal, outcome, approved_payload_hash, reason, decided_at | Decision binds exact payload; approver authority checked at decision time |
| policy_decisions | id, organization_id, principal, action, resource_ref, result, reason_code, policy_version, created_at | Record consequential allow/deny decisions |
| audit_events | id, organization_id, actor_principal, action, resource_ref, request_id, before_hash, after_hash, created_at | Append-only; sensitive payloads stored by protected reference |
| budget_accounts | id, organization_id, owner_type, owner_id, limit_amount, currency, period | Explicit budget scope |
| budget_reservations | id, organization_id, budget_account_id, task_execution_id, reserved_amount, actual_amount, status | Atomic reservation and settlement |

Approval decisions are not role assignments. A previous approval cannot authorize a changed payload or target.

## 6. Integrations and GitHub

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| provider_apps | id, provider, app_external_id, credential_ref, status | Private key held only by credential broker/vault |
| connector_installations | id, organization_id, provider_app_id, external_installation_id, account_ref, status, granted_permissions | Installation and organization mapping verified |
| external_resource_grants | id, organization_id, connector_installation_id, resource_type, external_resource_id, permission_set, approved_by, revoked_at | Exact repo/resource allowlist |
| external_object_links | id, organization_id, provider, resource_type, internal_id, external_id | Unique provider/resource mapping |
| webhook_inbox_events | id, organization_id nullable, provider, delivery_id, payload_hash, received_at, processing_status | Unique provider + delivery_id; untrusted payload |
| external_action_receipts | id, organization_id, execution_attempt_id, action_type, target_ref, idempotency_key, request_hash, provider_response_ref, outcome | Reconcile uncertain outcomes; no blind retry |
| credential_issuance_events | id, organization_id, grant_id, execution_attempt_id, permission_subset, issued_at, expires_at, revoked_at | Never store token value in audit record |

## 7. Knowledge Factory

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| knowledge_sources | id, organization_id, provider, source_key, status, acl_generation, last_successful_sync_at | Canonical source registry |
| source_connections | id, organization_id, knowledge_source_id, connector_installation_id, config_version, secret_ref | Secret remains outside general DB |
| source_objects | id, organization_id, knowledge_source_id, external_object_id, current_revision_id, lifecycle_status | Stable source identity |
| source_revisions | id, organization_id, source_object_id, external_revision_id, content_hash, observed_at, published_at | Immutable revision; no silent overwrite |
| source_access_grants | id, organization_id, source_object_id, principal_or_group_ref, permission, acl_generation, valid_from, revoked_at | Source ACL snapshot with provenance |
| ingestion_runs | id, organization_id, knowledge_source_id, status, started_at, ended_at, cursor_ref | Durable, resumable run |
| sync_checkpoints | id, organization_id, ingestion_run_id, stream_key, cursor_ref, checkpointed_at | Cursor scoped to connector and stream |
| knowledge_documents | id, organization_id, source_revision_id, parser_version, language, classification, status | Derived from source revision |
| knowledge_chunks | id, organization_id, knowledge_document_id, ordinal, content_ref, content_hash, token_count | Rebuildable derived data |
| knowledge_embeddings | id, organization_id, chunk_id, model_key, model_version, vector_ref | Rebuildable; no independent ACL authority |
| deletion_tombstones | id, organization_id, source_object_id, source_evidence_ref, confirmed_at | Only confirmed deletion creates tombstone |
| retrieval_traces | id, organization_id, requester_principal, query_hash, policy_version, source_revision_refs, created_at | Trace IDs and source revision provenance |

Knowledge ACL generation and source revision must be checked at retrieval time according to the source's revocation SLA. Search index payloads are never canonical authorization records.

## 8. Reporting and evidence

| Entity | Key attributes | Relationships / invariants |
|---|---|---|
| evidence_artifacts | id, organization_id, execution_attempt_id, artifact_type, storage_ref, content_hash, producer_principal, provenance_json, redaction_status, created_at | Immutable metadata and content hash |
| check_runs | id, organization_id, evidence_artifact_id, check_name, tool_version, command_hash, exit_code, result, started_at, ended_at | A model claim is not a check result |
| completion_reports | id, organization_id, task_id, execution_id, report_version, status, summary_ref, created_at | Links acceptance criteria, evidence, reviews and action receipts |
| report_evidence_links | organization_id, completion_report_id, evidence_artifact_id, criterion_id nullable | Many-to-many evidence mapping |

## 9. Relationship summary

- Organization 1—N memberships, departments, positions, agents, projects, tasks, grants and sources.
- HumanUser/AgentIdentity 1—N role assignments and org assignments.
- Project N—N goals; project 1—N tasks.
- Task 1—N acceptance criteria, assignments, reviews, comments and task executions.
- TaskExecution 1—N execution attempts; only one current generation.
- ExecutionAttempt 1—1 workspace; 1—N tool invocations, runtime events and evidence artifacts.
- WorkflowRun 1—N delegations and task execution references.
- ApprovalRequest 1—N decision history only if re-request/resubmission is explicitly modeled; each decision binds one payload hash.
- ConnectorInstallation 1—N external resource grants and source connections.
- KnowledgeSource 1—N source objects and ingestion runs; SourceObject 1—N immutable revisions.
- SourceRevision 1—N knowledge documents/chunks/embeddings.
- EvidenceArtifact N—N acceptance criteria through report links.

## 10. Constraints and indexes to validate

- Composite foreign keys include organization_id to prevent cross-tenant references.
- Unique(provider, delivery_id) for webhook idempotency.
- Unique(task_execution_id, generation) and unique task_execution current attempt.
- Partial index for claimable executions by status and lease expiry.
- Unique(provider, external_installation_id) where provider semantics allow.
- Unique(knowledge_source_id, external_object_id).
- Unique(source_object_id, external_revision_id) where source revision IDs are stable.
- Index all authorization lookup paths: membership, principal role assignment, project/task grant, source ACL, repository grant.
- Index audit by organization/time/actor/resource.
- Never expose arbitrary JSON scope fields as the sole authorization mechanism; normalize critical scope relations and validate JSON schema for policy metadata.

## 11. Deliberately deferred

- Exact SQL types, enums, naming conventions and migration tool.
- Whether workflow definitions are JSON, code or a graph schema.
- Multi-tenant RLS policy implementation and database connection-pool identity propagation.
- Event bus, outbox table details and retention.
- Physical storage layout for large evidence and document blobs.
- Agent memory schema and retention.
- Fine-grained policy engine selection.
- Whether separate schemas or databases are needed by bounded context.

This model is a design artifact to review against the first vertical slice. It is not permission to generate migrations before invariants and tests are agreed.
