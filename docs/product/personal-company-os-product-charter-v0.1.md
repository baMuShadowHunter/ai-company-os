# Personal Company OS — product charter v0.1

- Date: 2026-12-04
- Status: Product direction clarified by the owner; detailed workflows and implementation choices remain to be validated
- Product: `ai-company-os`

## 1. Purpose

Build a personal AI-powered company operating system that lets its owner run a broad portfolio of products and projects with an AI workforce spanning executive, management and specialist responsibilities.

This is an owner-operated system for the founder's own work. It is not being defined as a commercial multi-tenant SaaS product by default.

The system should help the owner coordinate the whole company lifecycle: deciding what to build, researching markets and technologies, developing and maintaining products, producing marketing and content, editing media, managing operations and finances, and reviewing results.

## 2. Owner and control model

- The human owner is the final decision-maker and acts as CEO.
- AI executive roles may include CTO, CFO, COO, CMO and other responsibilities as the portfolio requires.
- Managers coordinate work within their responsibility areas.
- Specialist AI employees perform bounded tasks and return deliverables with evidence.
- Roles are configurable responsibilities, not hardcoded permissions.
- The owner retains control over consequential decisions, sensitive data access, external publication, spending thresholds and irreversible actions.
- The system must show what was proposed, what actually ran, what changed, what it cost, what evidence supports completion and what still needs approval.

The existence of a role in the org chart must never be represented as a working autonomous capability until its runtime, tools, policies and tests exist.

## 3. Portfolio and project coverage

The system must not assume that every project is a new software product or belongs to one organization/domain.

It should accommodate:

- Existing products: maintenance, bug fixes, feature development, support, analytics and growth.
- New products: idea validation, research, requirements, design, development, testing, launch and iteration.
- Internal projects: company systems, automation, infrastructure and process improvement.
- Marketing and growth work: positioning, research, campaigns, SEO, social content, lead generation and performance reporting.
- Content and media work: writing, design assets, video/audio editing, publishing preparation and asset management.
- Business operations: planning, documentation, vendor/tool evaluation, finance workflows and operational reporting.
- Other project types added later without redesigning the core portfolio model.

These are capability areas, not a requirement to build every department in the first release.

Each project should be able to carry its own context: purpose, status, owner, manager, collaborators, deliverables, milestones, tasks, budget, due dates, connected tools/repositories, source material, permissions and decision history. The exact project schema must be derived from validated use cases rather than copying this list blindly into database columns.

## 4. AI workforce model

Represent the workforce as a configurable hierarchy:

- Executive responsibility: company-level strategy, portfolio oversight, resource/budget proposals and cross-department coordination.
- Department/functional manager: converts goals into plans, delegates tasks, manages dependencies and reviews team output.
- Specialist employee: executes a specific task using approved tools and submits deliverables/evidence.
- Independent reviewer: checks work against acceptance criteria and reports pass/fail/changes requested.
- Runtime worker: temporary execution process with narrowly scoped access; it is not the durable AI employee identity.

A manager may coordinate other agents, but delegation depth, budget authority, model choice, tool access and approval rights must be policy-controlled. Do not assume that every role needs a separate model, separate agent process or separate paid API subscription.

## 5. Core operating loop

1. **Capture:** owner adds a goal, idea, request, issue or recurring responsibility.
2. **Understand:** the system gathers relevant project context and identifies missing information.
3. **Plan:** the responsible AI manager proposes outcomes, tasks, dependencies, estimates, risks and required approvals.
4. **Approve:** the owner reviews the plan or any action that crosses configured authority limits.
5. **Execute:** specialist employees work through isolated, permission-scoped tools and integrations.
6. **Verify:** tests, source checks, independent review and provider receipts validate outputs.
7. **Report:** the manager submits a concise report with deliverables, evidence, blockers, cost, risks and next decisions.
8. **Learn:** approved decisions and useful outcomes update shared company/project knowledge with provenance and access controls.

The loop must be resumable after failure. A model response is not proof of execution, and an agent's self-report is not proof of completion.

## 6. Core product capabilities

### Portfolio and project management
- Portfolio overview across all projects.
- Project-specific context, goals, milestones, tasks, owners and status.
- Support for both existing products and new-from-scratch products.
- Cross-project priorities, dependencies, capacity and risk visibility.

### AI workforce and orchestration
- Configurable executive, manager, specialist and reviewer roles.
- Task assignment, delegation, workflow orchestration and escalation.
- Agent profiles, skills, approved tools, model/provider policy and memory boundaries.
- Durable task/run/attempt history and recovery from interrupted work.

