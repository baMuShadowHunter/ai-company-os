# Identity and authorization implementation contract v1

- Date: 2026-12-03
- Status: Proposed implementation contract; not production-approved or implemented
- Scope: identity attribution, organization membership, scoped grants, delegation, policy evaluation, approval separation and enforcement boundaries for the first coding-task vertical slice
- Related: domain-model-v1.md, logical-entity-relationship-model-v1.md, authorization-matrix-v1.md, database-schema-blueprint-v0.1.md, postgresql-tenant-isolation-rls-contract-v1.md, control-plane-execution-api-contract-v1.md, execution-runtime-contract-v1.md, ADR 0002, ADR 0003, ADR 0006, ADR 0007

## 1. Purpose and non-goals

**Provisional identity note (2026-12-03):** this v1 contract currently lists RuntimeWorker as a Principal kind for the initial subtype-integrity proof. A later source review recommends modelling the ephemeral runtime as an attempt-scoped WorkerInstance instead. See the proposed [ADR 0010](decisions/0010-runtime-worker-as-worker-instance.md) and [runtime worker identity review](../research/runtime-worker-identity-model-review-2026-12-03.md). No production principal schema decision has been approved; do not build claim migrations from the four-kind prototype without resolving this.

This contract resolves the principal identity and authorization questions that block safe implementation of the first vertical slice.

It defines:
- how a human, durable AI agent, integration service and ephemeral runtime worker are represented;
- how an authenticated identity becomes an organization-scoped actor;
- how permissions, resource grants, delegation and approvals compose;
- where authorization must be enforced;
- what evidence must be recorded;
- the adversarial tests required before real credentials or repositories are connected.

It does not select an authentication vendor, policy engine, ORM, SQL migration tool, API framework, hosting provider or multi-tenant SaaS product scope. It does not certify production security. Those decisions require separate compatibility, threat-model and operational validation.

## 2. Security invariants

1. Deny by default. Missing, ambiguous, expired, revoked or unverifiable authority means deny.
2. A principal ID identifies an actor; it is not itself proof of authentication or permission.
3. Human authentication identities, organization memberships, position assignments and permission grants are separate records.
4. HumanUser, AgentIdentity, ServicePrincipal and RuntimeWorker are distinct principal kinds.
5. RuntimeWorker is an ephemeral attempt-bound actor. It does not inherit the durable AgentIdentity's full authority.
6. Job titles and agent role labels are descriptive. They never grant permissions by themselves.
7. Every allow decision is scoped to organization, action, resource, environment, time and relevant execution generation.
8. A delegated grant cannot exceed the delegator's effective authority or lifetime.
9. An approval authorizes one immutable action payload and target; it is not a general permission.
10. The requester/author cannot satisfy an independent approval or review requirement for the same action.
11. The control plane derives actor, organization and worker-attempt bindings from authenticated server-side records.
12. Workers, models, browser clients and provider webhook payloads cannot assert their own principal kind, organization, role, grant, approval or generation.
13. Every consequential allow, deny, grant, revocation, delegation and approval decision is attributable and auditable.
14. All external side effects pass through a broker that rechecks current grants, policy, approval and fencing immediately before the action.
15. Database row-level security is defence in depth, not a substitute for application authorization or correct connection-role design.

## 3. Principal representation: decision and trade-offs

### 3.1 Recommended logical model

Use one canonical `principals` registry with a stable UUID and a closed `kind` discriminator, plus one-to-one typed subtype tables:

- `human_users`
- `agent_identities`
- `service_principals`
- `runtime_workers`

All generic actor references (audit actor, task creator, policy subject, approval requester/approver, delegation actor) reference `principals(id)`, never an unvalidated pair such as `(actor_type, actor_id)`.

Subtype rows reference `principals(id)` with a unique FK. The subtype table stores kind-specific attributes only. The registry stores only shared identity/lifecycle fields.

