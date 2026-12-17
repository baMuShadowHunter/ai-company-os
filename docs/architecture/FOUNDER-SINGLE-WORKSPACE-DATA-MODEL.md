# Founder single-workspace data model — design baseline

**Purpose:** define the canonical database boundary for one personal AI Company OS, shared by the Founder's laptop and phone.
**Status:** design baseline only; no production schema change is authorized by this document.

## 1. Non-negotiable scope

- One Founder, one workspace, one private application instance.
- No Company OS login, passwords or session cookies in the current phase.
- No customer/staff accounts, organization membership, invitation flow, tenant provisioning or enterprise RBAC.
- The server owns workspace and human actor context. The browser never chooses these identifiers.
- All durable records live in PostgreSQL. Browser storage is only temporary UI state or an explicit migration source.
- Private network access is the remote access boundary. No-login mode must never mean public unauthenticated access.

## 2. Persistence boundary

Use a single Founder workspace record with a database-enforced singleton constraint. Current records carry its workspace identifier for referential integrity and transaction-local database isolation. This is a single-workspace model, not a tenant or membership system.

Use a fixed server-derived Founder actor identity for human-created records. Store actor kind separately (founder, ai_employee, system) and use stable internal actor IDs for AI employees and system processes. Do not reference principal_memberships from current application records.

The restricted PostgreSQL runtime role is the only application database path. It receives only the privileges needed by the server repositories. The transaction helper sets the workspace context locally for the transaction; repositories use only the checked-out client. Database URLs and provider secrets remain on the server.

## 3. Canonical record groups

| Domain | Required records | Integrity requirements |
|---|---|---|
| Workspace | single workspace, settings, timezone | singleton constraint, version |
| Projects | projects, project status, links, metadata | stable ID, unique project key, timestamps, version |
| Product classification | Existing projects can have type=Product; the current UI does not define a separate ProductRecord | Preserve the existing project type; do not invent a separate products table until the Founder confirms a distinct product entity is needed |
| Plans | plans, milestones, reviews, proposed work | accountable manager/AI employee references, version |
| Tasks | tasks, acceptance criteria, blockers, assignments, evidence | project/plan references, lifecycle validation, optimistic version |
| Planner | events, reminders, notes, due dates, time ranges | date/time validation, stable IDs, version |
| Decisions | Founder decisions, outcomes, rationale | decision history, actor provenance |
| Approvals | approval request, immutable payload snapshot, events | no self-approval, immutable evidence, expiry and version checks |
| AI workforce | manager/specialist profiles, capabilities, reporting lines | stable IDs, no claim that a planned profile is an active agent |
| Execution | agent runs, attempts, tool/action calls, outputs | idempotency, bounded permissions, traceable task linkage |
| Knowledge | source registry, documents, conversations, extracted facts, chunks, provenance | source URI/hash, version, freshness, citations and deletion lineage |
| Activity | append-only workspace activity and audit events | actor, action, target, timestamp, immutable event history |

The table is a domain checklist, not a final physical schema. Exact columns must be mapped from existing domain types, APIs and actual Founder workflows before migrations are authored.


## 3A. Existing source record shapes verified in the current workspace UI

These are the fields currently authored by the Founder-facing forms. They are a source inventory, not a final SQL contract. Existing interfaces allow additional unknown properties, so migration must preserve unrecognized fields rather than silently discard them.

- **Project:** id, name, key, type, status, description, owner, managerProfileId, createdAt. The form currently offers Product, Client work, Internal, Research and Marketing as project types.
- **Task:** id, title, projectId, department, assignee, priority, dueDate, description, deliverable, acceptanceCriteria, evidenceRequired, status, executionReadiness, createdAt and accountableManagerProfileId.
- **AI workforce profile:** id, name, title, department, kind, responsibility, status, roleLevel, isManager, reportsTo, capabilities, mission, expertise, competencyLimits, deliverables, qualityStandards, decisionRights and successMeasures. The default workspace includes a Founder/CEO human profile and planned AI manager/specialist profiles; planned profiles are not evidence of active agents.
- **Decision:** id, title, context, recommendation, status, outcome, createdAt.
- **Plan:** id, title, instruction, objective, projectId, managerId, proposedTasks, evidence, constraints, risks, status, createdAt.
- **Personal Planner item:** id, title, kind, priority, date, startTime, endTime, details, status, createdAt, updatedAt.

The current browser workspace stores projects, tasks, people, decisions and plans as collections in one JSON document. The Planner uses a separate versioned document in its current cloud code. These are different source shapes and must be mapped deliberately. Do not treat the browser JSON document as the final relational schema.

The current UI uses project type=Product; it does not yet define a separate Product entity with its own fields or lifecycle. If the Founder expects products to have their own lifecycle, links, releases or versions, record that as a product-domain requirement before designing a Product table. Until then, preserve the existing type without assuming more.

## 4. Data and AI knowledge requirements

Knowledge records must distinguish:
- original source content and source metadata;
- extracted facts/summaries and their source spans;
- embeddings/index metadata (if/when vector retrieval is selected);
- generated conclusions from source facts;
- freshness and supersession status.

A generated answer must retain links to its supporting sources. Updating a document or conversation must not silently erase the history of earlier facts. The knowledge pipeline must support reprocessing and source deletion/retention rules.

## 5. Transaction and safety requirements

- Every write is validated by an application service before repository persistence.
- Use foreign keys for real domain relationships and unique constraints for stable identifiers.
- Use optimistic concurrency (version) for records edited from multiple devices.
- Multi-record changes are atomic in one database transaction.
- Approval payload snapshots and approval events are append-only.
- Approval records a decision; it does not itself execute an external action.
- External, destructive, financial or irreversible actions remain behind explicit Founder approval.
- Agent execution is isolated from database credentials and provider secrets.
- Database backup and restore must be proven before importing existing personal data.

## 6. Migration plan

1. Inventory current browser-local state, domain types, APIs, migrations and existing records.
2. Produce a field-by-field source-to-target mapping for projects, products, plans, tasks, people/AI roles, decisions and Planner items.
3. Identify and remove organization/membership/principal foreign-key dependencies from the new current-phase application schema. Do not drop legacy identity tables during this step.
4. Design the singleton workspace, actor provenance, record tables, constraints, indexes, transaction context and least-privilege grants.
5. Add isolated PostgreSQL migration, owner-boundary, concurrency, rollback and restore tests.
6. Run a backup/restore drill and produce a read-only local-data import preview.
7. Ask the Founder to approve the exact production migration and data import.
8. Verify create/read/update/delete and cross-device consistency through the private HTTPS gateway.

## 7. Current verified gap

The live Supabase project currently has eight applied migrations from the original identity/workforce/RBAC foundation. It contains one organization, one principal and one membership row. It has no live projects, tasks, personal_planner_documents, approval or import-ledger tables.

The repository's existing work-management, approval and import-ledger migrations depend on organization membership and tenant RLS. PR #25's Planner repository also uses organization and principal IDs. These are not yet aligned with this single-workspace design.

No live schema or data was changed while establishing this baseline.
