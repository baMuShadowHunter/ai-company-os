# MVP vertical slice v0.1 — scope and acceptance criteria

- Date: 2026-12-03
- Status: Proposed delivery baseline; CEO review required before production use
- Target: Prove one safe, evidence-backed task lifecycle against an existing GitHub repository
- Related: domain-model-v1.md, state-machines-v1.md, authorization-matrix-v1.md, control-plane-execution-api-contract-v1.md

## 1. Product hypothesis

The first useful AI Company OS is not a virtual office simulation. It is a CEO-controlled workspace that accepts a task, coordinates an AI manager and specialist, executes bounded work against an existing repository, verifies the result, and presents evidence for a human decision.

The first slice should prove the control plane and execution boundary before adding many agent roles, integrations, departments, memory features or visual office surfaces.

## 2. Primary user journey

1. CEO signs in and creates/selects a project.
2. CEO connects a GitHub App installation and grants one exact repository.
3. CEO creates a task with acceptance criteria and assigns an AI manager/agent.
4. System validates scope, policy, budget and repository grant.
5. Manager produces a plan and proposes specialist delegation.
6. CEO or authorized policy approves delegation where required.
7. Scheduler creates a durable execution attempt and immutable manifest.
8. Isolated worker checks out the permitted repository and target branch.
9. Agent investigates and implements within the manifest.
10. Worker reports progress and uploads patch/log/test evidence.
11. Independent QA/reviewer checks acceptance criteria and evidence.
12. System creates a draft pull request (or a patch artifact if PR creation is not yet enabled).
13. CEO reviews summary, diff, checks, risks and evidence.
14. Merge remains unavailable until explicit human approval and broker-side revalidation.

## 3. Must-have scope

### CEO workspace
- Authenticated human user and one organization.
- Project list/detail.
- Task create, edit, assign, cancel and status timeline.
- Acceptance criteria on tasks.
- Run/attempt history and visible progress.
- Review page with artifacts, checks, policy decisions and action receipts.
- Approval inbox for explicitly gated actions.
- Clear separation between agent claims and verified evidence.

### Organization and agent model
- One organization in initial deployment; organization_id present in the data model.
- Seeded roles: CEO, AI Manager, Specialist Agent, Independent Reviewer, Runtime Worker.
- Configurable agent profiles with model/provider, system policy, skills and allowed capabilities.
- Manager can propose delegation; it cannot grant authority.
- Specialist and reviewer are separate identities for independent review.

### GitHub integration
- GitHub App installation as the preferred credential model.
- Exact repository grant and minimum permission subset.
- Read-only repository inspection first.
- Branch/workspace isolation for implementation.
- Draft PR creation only after evidence and review.
- No merge, release, deploy or repository permission changes without CEO approval.
- Personal access token support is not a default permanent service credential.

### Execution
- Durable task, workflow, execution and attempt records.
- Attempt-scoped manifest and workspace.
- Worker identity distinct from agent identity.
- Lease, heartbeat, generation and stale-worker fencing.
- Tool broker re-checks generation, resource grant and approval before external side effects.
- Worker has no direct control-plane database or broad provider credentials.
- Cancellation is best effort; fencing is authoritative.

### Verification and evidence
- Acceptance criteria tracked individually.
- Test/check commands are allowlisted and captured.
- Exit status, logs, commit/base SHA, patch hash and runtime image recorded.
- Independent reviewer records pass/fail with reasons.
- Completion report links every required criterion to evidence.
- A model statement alone cannot satisfy a check.

### Knowledge
- Project/task context can be attached explicitly.
- Agent-private memory is separate from shared company knowledge.
- Initial source ingestion can be deferred until the execution slice is secure.
- No unrestricted organization-wide RAG in the first release.

## 4. Explicitly out of scope for v0.1

- Animated/3D virtual office and office avatars.
- Fully autonomous multi-department company operation.
- Autonomous merge, deploy, production configuration or financial actions.
- Multi-organization SaaS claims or self-service tenant provisioning.
- Broad connector catalog (Slack, Drive, Gmail, Linear, Notion, etc.).
- Full enterprise Knowledge Factory UI and automatic organization-wide ingestion.
- Automatic long-term memory extraction across all conversations.
- Agent marketplace, public templates and billing.
- Mobile-native application.
- Multiple production workflow engines.
- Unrestricted shell, arbitrary network egress or arbitrary tool execution.

These are not rejected product directions; they are intentionally deferred until the core trust and execution lifecycle is proven.

## 5. Non-functional acceptance criteria

### Security
- Least-privilege roles and scoped GitHub App tokens.
- No secrets in prompts, worker logs, artifacts or audit events.
- All external writes brokered and auditable.
- Cross-tenant isolation tests pass even though initial deployment is single-org.
- Human approval binds exact immutable action payload and target.
- Revoked grants and stale attempt generations are denied at action time.

### Reliability
- Duplicate events do not duplicate state transitions or external writes.
- Worker crash and retry preserve task identity and create a new attempt generation.
- Restarted control plane recovers queued/running workflow state.
- Uncertain GitHub outcomes are reconciled before retry.
- Every failed/partial task is visible and diagnosable.

### Usability
- CEO can understand what is planned, executing, blocked, awaiting approval and completed.
- Every important claim links to evidence.
- Risky action approval clearly states exact target and consequences.
- Agent progress never disguises an unverified result as success.

### Maintainability
- Modular control-plane boundaries.
- Runtime adapter interface independent from one coding agent.
- Versioned API and execution manifest.
- Automated unit, integration, security and recovery tests.
- ADR required for material framework, database or trust-boundary changes.

## 6. First implementation milestones

| Milestone | Deliverable | Exit gate |
|---|---|---|
| M0 — repo baseline | Stack proposal, repository conventions, CI and threat model review | CEO accepts implementation baseline |
| M1 — domain/API skeleton | Auth, organization, projects, tasks, audit and API contracts | Domain and policy tests pass |
| M2 — GitHub read-only | App installation, exact repo grant, read-only repository metadata/checkout | No broad token; revocation tested |
| M3 — durable scheduler | Task execution, attempt, lease, generation, outbox/inbox | Crash/duplicate/stale worker tests pass |
| M4 — isolated coding worker | One runtime adapter, immutable manifest, bounded workspace | Isolation test suite passes |
| M5 — evidence and QA | Artifact capture, checks, independent review and completion report | Every acceptance criterion traceable |
| M6 — draft PR | Brokered branch push and draft PR creation | Permission and reconciliation tests pass |
| M7 — CEO approval UI | Review evidence and approve/reject gated action | Approval payload binding tested |

Do not start M4 before the execution boundary and credential broker threat model are reviewed. Do not enable draft PR writes before M2 and M3 controls pass.

## 7. Definition of done for the vertical slice

A CEO can assign one repository task and receive a reviewed draft PR with:
- original task and acceptance criteria;
- manager plan and delegation history;
- manifest and granted resource scope;
- attempt timeline and worker/runtime identity;
- source branch/base commit and resulting diff;
- captured test/check receipts;
- independent review outcome;
- draft PR URL and provider receipt;
- outstanding risks and limitations;
- explicit statement that merge/deploy was not performed.

The demo must include negative cases: revoked repo grant, duplicate webhook/event, worker crash, stale generation, failed tests, changed PR head after approval, and broker denial.

## 8. Release gate

This document is a proposed product cutline, not authorization to deploy or connect a production repository. CEO approval is required before using real private repositories or production credentials. A staging repository with synthetic data should be used for the first end-to-end proof.
