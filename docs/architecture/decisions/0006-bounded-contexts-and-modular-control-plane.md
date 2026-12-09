# ADR 0006: Bounded contexts and modular control-plane architecture

- Status: Proposed; requires product/domain review
- Date: 2026-12-03

## Context

Company OS needs a durable model for organization structure, human and AI workforce, goals, projects, tasks, orchestration, execution, approvals, knowledge, integrations and evidence. Creating microservices directly from a feature list would prematurely freeze service boundaries and introduce distributed transactions before workload requirements are known.

The product already requires a meaningful security boundary between control plane and execution plane because agents may run untrusted code and access external tools.

## Decision proposal

Use bounded contexts to define domain ownership and module boundaries. Start with a modular control-plane application and a separate execution service/process boundary. Do not split every bounded context into its own deployable service until operational evidence requires it.

Initial bounded contexts:
1. Identity & Access
2. Organization & Workforce
3. Strategy & Portfolio
4. Work Management
5. Agent Orchestration
6. Execution & Tooling
7. Governance & Audit
8. Knowledge Factory
9. Integrations
10. Reporting & Evidence

Each context owns its vocabulary, invariants, repositories and application use cases. Cross-context communication uses explicit interfaces and meaningful domain events. Cross-process events are published after commit through a transactional outbox and consumed idempotently.

Keep these concepts separate:
- HumanUser, AgentIdentity, ServicePrincipal and ephemeral RuntimeWorker.
- OrgPosition, RoleDefinition and PermissionRole.
- Task, WorkflowRun, TaskExecutionRun, ExecutionAttempt and RuntimeWorker.
- ApprovalRequest/Decision and task status.
- AgentPrivateMemory, SharedKnowledge and LiveOperationalState.
- EvidenceArtifact and unverified model claims.

Use organization_id consistently from the first schema. The initial deployment may be single-organization. This is not a decision to launch hosted multi-tenant SaaS and does not prove tenant isolation; that requires explicit scope and security tests.

## Consequences

Positive:
- Product language and business invariants remain stable as frameworks change.
- Modules can be developed and tested independently without premature microservice operations.
- The control-plane/execution-plane trust boundary remains explicit.
- Human/AI attribution, task retries, approval scope and evidence provenance are modeled correctly.
- Future service extraction can follow actual workload and ownership boundaries.

Costs:
- Requires discipline to prevent cross-module database access and shared-table coupling.
- A modular monolith still needs explicit module APIs, event contracts and tests.
- Outbox/inbox and idempotency add implementation work.
- Single-organization deployment does not eliminate authorization testing at every resource boundary.

## Alternatives

### Immediate microservices per context

Not selected. There is no measured scale or team topology requiring ten services. It would introduce deployment, observability, network authorization and distributed consistency costs too early.

### One undifferentiated application/domain model

Not selected. It would conflate identity, org roles, agent runtime, task state, approvals and knowledge permissions, making authority and lifecycle rules difficult to test.

### Adopt a third-party Company OS as the domain model

Not selected as default. Existing projects remain valuable implementation references, but our product semantics and Knowledge Factory require an owned domain model.

## Required validation

- Review domain vocabulary and first workflow with product owner.
- Write state transition tests for Task, TaskExecution and ApprovalRequest.
- Verify resource authorization and organization scoping on every endpoint.
- Verify outbox/inbox idempotency under duplicate delivery and process crashes.
- Demonstrate one end-to-end task workflow before splitting services.
- Revisit service boundaries only when operational metrics or team ownership justify extraction.

## References

- [Domain modeling and authorization research](../../research/domain-modeling-and-authorization-2026-12-03.md)
- [Company OS domain model v1](../domain-model-v1.md)
- [Microsoft domain analysis](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis)
- [Microsoft tactical DDD](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd)
- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
