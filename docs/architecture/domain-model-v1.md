# Company OS domain model v1 — proposed

- Date: 2026-12-03
- Status: Proposed conceptual model; not database schema or implementation
- Scope: CEO task assignment through agent execution, review, evidence and human-approved publication

## 1. Modeling rules

1. Model business language before choosing framework tables or microservices.
2. Keep human identity, AI agent identity, organizational position, permission role and runtime worker identity distinct.
3. Keep a durable business task separate from each execution attempt.
4. Keep agent-private working memory separate from shared company knowledge and source-of-truth records.
5. Treat approval as authorization over an immutable action payload, not a boolean field on a task.
6. Evidence is a first-class record. An agent saying work is complete is not evidence.
7. Use domain events for meaningful state changes; persist outbox records in the same transaction when publishing cross-context events.
8. Begin with a modular control-plane application and a separate execution trust boundary. Bounded contexts are module boundaries, not a mandate to deploy every module as a microservice.
9. Use organization_id consistently from the first schema. The initial deployment can be single-organization; this does not prove multi-tenant isolation or decide hosted SaaS scope.

## 2. Bounded contexts

| Context | Owns | Does not own |
|---|---|---|
| Identity & Access | Human users, authentication identities, memberships, grants, policy decisions | Org chart semantics or agent runtime |
| Organization & Workforce | Departments, positions, reporting lines, human/AI assignments, agent profiles and skills | Authentication credentials or task execution |
| Strategy & Portfolio | Company goals, initiatives, projects, outcomes and priorities | Individual execution attempts |
| Work Management | Tasks, dependencies, acceptance criteria, assignment intent, status and review state | Runtime process state or external credentials |
| Agent Orchestration | Agent selection, delegation, workflow definitions, manager/specialist coordination | Human identity and broad authorization policy |
| Execution & Tooling | Runs, attempts, worker leases, workspaces, tool calls, resource limits and runtime output | Canonical task authority or company DB access |
| Governance & Audit | Approval requests/decisions, policy exceptions, audit events and budget authorizations | Executing the approved action |
| Knowledge Factory | Sources, source objects/revisions, ACL snapshots, ingestion, chunks, retrieval provenance and citations | Source-system truth or final identity authority |
| Integrations | Provider installations, external object mappings, webhook inbox and outbound action receipts | Company task lifecycle or final authorization |
| Reporting & Evidence | Evidence artifacts, test/review results, completion reports and traceability | Self-certifying an unverified result |

These are logical ownership boundaries. Keep the first deployment simple and split processes only when operational or security evidence justifies it.

## 3. Identity and organization model

### Principal types

- HumanUser: a person who signs in and acts in the UI.
- AgentIdentity: a named AI worker identity with a stable ID, role/skill profile and policy-constrained capabilities.
- ServicePrincipal: a non-human integration identity such as a GitHub connector or scheduler. It is not an AI employee.
- RuntimeWorker: an ephemeral process/container that executes one attempt. It is not the agent's durable identity and must not inherit all of the agent's permissions.

A display name, prompt text or model-generated identity is never proof of authority.

### Organization concepts

- Organization: root business boundary and owner of company data.
- Department: organizational unit such as Engineering, Research, Marketing or Operations.
- Position: a named seat, e.g. CTO, Engineering Manager or QA Lead.
- RoleDefinition: reusable job/agent role describing responsibilities and expected outputs.
- OrgAssignment: time-bounded assignment of a human or agent principal to a position, optionally scoped to a department/project.
- AgentProfile: durable configuration including role, capabilities, approved tools, model/provider policy, skills, memory policy and manager relationship.

Do not conflate an org position with a permission role. “CTO” describes responsibility; “may approve GitHub write access” is a permission.

### Example

The CTO position may be assigned to an AgentIdentity with the technical-lead role definition. That agent may delegate implementation to a backend-engineer agent. The runtime worker executing the attempt receives only that attempt's narrow capabilities.

## 4. Portfolio and work model

### Strategy & Portfolio

- CompanyGoal: desired measurable company outcome with owner, time horizon and success measures.
- Initiative: coordinated body of work intended to advance one or more goals.
- Project: bounded delivery scope, with sponsor, owner, resource links, milestones and status.
- Milestone: meaningful checkpoint within a project.
- OutcomeMetric: measurement definition and observed values with source and timestamp.

Goals, initiatives and projects are not interchangeable. A project may support several goals; a goal may be advanced by several projects.

### Work Management

- Task: durable unit of work with title, description, creator, assignee intent, priority, acceptance criteria, dependencies, budget ceiling, due date and lifecycle state.
- TaskDependency: typed relationship such as blocks, depends-on or related-to.
- TaskAssignment: assignment to a principal/agent or org position, with scope and history.
- TaskReview: independent review result and reviewer identity.
- TaskComment: discussion entry with author and timestamp.

