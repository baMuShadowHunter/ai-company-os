# MVP vertical slice v0.2 — personal company operating system

- Date: 2026-12-04
- Status: Proposed delivery baseline aligned to the personal Company OS charter; owner review required before production use
- Target: Prove one owner-controlled project-to-deliverable lifecycle that can support different project types
- Related: [Personal Company OS product charter](personal-company-os-product-charter-v0.1.md), domain-model-v1.md, state-machines-v1.md, authorization-matrix-v1.md

## 1. Product hypothesis

The first useful release is a practical owner/CEO workspace for managing a portfolio of different projects and coordinating a supervised AI workforce.

It must not be designed only for coding tasks. The same core operating model should support:
- maintaining and growing an existing product;
- researching and building a new product from scratch;
- marketing and growth campaigns;
- writing, design and media/content editing;
- internal operations and other project work.

The first pilot workflow is intentionally not selected in this document. Choose it based on the owner's immediate priority and access to a real, safely testable project. Do not assume GitHub coding is always the first or only workflow.

The first slice proves project context, task ownership, manager planning, specialist execution, review, evidence and owner control. A workflow-specific adapter (for example, GitHub or a content tool) plugs into that common lifecycle.

## 2. Primary owner journey

1. Owner opens the portfolio workspace and sees active projects, blockers, upcoming work and decisions requiring attention.
2. Owner creates or selects a project and records its purpose, desired outcome and relevant context.
3. Owner submits a task in natural language or creates it with structured acceptance criteria.
4. The responsible AI manager reviews project context and proposes a plan, deliverables, subtasks, dependencies, risks, cost estimate and required access.
5. Owner reviews the plan when required and approves the scope/budget.
6. Manager delegates bounded work to one or more specialist employees.
7. Specialists execute using only approved tools, project context and resource permissions.
8. The system captures actual outputs, evidence, tool receipts, cost and execution history.
9. An independent reviewer checks the deliverables against acceptance criteria.
10. The manager submits a completion report with links to outputs, evidence, risks, limitations and remaining decisions.
11. Owner accepts, requests changes, or approves any consequential external action.

## 3. Must-have common platform scope

### Owner workspace and portfolio
- Owner-controlled initial workspace; no public SaaS onboarding requirement.
- Portfolio list and project detail views.
- Multiple unrelated projects supported by the same core model.
- Project purpose, owner, status, outcomes, milestones, tasks, context and connected resources.
- Clear separation between existing-product projects and new-product initiatives through project metadata/context, without hardcoding one industry.
- Cross-project attention view for blocked work, pending approvals, deadlines and risks.

### Project and work management
- Create/read projects and create/read/update/assign tasks in staged increments.
- Task acceptance criteria, dependencies, priority, due date and project scope.
- Durable task history distinct from individual execution runs and attempts.
- Support for non-code deliverables as well as code changes.
- Project-specific knowledge and resource permissions.

### AI workforce and orchestration
- Configurable executive, manager, specialist and reviewer responsibilities.
- AI roles are assignable/configurable; creating a role does not imply its runtime exists.
- Manager plan and specialist delegation are persisted as separate records.
- Delegation cannot grant new permissions.
- Runtime worker identity is separate from durable agent identity.
- Human approval gates for actions outside configured authority.

### Execution and evidence
- Durable execution run/attempt records, status timeline, recovery and idempotency.
- Tool execution through scoped adapters/brokers, not unrestricted model-generated actions.
- Deliverables stored or linked with provenance, hashes/receipts where applicable.
- Evidence is appropriate to the work type: tests and diffs for code; source links and research notes for research; assets and review records for content/design; campaign configuration and analytics receipts for marketing.
- Independent review outcome and reasons.
- Agent claims, observed tool results, verified evidence and owner approval shown as distinct states.

### Governance
- Owner approval inbox for consequential actions.
- Explicit budgets/limits for model and tool usage.
- Audit history for plans, assignments, permissions, approvals and external side effects.
- Revocation and scope checks at action time.
- No autonomous financial transfers, production deployment, public publishing or destructive action by default.

### Knowledge
- Attach approved project documents, decisions and source links to tasks.
- Keep private agent working context separate from shared company/project knowledge.
- Source-aware retrieval with provenance and permission checks.
- Live status is read from connected source systems when they remain the source of truth.
- Full automatic Knowledge Factory ingestion can be staged after the core lifecycle is safe.

## 4. Workflow adapters — staged, not all required for MVP

The common project/task/review model should be reusable across adapters. Examples:

