# Implementation records\n\nFor the cross-cutting product status and phase gates, see [implementation progress and delivery roadmap](../product/implementation-progress-and-delivery-roadmap-v1.md).

Evidence-based implementation status for the AI Company OS prototype.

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

- [Workforce profile PostgreSQL persistence v0.2](workforce-profile-postgresql-persistence-proof-v0.1.md) — tenant-scoped repository adapter, charter history and concurrency tests.

- [Department directory PostgreSQL implementation v0.1](department-directory-postgresql-v0.1.md) — tenant-scoped department hierarchy, manager eligibility and actor-attributed history.

- [Durable manager work-plan proposals v0.1](durable-manager-work-plan-proposals-v0.1.md) — tenant-scoped proposal persistence, active manager validation and CEO-review history.
- [Supabase private Storage foundation v0.1](supabase-private-storage-foundation-v0.1.md) — private artifact bucket with fail-closed access pending authenticated resource authorization.
- [Supabase Storage adapter v0.1](supabase-storage-adapter-v0.1.md) — server-only private object adapter with no-overwrite uploads and short-lived signed downloads.
- [Supabase Auth and canonical identity foundation v0.1](supabase-auth-identity-foundation-v0.1.md) — explicit Auth-user mapping, canonical principals, tenant memberships, RLS and a server-side token verifier; Founder provisioning and runtime wiring remain gated.

- [Supabase production workforce and AI hiring schema v0.1](workforce-hiring-pipeline-v0.1.md) — department/workforce persistence, tenant RLS, idempotent AI hiring requisitions and append-only events.
- [Founder identity bootstrap — Personal Company](founder-identity-bootstrap-v0.1.md) — verified Founder Auth mapping, active membership, Founder profile and planned HR & Talent Manager.
- [AI workforce hiring pipeline v0.1](workforce-hiring-pipeline-v0.1.md) — gap assessment, existing-capability check, role charter validation, CEO approval and candidate activation lifecycle.

- [Local Supabase runtime setup v0.1](../guides/local-supabase-runtime-setup-v0.1.md) — restricted backend login, optional environment configuration and authenticated identity-context endpoint.

- [Organization RBAC foundation v0.1](organization-rbac-foundation-v0.1.md) — permission catalog, role templates, Founder CEO assignment and deny-by-default authorization foundation.
