# External product, open-source and UX audit — AI Company OS

- Date: 2026-12-04
- Repository: `baMuShadowHunter/ai-company-os`
- Branch reviewed: `dev`
- Purpose: identify reusable product patterns and permissively licensed building blocks for our owner-operated Company OS.
- Research method: current repository inspection, official GitHub repository metadata/README and selected source/documentation review, official product documentation and architecture pages.
- Limits: this is not a complete clone/build, penetration test, transitive dependency audit, legal opinion or proof that every upstream feature works.

## 1. Executive findings

1. **Do not fork a full Company OS.** Our own domain, authorization, work lifecycle, knowledge provenance and CEO operating experience are differentiators. Full-product forks import assumptions, release coupling and unnecessary complexity.
2. **Paperclip is the strongest direct control-plane reference.** Its Node/React implementation documents org charts, goals, tasks, agent adapters, budgets, approvals, task threads, activity and recovery. Its MIT license is a permissive starting point; selected source patterns still need review before any copying.
3. **Agent Swarm, Trinity and OpenBases provide newer operating-model ideas.** Agent Swarm emphasizes lead-agent delegation, isolated containers, shared memory and deferred task wakeups (MIT). Trinity emphasizes persistent agents, department/role manifests, approval inbox, schedules, loop budgets and audit receipts (Apache-2.0). OpenBases separates Work, Knowledge, Attention, Execution and Improvement, but its README calls the product alpha/staging and explicitly identifies unfinished parts (Apache-2.0 metadata).
4. **Use an explicit durable workflow boundary.** LangGraph.js offers graph state, checkpoints and human interrupts; Temporal is a general durable-execution service; Trigger.dev is a TypeScript workflow platform with retries, queues, long-running tasks and human pause. These are not interchangeable, and none replaces our task/approval/authorization database.
5. **Use Plane as a UX/product reference, not a code dependency by default.** It demonstrates work items, cycles, modules, saved views, pages and analytics, but repository metadata identifies AGPL-3.0. Review licensing before any code reuse or embedding.
6. **Use accessible primitives and an owned design system.** shadcn/ui describes composable accessible components and is MIT-licensed. It is a useful future React component source/reference; it is not a reason to introduce React or a component dependency before the frontend stack and API are ready.
7. **Do not add a large stack now.** The current app is one local HTML workspace plus a Fastify/PostgreSQL prototype. First improve its interaction quality, then migrate to the researched React application boundary when the API/auth decisions and a real browser vertical slice are ready.

## 2. Repository and product audit

### 2.1 Current repository findings

Inspected current `dev` branch files:

- `README.md`, `package.json`, `public/index.html`
- `test/workspace-script.test.mjs`
- `docs/product/ceo-workspace-ux-blueprint-v0.1.md`
- `docs/product/ceo-workspace-wireframes-v0.1.md`
- `docs/research/github-project-landscape-2026-12-03.md`
- `docs/research/source-code-architecture-audit-2026-12-03.md`
- `docs/research/platform-stack-evaluation-v0.1.md`
- `docs/product/implementation-progress-and-delivery-roadmap-v1.md`

Current implementation evidence:
- UI: a single `public/index.html` file with inline CSS and JavaScript; browser localStorage is the canonical store for the current prototype.
- Runtime: Node.js 26 range, TypeScript 5.9.3, Fastify 5.12.8 and node-postgres 8.23.1.
- The UI has overview, Today, projects, project detail, tasks, workforce, CEO decisions and planning views.
- UI state is not connected to the backend task/project services or authenticated APIs.
- Automated UI coverage statically parses the inline script and asserts expected markup/logic. It is not browser automation, visual regression or screen-reader testing.
- No React, frontend build system, router or component library is installed in the current package.

### 2.2 Specific UI/UX gaps found

The existing prototype already has useful portfolio, daily queue, task contracts, workforce role charters and project detail. The audit found interaction gaps rather than a need to redesign every screen:

