# Project milestone and task dependency contract gap audit v0.1

- Date: 2026-12-04
- Branch: `dev`
- Status: Evidence-based contract gap audit; no new domain behavior approved or implemented
- Scope: Project milestones, typed task dependencies and local/backend contract alignment

## 1. Why this audit exists

The product's existing domain and MVP documents already require project milestones and task dependencies. The latest local project detail increment deliberately did not invent their fields or behavior. This audit reconciles those requirements with the executable code and identifies what must be decided before implementation.

## 2. Verified source-of-truth documents

- `docs/architecture/domain-model-v1.md` defines a Project as a bounded delivery scope with sponsor, owner, resource links, milestones and status. It defines a Milestone as a meaningful checkpoint within a project.
- The same domain model defines TaskDependency as a typed relationship such as `blocks`, `depends-on` or `related-to`.
- `docs/architecture/logical-entity-relationship-model-v1.md` includes a `task_dependencies` relation and requires no self-dependency and cycle prevention at the application/domain level.
- `docs/architecture/database-schema-blueprint-v0.1.md` includes `task_dependencies` in the logical work-management inventory, but not a `project_milestones` table.
- `docs/product/mvp-vertical-slice-v0.1.md` requires project purpose, outcomes, milestones, tasks, context and connected resources; it also requires task dependencies.
- `docs/product/ceo-workspace-ux-blueprint-v0.1.md` describes project summary, tasks and activity tabs, and dependency links only where supported by the domain/API.

These documents establish the capability direction. They do not fully specify the milestone or dependency contracts.

## 3. What is executable today

### Project

- `src/domain/project.ts` models project identity, organization, key, name, owner, creator, status, version and timestamps.
- Its current backend lifecycle status is only `active | archived`.
- Project application and PostgreSQL repository prototypes support create/read with tenant and membership checks.
- The local browser workspace stores additional UI fields and statuses, but does not call the project service or API.
- There is no executable milestone aggregate, milestone repository, milestone API, or milestone UI workflow.

### Task and dependency

- `src/domain/task.ts` models a task's project relationship, acceptance criteria, accountable owner, assignee, state, version, work cycle, execution reference, blockers, evidence and review data.
- Its `blockers` collection contains blocker IDs and reasons used by the task state transition function. It does not identify another task, encode a dependency type or persist a graph edge.
- `TaskService` and `PostgresTaskRepository` provide bounded create/read/transition prototypes; the authenticated HTTP API is not implemented.
- The disposable task/project SQL proof persists task and acceptance-criteria data, not a typed `task_dependencies` relation.
- There is no dependency repository, graph validation service, cycle-prevention implementation or dependency-aware project/task UI.

## 4. Cross-layer status mismatch

The local workspace and backend domains currently use different lifecycle vocabularies:

| Concept | Browser-local workspace | Backend domain |
|---|---|---|
| Project | `planning`, `active`, `paused`, `completed` (and legacy records may vary) | `active`, `archived` |
| Task | `todo`, `in_progress`, `review`, `done`, `blocked` | `draft`, `ready`, `assigned`, `in_progress`, `blocked`, `review`, `completed`, `failed`, `cancelled` |

No translation contract or API integration currently connects these values. A future API connection must not map them by guesswork. In particular, local `done` must not automatically be treated as backend `completed`, because backend completion is tied to evidence and independent review rules.

## 5. Decisions required before implementing milestones

The current documents do not settle the following:

1. **Milestone identity and fields:** which attributes are mandatory beyond belonging to a project and being a meaningful checkpoint?
2. **Task relationship:** can a task belong to one milestone, several milestones, or none? Is the relationship required?
3. **Lifecycle:** which milestone states exist, and which transitions are allowed?
4. **Completion rule:** is completion manually accepted by an authorized owner, derived from linked task completion, or a combination?
5. **Dates and ordering:** are target dates optional, and how is milestone ordering represented?
6. **Ownership:** does a milestone have a directly accountable principal, or inherit project accountability?
7. **Change history:** which milestone edits and completion decisions require durable history/audit?
8. **Deletion/archive:** can milestones be deleted after tasks or evidence reference them, or only archived?

No fields, status names or completion formula are selected by this audit.

## 6. Decisions required before implementing typed task dependencies

1. **Direction semantics:** define precisely what `blocks`, `depends-on` and `related-to` mean, including which task points to which.
2. **Project boundary:** may tasks in different projects depend on each other? If yes, what visibility and authorization rules apply?
3. **Cycle policy:** confirm whether all dependency types must be acyclic or only execution-blocking types.
4. **Completion behavior:** define whether a blocked task can be started, what happens when a dependency fails/cancels, and how a dependency is considered satisfied.
5. **Mutation policy:** define who can add/remove edges and what history must be retained.
6. **Runtime distinction:** keep durable task dependency edges separate from temporary/manual blocker reasons and execution-run state.

The logical ER model already requires no self-dependency and application/domain cycle prevention. The detailed rules above still need to be made explicit and tested.

## 7. Safe implementation sequence

1. Approve milestone and dependency semantics without changing existing task/project state machines.
2. Add typed domain contracts and pure validation tests, including invalid references, self-links and cycle cases.
3. Add tenant-safe schema/migrations and repository integration tests with concurrency and cross-project policy coverage.
4. Add application use cases with resource authorization and version checks.
5. Expose versioned API routes and stable error responses.
6. Add local workspace UI only after an explicit browser/API contract and state mapping are tested.
7. Add project/task read models for milestone progress and dependency blockers; never infer completion from a count alone.

## 8. Current implementation decision

**Do not implement milestone or dependency persistence yet.** The product direction is documented, but the necessary semantics are incomplete. The next safe engineering gate is to define the contract and reconcile local/backend state vocabularies before connecting the local workspace to the backend. This prevents a visually complete feature from encoding incorrect business rules.