Required invariants:
- a principal has exactly one subtype matching `principals.kind`;
- a principal cannot have two different subtype rows;
- inactive, suspended or revoked principals cannot act;
- a runtime worker must be bound to exactly one execution attempt and generation;
- an agent identity belongs to its owning organization unless a later explicit shared-agent product model is approved;
- service principal authority is bounded to an installation/provider integration or an explicit internal service function.

A normal FK enforces that a subtype points to a principal, but does not by itself enforce that every registry row has exactly one matching subtype. Enforce this with a deferred constraint trigger or an equivalent transactionally safe database mechanism, and test it. Do not claim the discriminator alone guarantees subtype integrity.

### 3.2 Why not `(actor_type, actor_id)` polymorphic references?

A pair of unrelated IDs has no ordinary FK to all possible subtype tables. It permits dangling references and makes deletion, joins and tenant checks application-dependent. It is rejected for canonical actor references.

### 3.3 Alternative: typed association tables

Separate tables such as `task_human_assignments`, `task_agent_assignments`, `audit_human_actors` and `audit_agent_actors` provide strong direct FKs but multiply tables and complicate generic policy/audit queries. Keep this as an alternative if subtype-trigger complexity proves unacceptable.

### 3.4 Decision status

The registry-plus-subtype model is the recommended design for prototyping, not an approved production decision. Before migrations, implement a database proof showing subtype completeness, uniqueness, organization consistency and safe lifecycle behavior. If deferred constraints cannot be made reliable with the selected PostgreSQL version and migration approach, compare typed association tables rather than weakening referential integrity.

## 4. Identity records and lifecycle

### 4.1 Shared registry

Conceptual fields:
- `principals.id` UUID primary key;
- `principals.kind` constrained to human, agent, service, runtime_worker;
- `principals.status` constrained to active, suspended, revoked, archived;
- created_at, updated_at, version;
- optional display label for UI only.

Do not put passwords, API tokens, private keys, session cookies or provider refresh tokens in this table.

### 4.2 Human identity

`human_users` references the principal registry and stores user-facing profile fields. Authentication identity is a separate mapping:
- issuer (identity provider);
- immutable subject identifier;
- principal_id;
- verified email/profile claims only as mutable attributes;
- linked_at, last_seen_at, status.

Unique key: (issuer, subject). Email is not the immutable identity key. Do not assume one human has only one login provider or that email never changes.

Authentication provider and account-linking policy remain open. If managed authentication is used, do not store local passwords.

### 4.3 AI agent identity

`agent_identities` references the principal registry and records owning organization, stable key and lifecycle. `agent_profiles` and immutable profile versions record role description, skills, model/provider policy, tool allowlist, memory policy and configuration version.

An agent profile is configuration, not authority. Actual permissions are evaluated from explicit grants at action time. Profile changes require authorization and audit; active attempts continue using their immutable profile/manifest snapshot unless explicitly revoked.

### 4.4 Service principal

`service_principals` identifies a non-human integration or internal service. It stores service purpose, owning organization where applicable, credential reference and status. Credentials live in a dedicated vault/broker and are never returned to an agent or worker unless a reviewed protocol explicitly requires a short-lived scoped token.

A GitHub installation identity is not automatically equivalent to a human user. Webhook authentication proves provider origin, not permission to mutate arbitrary company records.

### 4.5 Runtime worker

`runtime_workers` identifies a process/container and binds it to:
- one execution_attempt_id;
- one generation;
- dispatcher-issued worker identity;
- runtime image/attestation metadata where available;
- issued_at, expires_at and status.

A worker identity is created/activated by the dispatcher, not by model output. It cannot sign in to the CEO UI, create approvals, change roles, mint credentials or access the control-plane database. Revocation/fencing is enforced at the broker even if the worker process remains alive.

## 5. Organization membership and resource ownership

### 5.1 Membership

A principal may be a member of an organization only through an explicit `principal_memberships` row with status, validity interval, inviter/approver and audit provenance.

- Human memberships are created through an authenticated invitation/acceptance flow.
- Agent memberships are provisioned by an authorized human or controlled system workflow.
- Service memberships are limited to the integration's required organization.
- Runtime workers receive attempt-scoped membership/capability context only; do not treat them as normal workforce members.

