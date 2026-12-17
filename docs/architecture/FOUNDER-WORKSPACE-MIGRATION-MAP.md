# Founder workspace source-to-target migration map

- Status: verified source inventory and logical mapping proposal; **not** a physical database schema or permission to import data.
- Inspected branch: `feat/founder-no-app-login`
- Inspected branch head: `e0a8856ec2d223dc7ca3f01e034a0d5e1a2cdbc0`
- Related: ADR 0023, `FOUNDER-SINGLE-WORKSPACE-DATA-MODEL.md`

## 1. Boundary

The current product target is one Founder workspace and one canonical database shared by the Founder's devices. Do not introduce customer accounts, staff accounts, organizations, membership workflows, multi-tenant isolation or enterprise RBAC as current-phase product features.

This document maps the data that exists today. It does not decide unconfirmed product semantics, invent missing values, or prescribe final SQL columns. Logical target groups are named only to make the migration obligations understandable.

## 2. Actual source containers

### Main Founder workspace

The React workspace reads the `company-os.local.v1` browser key into one JSON state object:

- `workspaceId`
- `projects[]`
- `tasks[]`
- `people[]`
- `decisions[]`
- `plans[]`

The backup envelope is `company-os-backup-v1` and contains `exportedAt` plus the complete `data` object. Projects, tasks and people allow unrecognized properties; decisions and plans are typed as generic records. Do not assume the documented fields are exhaustive.

The browser `workspaceId` is a local/source identity. It is not the future database singleton workspace ID and must not create another workspace during import. Preserve it as source provenance.

### Personal Planner

The React Planner calls `GET /api/v1/personal-planner` and writes through `PUT /api/v1/personal-planner` with an expected document version. It also supports inspecting a separate browser-local backup under `company-os.personal-planner.v1`, format `company-os-planner`, version 1. The import UI previews new IDs and preserves the original local copy.

Planner items have this actual shape:

- `id`, `title`, `kind` (`task | event | reminder | note`), `priority` (`urgent | high | medium | low`)
- `date`, `startTime`, `endTime`, `details`, `status` (`open | done`)
- optional `createdAt` and `updatedAt`

The older standalone Planner script also uses browser storage. It is a separate source from the React Planner's cloud API; do not conflate its local copy with the canonical cloud document.

## 3. Field-by-field logical mapping

### Projects

| Current source field | Logical target | Migration rule |
|---|---|---|
| `id` | Project stable ID | Preserve exactly; reject duplicate IDs within the source set. |
| `name`, `key` | Project name and key | Preserve. Enforce target uniqueness only after checking existing values and defining conflict handling. |
| `type` | Project classification | Preserve verbatim, including `Product`, `Client work`, `Internal`, `Research` and `Marketing` when present. This is not proof of a separate Product entity. |
| `status` | Project lifecycle source value | Preserve raw value. Define an explicit mapping to the target lifecycle; do not silently convert unknown values. |
| `description` | Project description | Preserve, including empty/absent distinction where meaningful. |
| `owner` | Owner display/source value | Preserve as supplied. It is free text in the UI; do not convert it to a principal/actor ID. |
| `managerProfileId` | Manager profile reference | Preserve and validate against imported profile IDs. Keep unresolved references in the preview; do not discard them. |
| `createdAt` | Source creation time | Preserve only when supplied and valid. Do not fabricate a historical creation time. |
| Unknown properties | Legacy extension/provenance | Retain losslessly in the migration payload until each field receives an explicit disposition. |

The current backend Project aggregate is not a direct drop-in target: it requires organization/principal fields and has a narrower field set than the UI record. Reuse of that old schema would either preserve the wrong identity model or lose Founder-facing fields.

### Tasks

| Current source field | Logical target | Migration rule |
|---|---|---|
| `id` | Task stable ID | Preserve exactly; reject duplicate IDs. |
| `title`, `description` | Task content | Preserve. |
| `projectId` | Project relationship | Validate against imported or already persisted project IDs. Never silently attach to a different project. |
| `department` | Department/source label | Preserve as a label until a canonical department entity is explicitly defined. |
| `assignee` | Assignee/source value | Preserve verbatim. It is not proven to be a stable actor or profile ID. |
| `accountableManagerProfileId` | Accountable manager profile reference | Preserve and validate against profile IDs; unresolved references must be visible in the preview. |
| `priority`, `dueDate` | Priority and due-date values | Preserve source values; validate date semantics before writing. |
| `status` | Task lifecycle source value | Preserve raw value. The UI uses values such as `todo`, `in_progress`, `blocked`; the backend Task aggregate has a different lifecycle. Create and test an explicit mapping before import. |
| `executionReadiness` | Readiness metadata | Preserve. Do not imply a task is ready or approved because a string is present. |
| `deliverable`, `acceptanceCriteria`, `evidenceRequired` | Task contract | Preserve each field. The UI's acceptance criteria are strings; the backend uses structured criterion IDs/descriptions. Conversion requires a deterministic, lossless rule. |
| `createdAt` | Source creation time | Preserve only when supplied and valid. Do not invent a timestamp. |
| Unknown properties | Legacy extension/provenance | Retain losslessly until explicitly mapped or rejected with a visible reason. |

The local task `assignee` and manager-profile fields must not be mapped to backend `assigneePrincipalId` or `accountableOwnerPrincipalId` without evidence that the source value is a stable ID of the intended type.

### AI workforce profiles