Task status belongs to the durable task. Runtime status belongs to an execution run. Do not use one status field for both.

### Proposed task lifecycle

Draft → Ready → Assigned → In Progress → Review → Completed.

Other explicit states: Blocked, Cancelled, Failed. Failed means retry policy is exhausted or a human closes the task.

A retry does not create a new business task. It creates a new execution attempt under the same task, with a new run/attempt identity and fencing generation.

A task may enter Completed only when required acceptance criteria have evidence, required automated checks have recorded results, required independent review has passed or been explicitly waived by an authorized human, required publication actions are confirmed, and no blocking dependency remains. Exact policy varies by task type and is not implemented.

## 5. Agent orchestration and execution model

| Record | Lifetime | Purpose |
|---|---|---|
| AgentIdentity / AgentProfile | Durable | Who the AI employee is and its role/configuration |
| Delegation | One decision | Which agent is asked to do what, by whom and under what scope |
| WorkflowRun | One orchestration instance | Multi-step manager/specialist process |
| TaskExecutionRun | One task execution lifecycle | Durable link between task and execution |
| ExecutionAttempt | One claim/attempt | Retry, lease and fencing generation |
| RuntimeWorker | Ephemeral | Process/container currently doing work |
| ToolInvocation | One tool call | Requested action, policy result and outcome |
| Workspace | Attempt-scoped | Isolated checkout/filesystem |
| Artifact | Durable output | Diff, log, test report, document or generated file |

The agent proposes actions. The control plane decides whether an action is authorized. The runtime performs only authorized operations. The evidence layer records what actually happened.

Rules:
- A task may have multiple runs over its lifetime.
- A run may have multiple attempts due to crash/retry.
- Each attempt has a unique increasing fencing generation.
- Lease expiry only permits recovery; it does not prove the old worker is dead.
- Only the current generation can renew or change run state.
- Workers do not hold broad permanent credentials.
- External side effects pass through a broker that rechecks generation and policy immediately before action.
- Use idempotency/reconciliation where target APIs permit it.

## 6. Governance and approval model

ApprovalRequest includes organization, requester, task/run/attempt references, action type, target resource, immutable action payload or canonical hash, risk classification, requested capability, expiry and policy version.

ApprovalDecision includes approver principal, verified authority, approve/reject/return-for-changes outcome, exact payload hash, decision time, reason and policy version.

Changing the payload after approval invalidates the approval. A new payload requires a new approval. Approval is not transferable between repositories, branches, commits, environments or deployments unless policy explicitly defines that scope.

Require explicit human approval for:
- merging a pull request;
- deploying or releasing;
- changing production configuration or data;
- granting new repository, connector or organization permissions;
- spending above an approved budget;
- changing organization-wide policy or agent capabilities;
- deleting or exporting sensitive organizational data.

Pre-authorized low-risk actions may be allowed only through explicit scoped policy with an audit trail.

## 7. Knowledge and memory model

Three separate concepts:

1. AgentPrivateMemory: agent-specific preferences, task continuity and working notes. Not automatically visible to other agents.
2. SharedKnowledge: approved organization/project knowledge with source, provenance, revision, ACL, retention and citation metadata.
3. OperationalState: current facts in authoritative systems, such as task status, CI state, student progress or ticket status. Fetch live through a scoped adapter when freshness matters.

A conversation transcript is a source, not automatically a trusted company fact. Ingestion must preserve origin and access policy; extraction must not silently turn speculation into canonical truth.

Suggested entities: KnowledgeSource, SourceConnection, SourceObject, SourceRevision, SourceAccessGrant, IngestionRun, SyncCheckpoint, KnowledgeDocument, Chunk, Embedding, KnowledgeScope, RetrievalTrace, Citation and DeletionTombstone.

Canonical relational records remain authoritative. Search and vector indexes are derived and rebuildable.

## 8. Integrations and evidence

Integration records:
- ConnectorInstallation: approved connection to an external provider.
- ExternalResourceGrant: exact repository/project/mailbox/site/resource and allowed permissions.
- ExternalObjectLink: maps internal IDs to provider IDs.
- WebhookInboxEvent: deduplicated inbound event and processing status.
- ExternalActionReceipt: idempotency key, action scope, provider response reference and reconciliation state.

Evidence records should include artifact type, immutable storage reference/hash, producer principal, run/attempt, source repository/base/head commit/branch when applicable, command/check name, exit status, timestamps, runtime image/version, provenance and redaction status.

A model-generated sentence saying tests passed is only a claim until linked to a recorded test process and result.

## 9. Aggregate candidates and transaction boundaries