### Knowledge and memory
- Shared company knowledge plus project-scoped knowledge.
- Decisions, specifications, documents, conversations, code/repository context and approved work artifacts.
- Source provenance, versioning, access checks, freshness and deletion/revocation handling.
- Live reads from connected systems when current status must come from the source of truth.
- Separate private working context from durable shared knowledge.

### Tools and integrations
- Existing code repositories and development workflows.
- Research and web sources.
- Document, design, media and editing tools as supported integrations become available.
- Marketing, analytics, communication, finance and operations systems when explicitly connected and authorized.
- Every integration has explicit permissions, scopes, receipts and revocation behavior.

### Governance and reporting
- Owner approval inbox.
- Budgets and usage/cost reporting.
- Audit trail for decisions, tool calls and external effects.
- Evidence-backed task completion and project reports.
- Clear separation between planned, running, blocked, failed, verified and approved states.

## 7. Product experience

The primary interface is a practical owner/CEO workspace, not a decorative virtual office.

The owner should be able to:
- See the health of the entire portfolio and what needs attention.
- Open any project and understand its goal, current state, team, work and history.
- Assign work in natural language and see the responsible manager's plan.
- Inspect agent activity without reading every raw log.
- Review deliverables and evidence.
- Approve, reject or request changes to consequential actions.
- Understand budgets, risks, delays and cross-project conflicts.

An org chart, virtual office or visual employee workspace can be added when it improves navigation and supervision. It is not the core value by itself.

## 8. Initial deployment assumptions and non-goals

- Optimize the first usable deployment for one owner-controlled workspace.
- Preserve strong project/resource boundaries and least-privilege authorization.
- Do not build public signup, customer billing, tenant administration or SaaS packaging unless the owner later changes the product direction.
- Do not force all work into software-engineering tasks; content, marketing, research and operational deliverables need first-class workflows.
- Do not create dozens of AI roles before proving useful end-to-end workflows.
- Do not claim full autonomy. Start with supervised execution and expand authority only through measured evidence and explicit policy.
- Do not hardcode one existing product, one company, one department structure or one technology stack into the core.

## 9. Delivery sequence

The order below is a proposed implementation sequence, not a claim that these capabilities exist.

1. **Reliable owner workspace foundation:** owner identity, project portfolio, project context, tasks, approvals and audit history.
2. **First useful execution loop:** create a project/task, manager plan, specialist execution, evidence/review and owner report.
3. **Existing-product integration:** connect a selected repository/product with read access first, then narrowly scoped write actions after policy and approval gates.
4. **New-product workflow:** idea/research/specification/design/build/test/release as connected project stages.
5. **Knowledge Factory:** ingest approved documents and decisions; add source-aware retrieval and live connectors.
6. **Additional departments:** marketing/content/editing, finance, operations and other workflows based on actual use cases.
7. **Broader autonomy:** recurring work, proactive monitoring and bounded actions only after reliability, budgets, recovery and governance are demonstrated.

## 10. Acceptance criteria for the product direction

The system is moving in the right direction when:

1. One owner can manage multiple unrelated projects without creating separate OS instances.
2. An existing product and a new product can use the same core portfolio/work/task model while retaining distinct context.
3. A non-code deliverable (for example, a marketing plan or edited content package) can be assigned, produced, reviewed and evidenced.
4. AI roles can be configured without granting permissions merely from their titles.
5. Managers can delegate work while preserving traceability to the owner request and project goal.
6. The owner can distinguish proposal, execution, verified result and approved external action.
7. Project knowledge does not leak across projects or connected source permissions.
8. Interrupted tasks can be recovered without silently duplicating external actions.
9. Cost, tool usage, blockers and approval needs are visible to the owner.
10. The system never claims an integration or capability is working until it has been connected and verified.

## 11. Open questions to resolve through implementation evidence

- Which project should be the first end-to-end pilot: an existing product or a new-from-scratch product?
- Which first workflow gives the owner the most immediate value: software delivery, research, marketing/content or another recurring process?
- Which connected apps and repositories are actually needed for the first pilot?
- What initial budget limits and approval thresholds should apply to model usage and external actions?
- Which workflows require human-only review, and which can use independent AI review plus owner sampling?

Do not invent answers to these questions. Resolve them from the owner's explicit choices and observed workflow needs.

## 12. Relationship to existing architecture

This charter clarifies product intent; it does not approve every proposed architecture decision or invalidate existing technical proofs.

Keep useful foundations such as project/resource boundaries, durable tasks, execution attempts, identity separation, auditability and least privilege. Re-evaluate any architecture that exists solely to support a hypothetical hosted SaaS business if it adds cost or complexity without helping the owner's operating system.

Before changing the data model, authentication model or deployment topology, inspect the existing implementation and record the concrete impact. Keep all development on `dev`; do not modify `main` without explicit approval.
