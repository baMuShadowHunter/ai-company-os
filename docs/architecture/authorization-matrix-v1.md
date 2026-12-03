# Authorization matrix v1 — proposed policy model

- Date: 2026-12-03
- Status: Proposed; not implemented or approved as production policy
- Related: domain-model-v1.md, ADR 0002, ADR 0003, ADR 0006, execution-runtime-contract-v1.md

## 1. Policy principles

1. Deny by default. A role grants an action only within an explicit organization, project, task, resource and time scope.
2. Position titles (CEO, CTO, manager, engineer, QA) describe responsibility; they do not directly confer permissions.
3. A human or agent receives authority through an explicit, revocable assignment and permission grant.
4. AgentIdentity and RuntimeWorker are separate principals. A worker receives only the attempt's scoped capabilities; it never inherits all permissions of its parent agent.
5. Authentication, membership, role permission, resource scope, policy constraints and approval are separate checks.
6. The control plane derives principal and organization context from authenticated server-side state. Never trust IDs or roles supplied by the browser, task prompt, agent output or tool arguments.
7. An approval is a one-time authorization for a specific immutable action payload and target. It is not a reusable role grant.
8. Every allow and deny for consequential actions is auditable.

## 2. Principal classes

| Principal | Typical use | Default authority |
|---|---|---|
| HumanUser | CEO, managers, employees, reviewers | None until authenticated and granted membership/permissions |
| AgentIdentity | AI COO, CTO, researcher, developer, QA | No human-equivalent authority; explicit task and capability grants only |
| ServicePrincipal | GitHub connector, webhook receiver, scheduler, credential broker | Narrow machine-to-machine scopes only |
| RuntimeWorker | One ephemeral task attempt | Only its execution manifest and broker-mediated capabilities |

A runtime worker must not be allowed to mint credentials, change its own policy, create approvals, alter organization roles or bypass the action broker.

## 3. Permission catalog

Permissions should be stable action identifiers, not UI labels. Initial catalog:

### Organization and workforce
- `org.read`, `org.settings.update`
- `workforce.read`, `workforce.assignment.manage`
- `agent.profile.read`, `agent.profile.configure`, `agent.capabilities.grant`

### Strategy and projects
- `goal.read`, `goal.create`, `goal.update`
- `project.read`, `project.create`, `project.update`, `project.archive`

### Work management
- `task.read`, `task.create`, `task.update`, `task.assign`, `task.cancel`
- `task.review.submit`, `task.review.override`

### Orchestration and execution
- `workflow.plan`, `workflow.start`, `workflow.cancel`
- `execution.read`, `execution.admit`, `execution.cancel`, `execution.retry`
- `tool.request`, `runtime.policy.read`

### Governance
- `approval.request`, `approval.decide`, `approval.revoke`
- `policy.read`, `policy.update`, `audit.read`

### Integrations and repositories
- `integration.read`, `integration.install`, `integration.revoke`
- `repository.read`, `repository.branch.create`, `repository.contents.write`
- `repository.pull_request.create`, `repository.pull_request.update`
- `repository.pull_request.merge`, `repository.release.create`, `repository.deploy`

### Knowledge and reporting
- `knowledge.read`, `knowledge.ingest`, `knowledge.publish`, `knowledge.delete`
- `evidence.read`, `evidence.publish`, `report.read`, `report.publish`

This list is a vocabulary proposal. Each action still requires resource-level authorization and policy checks.

## 4. Example role templates

These are starting templates, not automatic permissions based on job title.

| Role template | Typical permissions | Explicit exclusions |
|---|---|---|
| Organization Owner (human) | Organization settings, workforce/role management, policy administration, audit access, approval authority where assigned | No invisible bypass; sensitive actions remain authenticated and audited |
| CEO / Executive (human) | Goals/projects/tasks read and manage, task creation, reports, approval decisions within configured approval scope | No automatic access to every restricted knowledge source or credential |
| AI Manager | Read assigned goals/projects/tasks; plan/delegate tasks; update assigned task plans; request execution and approvals; produce reports | Cannot approve its own high-impact actions, grant permissions, merge, deploy or change global policy |
| Specialist Agent | Read assigned task context; propose changes; invoke explicitly allowed tools; submit outputs/evidence | Cannot self-assign, widen scope, approve, publish external effects outside grant or access unrelated projects |
| Independent Reviewer / QA | Read task requirements, diff and evidence; run approved checks; submit review decision | Cannot modify implementation under review in the same review identity; cannot approve own work |
| Integration Service | Exact provider installation and event/action scopes | No interactive UI authority or unrelated company data access |
| Runtime Worker | Read execution manifest; operate within assigned workspace; submit output/evidence | No control-plane DB, approval API, org settings, credential minting, unrestricted network or direct merge/deploy |

A person may hold more than one role template, but separation-of-duties rules still apply. For example, the implementation agent must not be the independent reviewer for the same change.

## 5. Resource scope dimensions

Every grant should be represented as a structured scope, not a free-text role:

