# Implementation records

For the cross-cutting product status and phase gates, see [implementation progress and delivery roadmap](../product/implementation-progress-and-delivery-roadmap-v1.md).

Evidence-based implementation status for the AI Company OS prototype.

- [Approval application and PostgreSQL repository v0.1](approval-application-and-postgres-repository-v0.1.md) — permission-gated lifecycle transitions with version locking, immutable request snapshots, atomic transition events and authenticated HTTP routes.
- [Durable approval schema v0.1](durable-approval-schema-v0.1.md) — tenant-scoped approval persistence, immutable payload snapshots and append-only transition evidence; application authorization is wired to authenticated routes, while live deployment remains gated.
- [Import approval binding v0.1](import-approval-binding-v0.1.md) — binds a read-only preview, cloud versions and explicit record decisions to one exact approval payload.
- [Source import identity and replay decision v0.1](source-import-identity-v0.1.md) — deterministic source fingerprints, append-only ledger schema and read-only reconciliation contracts, now paired with the atomic executor below; live deployment remains gated.
- [Atomic workspace import executor contract v0.1](atomic-workspace-import-executor-contract-v0.1.md) — one-transaction project/task create/reuse/skip, approval consumption, membership/principal locking, ledger replay and unknown-COMMIT recovery; CI #428 passed, while live service-principal provisioning and production deployment remain pending.
- [Gemini provider foundation v0.1](gemini-provider-foundation-v0.1.md) — Gemini role-design model is composed into the authenticated workforce-hiring service; API credentials and a live request remain unverified.
- [API-0 and identity-context implementation record v0.1](api0-and-identity-context-v0.1.md) — Fastify health/readiness foundation, verification evidence, and the first fail-closed organization-context helper.
- [Task domain core v0.1](task-domain-core-v0.1.md)
- [Task application and PostgreSQL repository v0.1](task-application-and-postgres-repository-v0.1.md)
- [Project milestone and task dependency contract gap audit v0.1](../architecture/project-milestone-and-task-dependency-contract-gap-audit-v0.1.md)
- [Approval domain core v0.1](approval-domain-core-v0.1.md)
- [Execution attempt domain core v0.1](execution-attempt-domain-core-v0.1.md)
- [TaskExecutionRun domain core v0.1](task-execution-run-domain-core-v0.1.md)
- [PostgreSQL principal and tenant proof v0.1](postgresql-principal-tenant-proof-v0.1.md)
- [PostgreSQL identity membership reader v0.1](postgresql-identity-membership-reader-v0.1.md)
- [Project domain lifecycle v0.1](project-domain-lifecycle-v0.1.md)
- [Project PostgreSQL schema proof v0.1](project-postgresql-schema-proof-v0.1.md)
- [Project application and PostgreSQL repository v0.1](project-application-and-postgres-repository-v0.1.md)
- [Identity membership lookup proof v0.1](identity-membership-lookup-proof-v0.1.md)
- [Tenant PostgreSQL transaction helper v0.1](tenant-postgresql-transaction-helper-v0.1.md)
- [WorkerInstance alternative-model proof v0.1](worker-instance-alternative-model-proof-v0.1.md)
- [Authorization transaction proof v0.1](authorization-transaction-proof-v0.1.md)

These records distinguish implemented prototypes from production-approved capabilities. A passing proof is limited to the exact behavior and commit recorded; it does not imply production readiness.

- [Company work-plan validation v0.1](company-work-plan-validation-v0.1.md)
- [Manager planning application service v0.1](manager-planning-service-v0.1.md)
- [Workforce profile domain core v0.1](workforce-profile-domain-core-v0.1.md)
- [Workforce profile application service v0.1](workforce-profile-application-service-v0.1.md)
- [Workforce profile PostgreSQL persistence proof v0.1](workforce-profile-postgresql-persistence-proof-v0.1.md)
- [Department directory PostgreSQL implementation v0.1](department-directory-postgresql-v0.1.md)
- [Durable manager work-plan proposals v0.1](durable-manager-work-plan-proposals-v0.1.md)
- [Supabase private Storage foundation v0.1](supabase-private-storage-foundation-v0.1.md)
- [Supabase Storage adapter v0.1](supabase-storage-adapter-v0.1.md)
- [Supabase Auth and canonical identity foundation v0.1](supabase-auth-identity-foundation-v0.1.md)
- [Supabase production workforce and AI hiring schema v0.1](workforce-hiring-pipeline-v0.1.md)
- [Founder identity bootstrap — Personal Company](founder-identity-bootstrap-v0.1.md)
- [AI workforce hiring pipeline v0.1](workforce-hiring-pipeline-v0.1.md)
- [Local Supabase runtime setup v0.1](../guides/local-supabase-runtime-setup-v0.1.md)
- [Organization RBAC foundation v0.1](organization-rbac-foundation-v0.1.md)
- [Approval HTTP integration v0.1](approval-http-integration-v0.1.md) — authenticated approval draft and transition endpoints.
- [Approval inbox read model v0.1](approval-inbox-read-model-v0.1.md) — tenant-scoped paginated approval inbox with immutable payload snapshots.
- [CEO approval inbox UI v0.1](approval-inbox-ui-v0.1.md) — authenticated human review of immutable approval snapshots.
- [Approval event history v0.1](approval-event-history-v0.1.md) — tenant-scoped append-only decision timeline.
- [Durable workspace import ledger schema v0.1](workspace-import-ledger-schema-v0.1.md) — append-only source identity, idempotency and CEO-approval binding.
- [PostgreSQL import ledger reconciliation](source-import-identity-v0.1.md) — read-only tenant-scoped lookup for safe replay reconciliation.
- [Workspace import reconciliation API v0.1](workspace-import-reconciliation-api-v0.1.md) — authenticated server-fingerprinted replay and conflict checks; read-only, no import writes.