Source collection: `people[]`, type `PersonRecord`.

Current fields include `id`, `name`, `title`, `department`, `kind`, `responsibility`, `status`, `roleLevel`, `capabilities`, `mission`, `expertise`, `competencyLimits`, `deliverables`, `qualityStandards`, `decisionRights`, `successMeasures` and `reportsTo`, plus possible unknown fields.

- Map these records to workforce/profile definitions, preserving IDs and all supplied fields.
- Validate `reportsTo` as a profile-to-profile relationship. Keep unresolved/cyclic relationships visible for review; do not silently re-parent.
- The default set includes a Founder/CEO human profile and AI-role profiles whose status is `Planned`. A planned profile is a design record, not evidence of a deployed or running AI employee.
- Do not turn every profile into an execution actor or agent instance during import. Runtime actor identity, provisioning and execution history are separate lifecycle decisions.
- No staff account, login, organization membership or configurable RBAC is implied by this collection.

### CEO decisions

The UI form's baseline fields are `id`, `title`, `context`, `recommendation`, `status`, `outcome` and `createdAt`. The workspace stores decisions as generic records, so unknown properties may exist.

Map to Founder decision records and preserve the complete source payload. A current decision snapshot and its later decision events/history are distinct concepts; do not manufacture historical events from the current snapshot.

### Plans and reviews

The UI form's baseline fields are `id`, `title`, `instruction`, `objective`, `projectId`, `managerId`, `proposedTasks[]`, `evidence`, `constraints`, `risks`, `status` and `createdAt`. The workspace stores plans as generic records, so unknown properties may exist.

- Map to plan/review records and preserve the full source payload.
- Validate `projectId` and `managerId` only against the corresponding known source records.
- `proposedTasks[]` contains text titles. It is not proof that Task records already exist. Do not create duplicate tasks from it during import.
- Do not infer that a plan with an approval-like status has a valid immutable approval snapshot or an executed outcome.

### Personal Planner

Map the Planner document and its entries as their own versioned record group. Preserve IDs, item kind, priority, date/time strings, details, status and optional timestamps. Preserve the source document version and update time as import metadata, not as a substitute for individual item timestamps.

The current Planner cloud repository is keyed by `organizationId + principalId`; that is legacy implementation, not the accepted target key. The new repository must use the single Founder workspace context and must not depend on memberships or a second tenant identity.

### Approvals, execution, activity and knowledge

These are not collections in the current `WorkspaceState` JSON document. Existing server-side code/migrations contain partial approval, task lifecycle and import-ledger concepts, but those schemas must be mapped independently before migration.

Knowledge sources, documents, conversation extracts, provenance and freshness are required future product domains, but this browser workspace contains no current Knowledge Factory collection to import. Do not create placeholder knowledge records or claim that the Knowledge Factory is already running.

## 4. Known semantic mismatches requiring explicit decisions

1. **Workspace identity:** browser `workspaceId` is source provenance, not the database singleton ID.
2. **Human/AI identity:** local display names and profile IDs are not login accounts, principals, or necessarily execution actor IDs.
3. **Project ownership:** UI `owner` is free text; old server `ownerPrincipalId` is an identity reference.
4. **Task assignment:** UI `assignee` is a string; old server assignment expects a principal ID.
5. **Task status:** local and backend status vocabularies differ. No mapping may be assumed.
6. **Acceptance criteria:** local strings versus backend structured criteria require a reversible conversion rule.
7. **Dates and time zones:** Planner stores date and time strings separately. The source does not prove a timezone or UTC interpretation; do not convert wall-clock values without a confirmed workspace-timezone rule.
8. **Optional timestamps:** absent historical timestamps must remain absent in source provenance. A separate `importedAt` timestamp may be recorded, but it must not be substituted for `createdAt`.
9. **Unknown properties:** the source types deliberately allow unknown fields. A migration that drops them is not lossless.
10. **Product entity:** a Project with `type=Product` is the current evidence. Separate product lifecycle/schema remains unconfirmed.

## 5. Safe import protocol

1. Export each source in its native format and retain an untouched copy. Record source format/version, browser/source key, export time and a cryptographic digest.
2. Parse and validate without writing to the database. Report counts, duplicate IDs, invalid records, unresolved references, unknown fields, lifecycle values and timestamp issues.
3. Generate a preview that shows exact create/update/skip/conflict outcomes. Do not let AI silently repair IDs, relationships, dates or statuses.
4. Require explicit Founder approval for the exact preview and source digest.
5. Import atomically and idempotently with stable source-ID mapping and an audit/import record. A retry must not duplicate records.
6. Verify record counts, IDs, relationships and representative full-payload round trips. Preserve the original browser copy.
7. Prove backup restore and cross-device version-conflict behavior before declaring the data cloud-backed.

No import, production schema change or live database write is authorized by this mapping.

## 6. Acceptance tests required before import

- Round-trip every known and unknown source property without silent loss.
- Preserve all stable IDs and valid relationships; report unresolved relationships rather than inventing links.
- Demonstrate duplicate-ID, invalid-date, unknown-status and malformed-backup failure behavior without overwriting source data.
- Demonstrate idempotent retry and atomic rollback.
- Demonstrate stale concurrent device writes cannot overwrite a newer version.
- Demonstrate restored backup data matches the pre-import source.
- Demonstrate the Founder actor and any AI/system actors are assigned by the server, never by imported free-text fields or browser-supplied IDs.