Enforce at most one active membership per (organization_id, principal_id) using a partial unique index or an equivalent serialized transition. Rejoining creates a new membership history record or a reviewed reactivation transition; do not erase revocation history.

### 5.2 Resource ownership

Every tenant-owned resource has organization_id and a tenant-safe unique key. Child references use composite foreign keys including organization_id. Authorization must verify both:
- the principal is currently entitled in the organization;
- the resource belongs to that same organization and lies within the grant's scope.

A caller-supplied organization ID is only a requested context selector. The server resolves it against authenticated identity and active membership; it is never proof.

### 5.3 Resource grant model

Use normalized grant records for authority that cannot be expressed by a simple organization role:
- principal_id;
- organization_id;
- permission/action key;
- resource type and exact resource ID (or an explicitly supported scope level);
- optional project/task/environment/data-classification bounds;
- valid_from, valid_until, revoked_at;
- grantor principal and grant provenance;
- delegation_allowed flag and delegation ceiling;
- policy version and reason.

Avoid unconstrained JSON as the only representation of security-critical scope. JSON may carry versioned supplementary conditions, but common authorization dimensions need typed columns and constraints.

Resource types must be a closed registry/enum or another FK-backed catalog. For a resource reference, use typed grant tables or a resource registry with FK/tenant integrity; do not introduce another unchecked polymorphic ID pair.

## 6. Roles, permissions and effective authority

Separate:
- Position: CTO, CEO, QA lead, researcher — organizational responsibility.
- RoleDefinition: reusable permission bundle template.
- Permission: stable action key such as `task.assign` or `repository.contents.write`.
- RoleAssignment: principal receives a role within an organization and explicit scope/time.
- ResourceGrant: exact resource-specific authority or a narrowing grant.
- Delegation: temporary authority transferred within a strict ceiling.
- ApprovalDecision: one-time approval for an immutable action.

Role templates are not special superuser identities. A CEO title does not bypass tenant, resource, risk or audit controls. An organization owner may have explicitly defined administrative permissions, but privileged actions remain authenticated, scoped and audited.

Effective authority is the intersection of:
1. active principal;
2. active organization membership;
3. role permissions;
4. exact resource grant/scope;
5. delegation ceiling where acting on delegated authority;
6. task assignment and execution manifest for worker actions;
7. environment, data classification, time, budget and rate constraints;
8. current policy;
9. required independent approval.

A later check can only narrow or deny the action; no downstream component may widen authority.

## 7. Delegation contract

Every delegation records:
- delegator principal;
- recipient AgentIdentity;
- organization and task/project scope;
- allowed permission subset;
- resource/environment/data-classification bounds;
- budget ceiling;
- valid_from/valid_until;
- whether sub-delegation is allowed;
- parent delegation ID where applicable;
- policy version, reason and revocation state.

Rules:
- recipient must be active and a member/authorized agent in the organization;
- delegator must hold every delegated permission at delegation time;
- delegated scope must be a subset of delegator scope;
- delegated expiry cannot exceed delegator grant expiry;
- sub-delegation cannot expand scope, permissions, budget or expiry;
- revocation of a parent delegation invalidates descendants;
- delegation never conveys approval authority unless a separate approval eligibility policy explicitly grants it;
- an agent cannot delegate its own capability-management or policy-administration rights unless explicitly permitted by a separately approved policy;
- workers cannot delegate.

The broker evaluates the full current delegation chain or a transactionally maintained effective grant snapshot with revocation/version checks. A stale cached delegation must not remain usable after revocation.

## 8. Policy decision contract

Every consequential decision should return a structured result:

- decision_id;
- allow/deny;
- stable reason_code;
- authenticated principal_id and kind;
- organization_id;
- action key;
- resource type/id;
- relevant task, attempt and generation;
- matched role/grant/delegation IDs;
- required approval class and approval ID if satisfied;
- policy version;
- evaluated_at;
- correlation/request ID.

Do not expose protected resource existence or sensitive denial details to an unauthorized caller. Internal audit may retain the full reason under restricted access.