| Aggregate root | Consistency responsibilities |
|---|---|
| Organization | Organization lifecycle and configuration invariants |
| OrgUnit | Department hierarchy and valid parent relationships |
| OrgPosition | Reporting line and assignment rules |
| AgentProfile | Agent configuration and allowed capabilities |
| Project | Project ownership, status and goal links |
| Task | Task lifecycle, acceptance criteria, dependency and assignment intent |
| TaskExecution | Run/attempt creation, claim generation and ownership transitions |
| ApprovalRequest | Immutable payload, decision and expiry invariants |
| ConnectorInstallation | Provider connection status and granted scopes |
| KnowledgeSource | Source lifecycle, sync cursor and revision publication rules |
| EvidenceArtifact | Immutable evidence metadata and provenance |

Do not put the whole company tree, all tasks or all knowledge in one giant aggregate. Validate aggregate boundaries against real transaction and concurrency needs during implementation.

## 10. Initial domain events

Organization/workforce: PrincipalInvited, OrgPositionCreated, PrincipalAssignedToPosition, AgentCapabilitiesChanged.

Strategy/work: CompanyGoalCreated, ProjectStarted, TaskCreated, TaskAssigned, TaskBlocked, TaskAcceptedForReview, TaskReviewPassed, TaskReviewFailed, TaskCompleted, TaskCancelled.

Orchestration/execution: AgentDelegationIssued, WorkflowStarted, ExecutionAttemptClaimed, ExecutionLeaseRenewed, ExecutionAttemptFenced, ExecutionAttemptFailed, ExecutionAttemptCompleted, EvidenceArtifactRecorded.

Governance: ApprovalRequested, ApprovalGranted, ApprovalRejected, ApprovalExpired, PolicyDeniedAction.

Knowledge/integrations: ConnectorInstalled, SourceSyncStarted, SourceRevisionPublished, SourcePermissionSnapshotUpdated, SourceDeletionConfirmed, KnowledgeRetrieved, ExternalActionRequested, ExternalActionConfirmed, ExternalActionReconciliationRequired.

Publish integration events only after the originating transaction commits. Use outbox/inbox and idempotent consumers; assume at-least-once delivery.

## 11. Authorization model

Use layered authorization:
- Authentication establishes the principal.
- Organization membership establishes current organization context.
- Role-based permissions grant baseline actions.
- Resource-based checks scope access to a project, task, repository, connector or knowledge source.
- Policy constraints apply risk, budget, environment, task generation and approval requirements.
- Audit records permitted and denied consequential actions.

A CEO title must not be an unconditional bypass. Human authority is scoped, authenticated and auditable. System administrators, organization owners and delegated approvers are distinct policy concepts to define.

Derive organization context from server-verified membership. Never trust organization/principal IDs supplied only in client headers, URL parameters, task descriptions or model output.

## 12. First vertical slice

CEO asks: “Investigate and fix the login redirect bug in repository X.”

1. Identity & Access authenticates the CEO and verifies organization and repository grant.
2. Work Management creates a task with acceptance criteria and budget.
3. Agent Orchestration selects the CTO/engineering manager and records delegation.
4. The manager creates implementation and QA subtasks with dependencies.
5. Execution creates an attempt, increments fencing generation and provisions an isolated worktree.
6. Credential broker grants only the required repository and permissions.
7. Coding agent investigates and proposes a patch; worker returns diff, logs and test evidence.
8. QA/reviewer checks acceptance criteria, regression tests and diff independently.
9. Integrations opens or updates a draft PR through the broker, with an external action receipt.
10. Reporting creates a CEO review packet linking task, commits, tests, review findings and draft PR.
11. CEO explicitly approves or rejects merge. Approval binds to the exact PR/head commit and policy scope.
12. The system records the result and updates task/goal reporting from verified events.

## 13. Decisions still open

- Single-company self-hosted product only, or eventual hosted multi-organization SaaS.
- Whether departments and positions can be nested arbitrarily or use constrained hierarchy.
- Whether one agent can hold multiple positions and how delegation authority is derived.
- Which permission policy engine is justified.
- Task/run/attempt state machine details per task type.
- Budget units, model cost attribution and hard enforcement points.
- Agent-private memory retention, visibility and user controls.
- Audit retention, deletion and export requirements.
- Whether branch pushes and draft PR creation need approval or can be pre-authorized.
- Which workflow/event infrastructure is needed; avoid selecting a broker before requirements are measured.

## 14. Implementation gate

This is not a migration plan. Before creating tables:
- review vocabulary with product owner;
- write invariants and transition tests for Task, TaskExecution and ApprovalRequest;
- threat-model organization membership and resource authorization;
- test claim/fencing under concurrent workers;
- define evidence schemas for one coding workflow;
- prove the first vertical slice before splitting services.