- organization_id (required);
- project_id and task_id (optional, narrower scope);
- repository_grant_id / connector_installation_id / knowledge_source_id (when relevant);
- permitted action set;
- permitted environment (development, staging, production);
- data classification;
- budget ceiling and time window;
- delegation rules (whether this principal may delegate and what subset);
- approval requirement and policy version;
- validity interval and revocation state.

A narrower scope may reduce authority. It must never create authority absent from the permission grant.

## 6. Decision algorithm

For every request, evaluate in this order:

1. Authenticate principal and validate credential/session.
2. Resolve organization membership from trusted server-side identity.
3. Confirm principal is active and not suspended.
4. Resolve active role/assignment grants for the action.
5. Check target resource belongs to the organization and is within the grant's project/task/resource scope.
6. Check task execution generation, worker identity and manifest validity for runtime actions.
7. Check data classification, environment, budget, time and capability constraints.
8. Determine whether a separate approval is required; validate approver authority and immutable payload binding.
9. Execute only through the appropriate service/broker.
10. Write an audit decision and action receipt; denied requests are recorded without leaking protected resource details.

Policy evaluation must be server-side. The LLM may propose the action and explain intent; it cannot decide the policy result.

## 7. High-impact action policy

The following require an explicit human decision unless a future policy is separately reviewed and approved:

| Action | Baseline rule |
|---|---|
| Create task branch and push task commits | May be pre-authorized per repository/task policy; otherwise request approval |
| Open/update draft PR | May be pre-authorized for approved repository/task scope; audit exact head/base |
| Mark review passed | Independent reviewer identity and required evidence |
| Merge PR | Explicit human approval bound to repository, PR, base SHA and head SHA |
| Deploy/release | Explicit human approval bound to artifact, environment and version |
| Change repository grants or install connector | Explicit human approval |
| Change agent capabilities or global policy | Explicit human approval |
| Delete/export sensitive data | Explicit human approval and data policy |
| Exceed budget or increase budget | Explicit human approval |
| Override failed checks/review | Explicit human approval with reason; never silent |

A pull request approval is not automatically permission to merge. A merge approval must bind to the exact immutable target and must expire or be invalidated if the PR head changes.

## 8. Separation-of-duties rules

- Requester cannot approve their own high-impact action.
- Agent that authored a change cannot be its sole independent reviewer.
- RuntimeWorker cannot approve or create an approval request decision.
- Agent manager cannot grant its own AgentIdentity broader capabilities.
- Credential broker cannot approve policy; it enforces a decision from the policy/approval service.
- A human who approves a merge cannot silently alter the approved commit or target afterward.
- Emergency override, if ever implemented, requires a separate privileged human identity, reason, expiry and immutable audit trail.

## 9. Knowledge authorization

Knowledge access is checked before retrieval and again before presenting cached or derived content when policy freshness requires it.

- Organization, project, course or department scope is not itself a permission.
- Source ACLs are mapped to canonical grants and current group membership.
- Search/vector metadata filters narrow candidates; they never establish authority.
- Model-generated identity, group or ACL values are ignored.
- If source ACL state is stale, missing or cannot be revalidated within the source's revocation SLA, protected content fails closed.
- Citations and snippets must not disclose titles, metadata or excerpts from inaccessible sources.
- Live operational reads use the requesting principal's current access against the authoritative source.

## 10. Required policy test matrix

| Test | Expected result |
|---|---|
| Unauthenticated user requests task | Deny |
| Authenticated user supplies another organization_id in request | Ignore client value; derive membership server-side; deny if not member |
| Agent reads unrelated project task | Deny |
| Specialist changes its own capabilities | Deny |
| RuntimeWorker calls approval endpoint | Deny |
| Worker generation is stale | Deny all state changes and broker actions |
| Reviewer is same identity as author | Review cannot satisfy independent-review requirement |
| Agent requests merge without human approval | Deny |
| Human approval exists but PR head SHA changed | Deny; require new approval |
| Repository grant revoked while worker remains alive | Broker denies next external action |
| Knowledge ACL snapshot is stale beyond policy SLA | Fail closed |
| Model supplies a different user/tenant in tool args | Ignore; use authenticated context |
| Duplicate webhook arrives | Idempotent processing; no duplicate action |
| User requests export outside data scope | Deny and audit |

## 11. Open decisions before implementation

- Single-owner self-hosted deployment vs multiple human users and hosted organizations.
- Which human roles can approve which risk classes and thresholds.
- Whether AI managers may delegate to other managers or only specialists.
- Whether branch push and draft PR creation are pre-authorized by default.
- Data classification taxonomy and knowledge revocation SLAs.
- Emergency access/break-glass policy.
- Whether to use a policy engine or a small explicit application policy module initially.

## References

- [Domain model v1](domain-model-v1.md)
- [Execution runtime contract v1](execution-runtime-contract-v1.md)
- [GitHub App credential model ADR](decisions/0002-github-app-credential-model.md)
- [GitHub App permissions guidance](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app)
- [GitHub REST API permission requirements](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens)
- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