Policy evaluation order:
1. authenticate channel/session/worker credential;
2. resolve principal from server-side identity mapping;
3. confirm principal status;
4. resolve active organization membership and requested org context;
5. load target resource under tenant scope;
6. check role permission and exact resource grant;
7. check task assignment/delegation and attempt manifest where applicable;
8. check time, environment, data class, budget, rate and generation;
9. check separation of duties;
10. check required approval against exact action target and canonical payload hash;
11. persist policy decision and continue only if allowed;
12. broker rechecks mutable grants, approval, generation and provider resource immediately before external side effect.

For low-risk reads, audit sampling/retention may differ only after a documented policy decision. For privileged writes, policy decisions must be durably recorded.

## 9. Approval and separation-of-duties contract

Approval eligibility is a separate permission and policy rule, not inferred from CEO/CTO title.

An approval request binds:
- requester;
- organization;
- action type;
- exact target resource;
- canonical payload hash and payload reference;
- repository/base/head commit or environment/artifact version when relevant;
- risk class;
- required approver class/quorum if configured;
- policy version;
- expiry.

A decision binds the same request and payload hash, approver principal, outcome, reason and time. Any target/payload/hash/policy-relevant change invalidates the decision. Revalidate authority at action time.

Minimum separation rules:
- requester cannot approve their own high-impact action;
- authoring agent cannot be the sole independent reviewer;
- runtime worker cannot request a decision as an approver or decide an approval;
- a service principal cannot impersonate a human approver;
- an approval cannot be reused for another repository, PR, branch, commit, environment or payload;
- revocation of membership/grant or expiration of approval before execution causes deny.

Exact approver roles, quorum and risk thresholds remain product policy decisions and must not be guessed.

## 10. Enforcement points and trust boundaries

| Boundary | Required checks | Must not trust |
|---|---|---|
| Browser/API ingress | session/token validation, principal mapping, active membership, resource scope, CSRF/origin protections as applicable | user-supplied principal/org/role |
| Scheduler admission | task state, assignment, agent membership, delegation ceiling, budget, concurrency and approval-to-start policy | agent's proposed authority |
| Dispatcher | control-plane-issued attempt and manifest, unique worker binding, generation and expiry | worker-supplied attempt/org identity |
| Worker event intake | channel authentication, worker-attempt binding, event ID/sequence, generation, schema validation | event actor, org, approval or policy claims |
| Tool/action broker | current generation, manifest capability, live resource grant, delegation, budget, approval hash, idempotency | worker/model claim that action was approved |
| Knowledge retrieval | requester identity, current source ACL, tenant/resource scope before retrieval and before cache/snippet presentation | vector metadata as authorization |
| Evidence intake | attempt ownership, size/type/hash, generation, provenance and artifact policy | declared test success or producer identity alone |
| Database | least-privilege roles, tenant-safe FKs, RLS where appropriate, transaction-local verified context | untrusted session variables as sole security boundary |
| Audit/reporting | actor attribution, immutable references/hashes, policy decision and correlation chain | model-generated completion assertions |

No worker gets a broad application database credential. No agent prompt contains provider private keys. No model can call a privileged provider API directly.

## 11. PostgreSQL and RLS requirements

- Use separate database roles for schema/migration ownership, control-plane runtime, execution/worker-facing services and read-only reporting where practical.
- Runtime workers have no direct database network route or credentials.
- RLS policies must be tested with the exact non-owner runtime roles used in production-like tests.
- Table owners, superusers and roles with BYPASSRLS require special treatment; FORCE ROW LEVEL SECURITY where appropriate, while recognizing owners/superusers still require careful role design.
- If tenant context is set using transaction-local session variables, the application must derive it from authenticated server-side state and use transaction-pooling-compatible behavior. A compromised application role may be able to set arbitrary custom variables; therefore GUC-based RLS alone is not a defence against a fully compromised application process.
- Use composite tenant FKs to prevent cross-tenant relationships independently of query filters.
- Ensure pooled connections cannot retain prior request context; set/reset context transactionally and test connection reuse.
- Test direct SQL paths, background jobs, webhook handlers, admin jobs and migration roles—not only HTTP handlers.
- Never use a privileged connection for ordinary tenant queries.