| Finding | Why it matters | Increment applied in this batch |
|---|---|---|
| No skip-to-content link or named primary navigation landmark | Keyboard and assistive-technology users need clear landmarks | Added skip link and nav label |
| Active navigation was a CSS class only | Screen readers lacked current-page state; project detail lost Projects context | Added `aria-current` and kept Projects active on project detail |
| No explicit visible focus treatment or reduced-motion preference | Keyboard focus could be hard to locate; motion preference was not respected | Added focus-visible and reduced-motion CSS |
| Modal had no dialog semantics or keyboard focus return | Keyboard users could lose context after editing | Added dialog semantics, initial focus, Escape close and focus return |
| No focus containment in the modal | Keyboard focus could escape a modal marked modal | Added Tab/Shift+Tab focus containment |
| No persistent quick task capture from every view | Capture required navigating back to Tasks or using a view-specific action | Added global Capture work action |

Not addressed by this increment:
- Screen-reader announcements for save/import/restore outcomes.
- Full WCAG 2.2 AA audit and real assistive-technology testing.
- Responsive visual QA on actual laptop/Android devices.
- Component extraction, route-based navigation and URL state.
- API-backed loading/error/forbidden/conflict states.

## 3. External repository audit and reuse decisions

Repository metadata was checked through GitHub API on 2026-12-04. Star counts and push timestamps are snapshots only and are not quality scores.