| Work type | Possible inputs | Example deliverables/evidence |
|---|---|---|
| Existing software product | Repository, issue tracker, product docs | Code diff, tests, PR, release notes |
| New product | Idea, research, requirements, design brief | Validation report, PRD, prototype, implementation |
| Marketing/growth | Product context, audience, goals, channel data | Positioning, campaign assets, publishing approval, analytics report |
| Content/editing | Brief, source media, brand rules, references | Edited copy/media, source assets, review checklist, export files |
| Research/operations | Question, process, source systems | Cited research, SOP, comparison, operational report |

These are examples of extensibility requirements, not claims that the listed integrations or adapters are implemented.

## 5. Explicitly deferred

- Animated/3D virtual office and avatars.
- Fully autonomous company operation or unrestricted self-directed agents.
- Public multi-tenant SaaS onboarding, billing and customer administration.
- A large catalog of production integrations before individual connectors are justified.
- Automatic organization-wide ingestion of every conversation and app.
- Autonomous merge, production deployment, public publishing or financial transactions.
- Agent marketplace and public role templates.
- Mobile-native application.
- Multiple workflow engines or a microservice split without measured need.
- Unrestricted shell, arbitrary network egress or direct access to control-plane credentials.

Deferred does not mean permanently rejected; it means the core owner workflow and trust boundaries must be demonstrated first.

## 6. Security, reliability and quality gates

### Security
- Authenticated owner identity and server-derived workspace/project scope.
- Deny-by-default authorization; role titles do not confer permissions.
- Least-privilege tool credentials and project/resource grants.
- No secrets in prompts, worker logs, artifacts or audit events.
- External writes brokered and auditable.
- Approval binds to the exact action, target and payload.
- Revoked grants and stale execution generations are denied at action time.

### Reliability
- Duplicate events do not duplicate state transitions or external actions.
- Interrupted tasks can resume or retry without losing history.
- Uncertain provider outcomes are reconciled before retry.
- Task status is distinct from workflow/run/attempt status.
- Every partial, failed or blocked task is visible and diagnosable.

### Usability
- Owner can understand portfolio health and next decisions without reading raw logs.
- Each project has clear goal, context, owner, deliverables and activity.
- Manager proposals are distinguishable from approved plans and actual execution.
- Completion reports link claims to evidence.
- Approval screens state exact consequences and targets.
- Non-code work is not forced into software-only concepts such as branches and pull requests.

### Maintainability
- Modular control plane with adapters for external tools and workflow types.
- Versioned contracts and deterministic domain transitions.
- Automated unit, integration, authorization and recovery tests.
- Material architecture changes recorded with evidence and trade-offs.
- CI usage kept economical; group code/test changes to avoid unnecessary workflow runs.

## 7. Delivery milestones

| Milestone | Deliverable | Exit gate |
|---|---|---|
| M0 — product baseline | Personal product charter, project taxonomy evidence, first pilot selection | Owner confirms pilot and success outcome |
| M1 — owner/portfolio foundation | Owner workspace, projects, project context, tasks and audit history | Multiple project types represented without schema hacks |
| M2 — first supervised work loop | Manager plan, specialist assignment, scoped execution, review and owner report | One real pilot completed with evidence |
| M3 — recovery and governance | Durable runs/attempts, budgets, approvals, idempotency and recovery | Failure, duplicate and revoked-access tests pass |
| M4 — first tool adapter | One selected repository/content/research/marketing adapter | Read and write permissions verified separately |
| M5 — shared knowledge | Project knowledge, source provenance, ACL-aware retrieval and selected live connector | No cross-project/source permission leakage |
| M6 — additional departments | Add more work types and AI managers based on actual demand | Each workflow has its own acceptance/evidence contract |
| M7 — bounded autonomy | Recurring monitoring and pre-authorized low-risk actions | Reliability and budget thresholds demonstrated; owner approves policy |

The first pilot must be selected before M2 implementation details are locked. Do not build all departments or integrations in parallel before proving one useful end-to-end loop.

## 8. Definition of done for the first vertical slice

The owner can:
- create/select at least two distinct projects without mixing their context;
- assign a task in a selected pilot workflow;
- inspect the manager's proposed plan and delegated responsibilities;
- approve or reject actions that cross configured authority limits;
- see specialist execution and its real outputs;
- inspect independent review and evidence;
- receive a completion report with blockers, cost/usage where measurable, limitations and next decisions;
- distinguish what was proposed, attempted, completed, verified and externally approved.

At least one pilot should be exercised with negative cases appropriate to its adapter: denied scope, revoked permission, duplicate event, interrupted execution, failed validation and uncertain external outcome.

## 9. Release gate

This is a proposed product cutline, not authorization to connect production accounts or perform external writes. Use synthetic data or a staging project first. The owner must explicitly approve the first pilot, required integrations, data access and write permissions before production credentials are connected.