The existing RLS contract remains the detailed database policy source; this document adds principal semantics and enforcement requirements.

## 12. Audit and revocation

Audit events should record:
- actor principal and kind;
- organization;
- action and target;
- allow/deny and stable reason;
- grant/role/delegation/approval references;
- policy version;
- request/correlation/trace ID;
- before/after hashes where applicable;
- timestamp from trusted server/database clock.

Do not put raw secrets or unnecessary sensitive payloads in audit logs. Store protected immutable payload references/hashes and redact provider responses.

Revocation must affect future broker actions even if a worker is still alive. Cache invalidation strategy, propagation SLA and behavior during policy-store unavailability must be explicitly designed and tested. For high-impact writes, inability to verify current authority means deny.

## 13. First-slice permission matrix

This is the minimum candidate matrix for the first CEO → agent → code change → draft PR → CEO approval workflow. It is not a complete product permission catalog.

| Action | Human CEO | AI manager | Specialist agent | Service principal | Runtime worker |
|---|---|---|---|---|---|
| Create task | Allow if member + task.create | Only if delegated task.create | Deny by default | Deny | Deny |
| Read assigned task | Allow within membership/scope | Allow assigned scope | Allow assigned scope | Only service data scope | Only immutable attempt manifest |
| Assign/delegate work | Allow if scoped workforce/task permissions | Only within delegation ceiling | Deny by default | Deny | Deny |
| Request execution | Allow if policy permits | Allow within task grant | Only if explicitly granted | Scheduler-only internal action | Deny |
| Read granted repository | Through authorized UI/service | Through task grant | Through task grant | Exact installation/resource grant | Broker-mediated only |
| Write task branch | May authorize policy/grant | May request | May propose via broker | Broker executes narrow provider call | Cannot directly use provider credentials |
| Create/update draft PR | May pre-authorize within policy | May request | May request | Broker executes exact scoped operation | Cannot call GitHub directly |
| Review implementation | Human independent reviewer | Not sole reviewer of own delegation output | Independent QA identity only | Deny | Deny |
| Approve merge | Explicit eligible human only; not requester | Deny | Deny | Deny | Deny |
| Merge/deploy | Broker only after valid human approval | Deny | Deny | Broker executes after recheck | Deny |
| Change role/grant/policy | Explicit privileged human only | Deny | Deny | Narrow system provisioning only | Deny |
| Read audit | Explicit audit permission | Narrow operational view only | Deny by default | Own integration records only | Own attempt diagnostics only |

The CEO column does not imply universal access to every connected repository or knowledge source. Every row still requires exact membership, resource and policy checks.

## 14. Adversarial acceptance tests

The following must be automated before connecting real repository credentials:

### Principal integrity
1. Registry row without a subtype cannot commit.
2. Principal with two subtype rows cannot commit.
3. Subtype kind mismatch cannot commit.
4. Suspended/revoked principal is denied at every ingress and broker.
5. Email change does not change immutable human identity mapping.
6. Duplicate (issuer, subject) mapping is rejected.

### Membership and tenant isolation
7. Authenticated user supplies another organization_id: server derives/validates membership; request is denied.
8. Resource ID from another organization is denied without leaking resource existence.
9. Cross-organization composite FK insert/update fails.
10. Revoked membership invalidates a previously cached authorization.
11. Pooled DB connection reused by another organization has no prior tenant context.
12. RLS test executed as actual runtime role denies cross-tenant read/write.

### Grants and delegation
13. Position title without permission grant cannot perform action.
14. Grant for repository A cannot read/write repository B.
15. Expired/revoked grant denies.
16. Delegation cannot exceed parent permission, resource, budget or expiry.
17. Parent delegation revocation invalidates child delegation.
18. Agent cannot grant itself capabilities or policy administration.
19. Runtime worker cannot delegate.