| Project | Verified license metadata | Relevant product/technical patterns | Decision for our product |
|---|---|---|---|
| [Paperclip](https://github.com/paperclipai/paperclip) | MIT | Node + React control plane; org chart, task threads, run/agent state, budgets, approvals, activity, recovery | **Deep reference.** Reuse selected concepts; inspect exact commit/file and dependencies before copying code |
| [Agent Swarm](https://github.com/desplega-ai/agent-swarm) | MIT | Lead agent, delegated workers, isolated containers, deferred tasks, persistent memory, schedules, multi-harness | **Reference and candidate adapter patterns.** Inspect execution security and runtime before adopting |
| [Trinity](https://github.com/Abilityai/trinity) | Apache-2.0 | Persistent agent identities, department manifests, approval inbox, loops/schedules, budgets, audit receipts, separate agent containers | **Reference.** Particularly useful for company-as-code and approval wake-up flows; verify open-core boundaries |
| [OpenBases](https://github.com/datopian/openbases) | Apache-2.0 | Five-base split: Work, Knowledge, Attention, Execution, Improvement; shared identity and permissions; evidence-backed knowledge publishing | **Strong architecture reference.** Alpha/staging maturity means do not treat it as proven production infrastructure |
| [Plane](https://github.com/makeplane/plane) | AGPL-3.0 | Work items, cycles, modules, saved views, docs/pages and analytics | **UX reference only for now.** Do not copy/embed code without explicit license review |
| [LangGraph.js](https://github.com/langchain-ai/langgraphjs) | MIT | Stateful graphs, durable checkpoints, human interrupts and resumable workflows | **Orchestration candidate.** Business task state, authorization and approvals remain ours |
| [Temporal](https://github.com/temporalio/temporal) | MIT | Durable workflow execution, retries and crash recovery | **Runtime candidate.** More infrastructure/operational surface than the first vertical slice may need |
| [Trigger.dev](https://github.com/triggerdotdev/trigger.dev) | Apache-2.0 | TypeScript tasks, queues, retries, long-running AI workflows, human pause and traces | **TypeScript runtime candidate.** Compare self-hosting, workflow durability and operational cost before selection |
| [Activepieces](https://github.com/activepieces/activepieces) | MIT community edition; enterprise features commercial | TypeScript integration pieces, workflow builder, MCP exposure | **Optional connector/automation reference.** Keep automation behind our permission and audit boundary |
| [Novu](https://github.com/novuhq/novu) | MIT | Unified notifications and embedded inbox across app and agent channels | **Future notification adapter.** Do not introduce until there are real actionable events |
| [Outline](https://github.com/outline/outline) | BSL-1.1 metadata/source terms | Collaborative knowledge base and document UX | **Study UX only.** Not a permissive core dependency; Knowledge Factory requires stricter provenance/ACL semantics |
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | Composable accessible UI components, owned source customization | **Future UI primitive source.** Evaluate alongside Radix/React Aria and our chosen React stack; no install in this increment |

### 3.1 Strongest lessons to adopt

**From Paperclip**
- Keep company goals, role hierarchy, task, run, approval, budget and activity as distinct records.
- Show task threads and work artifacts in context.
- Make task claims/leases and run recovery explicit.
- Record approvals as durable business decisions with actor, action scope, payload snapshot and timestamp.

**From Agent Swarm and Trinity**
- A lead/manager should be able to delegate to workers with a durable result contract.
- Deferred tasks should wake from a real event/dependency outcome, not polling chat history.
- Agent identity, role manifest, runtime session and execution container are separate concepts.
- Agent-reported activity must be distinguishable from control-plane receipts.
- Loop budgets, network restrictions and approval gates are runtime-enforced controls.

**From OpenBases**
- Separate Work, Knowledge, Attention, Execution and Improvement as bounded capabilities sharing identity and permissions.
- Knowledge records should begin as sourced candidates; publication/acceptance should be an explicit human-governed operation.
- A ranked attention inbox should surface actionable decisions, stalls and risks for the specific owner.
- Improvements to prompts/policies/processes should require evidence and a test, not self-asserted learning.

**From Plane**
- Saved views and reusable filters are more useful than forcing everyone into one fixed board.
- Group work by meaningful delivery modules/cycles only when the product semantics are defined.
- Keep docs and tasks linked, but do not turn the project page into a crowded metrics dashboard.

**From LangGraph/Temporal/Trigger.dev**
- Long-running work needs checkpoints, explicit pause/resume, idempotency, retries and traceability.
- Human approval should suspend/resume a durable workflow, while the approval record itself remains in our domain database.
- A graph checkpoint or job-run record is not a substitute for business task state.

## 4. UX direction for our product

### 4.1 Design intent

The product should feel like a calm, high-trust founder workspace: fast to scan, easy to act on, clear about uncertainty and never pretending that a configured role is an active employee.

Primary visual hierarchy:
1. **Attention:** what is overdue, blocked, waiting for review or needs a CEO decision.
2. **Portfolio:** what projects exist and what their work health says.
3. **Work:** tasks, deliverables, owners, due dates and evidence.
4. **People:** accountable managers, specialists and reviewers.
5. **Governance:** approvals, decisions, budgets and audit.
6. **Knowledge:** sourced company knowledge with freshness and access provenance.

### 4.2 Navigation and page patterns

- Keep primary navigation short and stable: Overview, Today, Projects, Tasks, Workforce, Approvals/Decisions, Knowledge, Activity, Settings as each capability becomes real.
- Do not show a clickable-looking future feature. A disabled "Later" destination may remain only if its future state is clearly explained and does not crowd the main workflow.
- Keep a global Capture work action available on every screen.
- Use a clear page title, one primary action, optional secondary actions and contextual breadcrumbs.
- Overview lists must open the underlying project/task/decision directly; summary widgets should never be dead ends.
- Project detail should progressively disclose Summary, Tasks, Activity, Resources and later Milestones when their domain/API contracts exist.
- Task detail should distinguish Brief, Plan, Execution, Evidence and History. Do not collapse task/run/attempt states into one badge.
- Workforce profile must clearly distinguish configured role charter from activated runtime identity and current worker session.
- CEO approval detail should show exact action, target, scope, budget, evidence, risk and immutable payload before approve/reject.

### 4.3 Interaction and accessibility rules

- Every action must have a visible keyboard focus state and a semantic name.
- Use skip navigation, landmarks, correct heading hierarchy, accessible labels and `aria-current` for selected navigation.
- Dialogs must have dialog semantics, initial focus, Escape behavior, focus containment and focus return. The current prototype implements these keyboard behaviors but still needs assistive-technology testing.
- Respect `prefers-reduced-motion`; do not rely on color alone for status.
- Use at least 44px touch targets for core mobile actions; test actual devices.
- Provide loading, empty, error, forbidden, stale and conflict states once API data is introduced. A failed request must never look like an empty queue.
- Keep complex role/task forms progressive: essentials first, advanced scope and governance in detail views.
- Avoid excessive charts, decorative gradients, animated avatars or vanity scores without reliable metrics.
- Make all critical actions keyboard reachable; verify contrast and screen-reader behavior before declaring accessibility complete.

### 4.4 Visual system direction

Keep an owned design system, not copied brand styling:
- Neutral surfaces and restrained accent color.
- Consistent spacing scale, typography scale, radius, borders and elevation tokens.
- Status color paired with explicit text/icon; red/amber/green never the only signal.
- Consistent page header, section header, list row, table, card, form field, dialog and empty state.
- Prefer semantic icons from an accessible icon set rather than arbitrary Unicode glyphs when the React UI is introduced.
- Use responsive layout with a persistent desktop sidebar and a compact mobile navigation; preserve content hierarchy on narrow screens.

## 5. Reuse and licensing policy

- Prefer MIT or Apache-2.0 components for code reuse, but still review exact commit, dependencies, notices, security advisories and whether optional enterprise modules have different terms.
- Plane's AGPL-3.0 and Outline's BSL-1.1 require a separate legal review before code embedding or distribution.
- Treat repository README claims as maintainer descriptions. Verify behavior against source, tests and a local proof before adoption.
- Do not copy large application modules. Prefer small, isolated components with a clear replacement boundary.
- Keep external systems as adapters; our domain model and authorization remain canonical.
- Do not add a dependency solely because a reference project uses it.

## 6. Recommended implementation sequence

1. Improve the existing local workspace's navigation, accessibility and direct-action paths without changing persistence or domain semantics.
2. Define the owned UI token/component conventions and page interaction contracts.
3. Complete authenticated API and project/task status mapping before the UI becomes API-backed.
4. Prove the first React route/shell with accessible controls and mocked API states; then decide component primitives.
5. Migrate the current prototype incrementally; preserve JSON backup compatibility and do not rewrite the entire UI in one commit.
6. Add task/project detail tabs only when their data contracts exist.
7. Add notification inbox only when actionable server events exist.
8. Add knowledge UI only after ACL-aware source ingestion and provenance are implemented.

## 7. Explicit non-decisions

This research does not approve:
- Paperclip, Agent Swarm, Trinity, OpenBases or Plane as a codebase to fork.
- LangGraph.js, Temporal or Trigger.dev as the production workflow engine.
- React Router, Next.js, Vite or any UI component library.
- Better Auth, OIDC provider, deployment host, artifact store or notification provider.
- New milestone, dependency or status semantics.

These require separate proof/ADR and owner approval where they materially change the architecture.

## 8. Sources and evidence

### Repository metadata and README/source references checked on 2026-12-04
- [Paperclip](https://github.com/paperclipai/paperclip)
- [Agent Swarm](https://github.com/desplega-ai/agent-swarm)
- [Trinity](https://github.com/Abilityai/trinity)
- [OpenBases](https://github.com/datopian/openbases)
- [Plane](https://github.com/makeplane/plane)
- [LangGraph](https://github.com/langchain-ai/langgraph)
- [Temporal](https://github.com/temporalio/temporal)
- [Trigger.dev](https://github.com/triggerdotdev/trigger.dev)
- [Activepieces](https://github.com/activepieces/activepieces)
- [Novu](https://github.com/novuhq/novu)
- [Outline](https://github.com/outline/outline)
- [shadcn/ui](https://github.com/shadcn-ui/ui)

### Product/documentation references
- [Plane product documentation](https://docs.plane.so/)
- [LangGraph documentation](https://docs.langchain.com/oss/javascript/langgraph/overview)
- [Temporal documentation](https://docs.temporal.io/)
- [Trigger.dev documentation](https://trigger.dev/docs)
- [shadcn/ui documentation](https://ui.shadcn.com/docs)
- [Activepieces documentation](https://www.activepieces.com/docs)
- [Novu documentation](https://docs.novu.co/)
- [Outline documentation](https://docs.getoutline.com/)

### Internal research already maintained
- `docs/research/github-project-landscape-2026-12-03.md`
- `docs/research/source-code-architecture-audit-2026-12-03.md`
- `docs/research/platform-stack-evaluation-v0.1.md`
- `docs/product/ceo-workspace-ux-blueprint-v0.1.md`

## 9. Audit confidence and limitations

- GitHub repository metadata/license fields were read directly from GitHub API on 2026-12-04.
- README and product pages describe project capabilities but are not independent production verification.
- Existing Paperclip/LangGraph.js/Letta/OpenHands source inspection is documented in the earlier source-code audit. Newer Agent Swarm, Trinity, OpenBases, Plane, Activepieces, Novu, Outline and shadcn/ui were reviewed at repository metadata/README/product-documentation level in this increment, not cloned and executed.
- No code was copied from these projects in this batch.
- No dependency was installed or new runtime selected.
