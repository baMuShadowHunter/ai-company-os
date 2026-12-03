# Domain modeling and authorization research — Company OS

- Date: 2026-12-03
- Status: Research synthesis; not a final technology decision

## Executive summary

Model Company OS around business capabilities and explicit bounded contexts, not a premature microservice list or one giant agent table. Keep the first control plane operationally simple as a modular application, with a separate execution trust boundary.

The domain must distinguish human identity from AI agent identity; org position from permission role; durable task from execution run and ephemeral worker; approval from task status; private agent memory from shared knowledge and live operational state; and model claims from independently recorded evidence.

## 1. Bounded contexts before service boundaries

Microsoft's domain-analysis guidance recommends analyzing the business domain, defining bounded contexts, then modeling entities and aggregates before deciding service boundaries. It notes that the same real-world concept can need different models in different contexts and that boundaries should evolve with workload and business understanding. [Microsoft domain analysis](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis).

Microsoft's tactical DDD guidance describes aggregates, application services and domain events. It advises that a service generally be no smaller than an aggregate and no larger than a bounded context. Domain events coordinate meaningful state changes; integration events should be published asynchronously after the originating transaction commits. [Microsoft tactical DDD](https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd) and [domain event design](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation).

Implication: use bounded contexts as module ownership boundaries now. Do not deploy ten microservices merely because ten contexts appear in the model. The currently required process/trust boundary is control plane versus execution plane.

## 2. Identity and authorization are not the org chart

Microsoft's SaaS identity guidance distinguishes role-based authorization from resource-based authorization and stresses preventing access across tenant boundaries. It notes that authorization data may live in an identity provider or in the application, depending on how frequently it changes. [Microsoft SaaS identity and access](https://learn.microsoft.com/en-us/azure/well-architected/saas/identity-access).

OWASP's multi-tenant security guidance says tenant context should be derived from server-verified identity and current membership; tenant IDs from client headers or request parameters are selectors, not proof of authority. It recommends enforcing tenant ownership across every access path, including caches and storage, and auditing explicitly authorized cross-tenant operations. [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html).

Implication: do not implement access control by checking whether someone is called CEO, CTO or developer. Keep separate principal identity, organization membership, job/agent role, resource scope, permission policy and approval authority.

## 3. Recommended identity vocabulary

| Concept | Meaning | Why separate |
|---|---|---|
| HumanUser | Person who signs in | Human authentication/session |
| AgentIdentity | Durable AI employee identity | Stable role, memory and attribution |
| ServicePrincipal | Non-human connector/scheduler | Integration credentials and API scope |
| RuntimeWorker | Ephemeral execution process | One attempt; no durable company identity |
| OrgPosition | Seat/reporting responsibility | Org chart can change without rewriting identity |
| RoleDefinition | Job/agent responsibility and skill profile | "CTO" is not a permission |
| PermissionRole | Grant set for actions | Least-privilege authorization |
| OrgAssignment | Principal-to-position relationship | Supports transfers, acting roles and history |

This prevents a worker process from inheriting all capabilities of the long-lived agent profile, and allows an agent identity to be reassigned without rewriting audit history.

## 4. Task, run and worker are distinct lifecycles

A task represents business intent and acceptance criteria. A run represents one orchestration/execution lifecycle. An attempt represents one worker claim, retry or recovery generation. A runtime worker is the temporary process.

This distinction supports retry without duplicating the business task, independent QA/review, stale-worker fencing, evidence provenance, cost attribution and reporting failures separately from cancellation or completion.

Lease expiry is not proof of process death. Every external effect must pass through a broker that checks current task generation and authorization, or through a constrained mechanism with equivalent guarantees.

## 5. Approval is an immutable authorization record

A boolean approved=true field on a task is insufficient for high-impact actions. Approval should bind to an exact action type and target, canonical payload or payload hash, repository/branch/PR/head commit or deployment environment, requester/approver/policy version, decision time and expiry.

Any material payload change invalidates that approval. This prevents approval for one diff or target being reused for another.

## 6. Events and reliable cross-context updates

Domain events should describe meaningful business facts, not raw database writes. TaskAcceptedForReview or ApprovalGranted is meaningful; "row updated" is not.

For cross-module/process events:
- persist domain change and outbox message in one database transaction;
- publish asynchronously after commit;
- use consumer inbox/idempotency keys;
- expect at-least-once delivery;
- make side-effect handlers safe to retry.

Do not assume exactly-once delivery across a database and message broker.

## 7. Multi-organization question

The first workflow is described as one company's internal AI office. Carry organization_id from the first schema, but the initial deployment can be single-organization. Do not claim SaaS-grade multi-tenancy until hosted multi-organization scope is decided and isolation is tested.

If multi-organization hosting becomes a requirement, it changes identity, tenant routing, support access, encryption, retention, billing, backups and incident response. It is not merely adding a column.

## 8. Implementation implications

- Use DDD as a modeling method, not a requirement for a heavyweight DDD framework.
- Use a modular control-plane application initially.
- Keep execution separate as proposed in ADR 0001.
- Implement explicit state transitions and invariants before choosing workflow infrastructure.
- Use a transactional outbox/inbox before adding a distributed message broker.
- Keep authorization behind a stable interface; compare application policy, Cedar and OPA only after writing representative authorization cases.
- Avoid a generalized agent marketplace or arbitrary plugin platform before the first coding workflow is reliable.

## 9. Product/CEO review questions

1. Is the first deployment strictly for one company, or should external companies be onboarded in the first release?
2. Can a single AI employee hold multiple org positions, such as CTO and project lead?
3. Which actions may AI managers execute without approval: create subtasks, assign agents, commit to a task branch, open draft PRs?
4. Should branch pushes be pre-authorized per repository/task, or always require human approval?
5. Which company data classes must be hidden from certain departments/agents?
6. What evidence must the CEO see before marking a task complete?
7. Is the minimum first vertical slice a GitHub code task, internal research task, or both?