### Approval and separation of duties
20. Requester cannot approve own high-impact action.
21. Agent author cannot satisfy independent-review requirement.
22. Worker/service principal cannot approve as a human.
23. Payload or target changes after approval invalidate approval.
24. PR head SHA changes after approval: merge denied pending a new approval.
25. Approval expires or approver loses eligibility before execution: broker denies.

### Runtime and broker
26. Worker-supplied organization/principal/role values are ignored.
27. Stale generation cannot update task state or perform broker action.
28. Worker ID not bound to the attempt is denied.
29. Revoked repository grant blocks the next broker call even if worker process is alive.
30. Duplicate tool request with same idempotency key does not duplicate provider action.
31. Provider timeout triggers reconciliation before retry.
32. Worker cannot reach control-plane DB or provider API directly in the deployed network policy.

### Knowledge and evidence
33. Vector/search filter cannot expose an inaccessible document.
34. Stale source ACL beyond configured revocation SLA fails closed.
35. Worker cannot attach evidence to another attempt/generation.
36. Model claim “tests passed” without captured command/process receipt does not satisfy acceptance criteria.
37. Artifact hash/size/type mismatch is quarantined and not published.

Tests 32 and the network/credential checks require an actual isolated runtime prototype; they cannot be proven by unit tests alone.

## 15. Implementation sequence and exit gates

1. **Domain proof:** implement branded principal IDs, principal-kind discriminated unions and authorization decision types without selecting an ORM.
2. **Database proof:** prototype registry/subtype integrity, membership uniqueness, tenant composite FKs and revocation history in a disposable PostgreSQL instance.
3. **Policy proof:** implement a small deterministic policy evaluator for the first-slice actions; table-driven tests for allow/deny and reason codes.
4. **API proof:** authenticate a human through a provider-neutral adapter interface; provider selection remains a separate decision.
5. **Worker proof:** issue one attempt-bound worker identity and immutable manifest; reject spoofed identity and stale generation.
6. **Broker proof:** one repository read/write operation through a broker using a narrowly scoped GitHub App installation token; no token to model context.
7. **Approval proof:** exact payload hash approval, separation-of-duties and revalidation immediately before broker action.
8. **RLS proof:** test exact runtime DB roles and pooled connections.
9. **Failure proof:** run the adversarial tests above and record logs/artifacts.
10. **Architecture review:** compare results with threat model; update ADRs and schema blueprint before production migrations.

Do not build a general-purpose enterprise policy engine before the first vertical slice proves the required policy complexity. A small explicit policy module is the MVP candidate; adopt an external engine only if measured policy complexity, administration needs or performance justify it.

## 16. Unresolved decisions — deliberately not guessed

- Single-founder/single-company self-hosted launch versus multiple human users in one company versus hosted multi-organization SaaS.
- Human authentication provider, session model, MFA/passkey requirements and account recovery.
- Whether one human may link multiple identity providers and how account linking is verified.
- Whether agents are organization-owned only or can be shared across organizations.
- Whether service principals are global platform identities or organization-owned identities.
- Exact organization owner/CEO/approver powers and separation-of-duties quorum.
- Resource scope hierarchy and whether project-level grants inherit to tasks/repositories.
- Data classification taxonomy and ACL revocation service-level objective.
- Break-glass access, emergency approvals and audit retention.
- Exact policy evaluation/cache invalidation approach.
- PostgreSQL version, connection pooler, schema migration tool and deferred-trigger implementation details.

These are explicit product/security decisions. Until resolved, implementation must use the narrowest safe behavior and deny ambiguous access.

## 17. References

- PostgreSQL constraints: https://www.postgresql.org/docs/current/ddl-constraints.html
- PostgreSQL row security: https://www.postgresql.org/docs/18/ddl-rowsecurity.html
- OWASP Authorization Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- OWASP Multi-Tenant Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html
- NIST RBAC model: https://csrc.nist.gov/projects/role-based-access-control
- GitHub App permissions: https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app

This contract is a design/prototype specification, not a production security certification, approved permission policy or claim that any controls are already implemented.
