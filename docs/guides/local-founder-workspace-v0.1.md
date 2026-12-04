# Local founder workspace v0.1

- Status: Implemented in `dev`; automated HTTP test added
- Runtime: Node.js 26.14.0
- Default URL: http://127.0.0.1:4317

## Start

```bash
git clone https://github.com/baMuShadowHunter/ai-company-os.git
cd ai-company-os
git switch dev
npm install
npm run start
```

Open `http://127.0.0.1:4317`. Keep the terminal open while using the workspace. Stop it with Ctrl+C.

## Available

- Founder overview with portfolio, open-task, review and workforce counts.
- A date-aware Today operating queue for overdue tasks, tasks due today, work awaiting review, blocked work and unscheduled tasks. Queue items can be opened or have their status updated.
- Responsive laptop and Android/mobile layout: horizontally scrollable navigation, touch-sized controls, readable form fields, safe-area spacing and bottom-sheet editing dialogs.
- Export a Markdown daily brief from the Today view. It reports the current local records and explicitly does not claim AI analysis or verified execution.
- Project creation and portfolio view for existing products, new products, internal initiatives, marketing/growth, content/editing, research, operations and other work.
- Task creation with project, department, assignee profile, priority, due date and description. New manually created or edited tasks require a concrete expected deliverable, at least one acceptance criterion (one per line) and a stated evidence requirement.
- Task list shows whether a task has a complete task contract and displays its expected deliverable. Search also covers deliverables and acceptance criteria.
- Tasks created earlier from approved planning briefs remain readable and are marked `Contract needed` until edited; this compatibility marker does not itself prevent status changes or prove review.
- Task editing, status updates, due-date visibility and filters.
- Project editing, including project status and ownership details.
- Initial role profiles for the owner/CEO, CTO, CFO, COO, CMO, product, engineering, design, content/editing and research responsibilities.
- Add custom workforce role profiles.
- Edit role profiles, define manager/executive versus specialist level, and assign an optional `reports to` relationship. Reporting-line changes are checked to prevent cycles.\n- Define an explicit executive, manager or specialist level and machine-readable capability IDs (one lowercase hyphenated ID per line). Existing legacy profiles retain a derived level until edited; capabilities are not inferred. Capability tags are routing metadata, not tool permissions. A role charter is complete only when its narrative fields and at least one capability are defined.
- Define a professional role charter with mission, expertise, competency limits, expected deliverables, quality standards, decision rights and success measures. The workspace marks a charter incomplete until these fields are populated.
- Open each workforce profile's role-charter details to inspect its professional scope.
- View department coverage derived from configured workforce profiles; departments are not yet independent records.
- Assign an accountable manager profile to a project.
- Export all workspace data as a JSON backup and restore it through Import backup.
- Export a daily Markdown brief containing project/task counts and the current attention queues.
- Create founder-authored planning briefs linked to a project and an accountable workforce role profile.
- Record the desired outcome, proposed tasks, evidence/context, constraints/assumptions and anticipated risks before review.
- Approve or reject a planning brief with a mandatory founder rationale. Approval creates the proposed tasks on the task board; rejection creates no tasks.
- Keep the source planning brief linked to each task created from an approved plan.

## Data and security boundary

- Project, task and workforce data is stored in browser local storage on the current browser profile and device.
- The server binds only to loopback by default and rejects non-loopback HOST values.
- No account login or server-side database persistence is wired to this UI.
- No AI provider, agent runtime, external connector or Knowledge Factory is connected.
- Role profiles are definitions only. Creating a profile does not create an executing agent or grant tools/permissions.
- Role charters are operating specifications only; they do not prove real-world qualifications, activate an AI agent or enforce runtime permissions. The professional operating standard is documented in `docs/product/professional-ai-employee-operating-standard-v1.md`.
- Do not enter passwords, API keys, private credentials or sensitive financial/identity data.
- Export a backup before clearing browser data or changing browser profiles.

## Known limitations

- Import replaces the current browser workspace data after explicit confirmation. Export a fresh backup first if the current data may be needed.
- No cross-device synchronization.
- No multi-user collaboration.
- No server-side audit history.
- No AI planning, model calls, agent delegation or automatic execution.
- Planning briefs are manually authored by the founder; selecting a manager profile does not cause an AI manager to generate, review or execute the plan.
- Role hierarchy and project manager assignments are organizational metadata only; they do not grant permissions or cause a profile to execute work.
- Approved plans create draft tasks only; they do not run work, grant tool access or perform external actions.
- No real budget ledger or external financial actions.
- No persistent Knowledge Factory or connector sync.

These limitations are deliberate for the first local usability slice. The next engineering increment should add import/restore and a validated server-side persistence model before connecting external accounts or enabling AI execution.


## Backup and restore safety

- Import validates the backup envelope, all required collections and essential identifiers/names before touching current workspace data.
- The restore confirmation displays record counts and warns that current browser data will be replaced.
- Before restore, the workspace downloads a timestamped pre-restore safety backup.
- If writing restored data to browser storage fails, the in-memory previous workspace is restored and an explicit error is shown.
- Normal saves now report browser storage failures rather than silently implying that changes were persisted.
- Backups remain device/browser-specific JSON files. This does not provide cloud sync, encryption, or automatic backup scheduling.


## Approved plans and task readiness

Approving a planning brief now creates **unassigned task drafts**, not falsely assigned work. Each draft records the selected manager as accountable and retains its source planning brief. Before a task can move into In progress, In review or Done, its deliverable, at least one acceptance criterion and evidence requirement must be defined. Completing the task editor establishes that contract. This is a client-side workflow guard; it is not a substitute for server-side authorization or lifecycle enforcement.


## Project work-health indicators

Project cards now calculate a transparent, local-data-only work-health summary. They show overdue open tasks, blocked tasks, open tasks missing a complete task contract and unassigned open tasks. The summary labels projects as **Needs attention**, **Setup incomplete**, **No flagged issues** or **No tracked work**. These are deterministic counts from this browser's saved records—not AI judgments, delivery forecasts or proof that work is progressing. A project with no flagged records is not guaranteed to be on schedule.


## Founder portfolio and decision snapshot

The Founder overview now includes a company-wide attention roll-up for overdue tasks, blocked work, items awaiting review, incomplete task contracts, unassigned open tasks and pending CEO decisions. It also lists active projects with one or more tracked health flags and the oldest pending decisions first. All values are calculated from the current browser-local records; the workspace does not infer project forecasts, create recommendations or claim that an unflagged project is on schedule.


## Project detail view

Open a project from the portfolio to see its saved project fields, linked task records, deterministic task-health counts and planning briefs associated through the existing `projectId`. The view does not create or infer milestones, budgets, timelines, dependencies or project goals that are not currently stored. Use the existing project editor to update the fields already supported, and create tasks from the detail view with the selected project prefilled.


## Navigation and interaction improvements — 2026-12-04

- Added a keyboard skip link and named primary navigation landmark.
- The selected workspace area now exposes `aria-current="page"`; the project detail view keeps Projects active.
- Added visible keyboard focus treatment and reduced-motion support.
- The task modal now has dialog semantics, focuses its first field, closes with Escape, traps Tab/Shift+Tab focus and returns focus to its opener.
- Added a persistent global Capture work action.
- These changes improve keyboard navigation in the existing local HTML workspace. They do not replace a full accessibility audit, screen-reader testing, or a future component-system implementation.


## Navigation and interaction improvements — 2026-12-04

- Added a keyboard skip link and named primary navigation landmark.
- The selected workspace area exposes `aria-current="page"`; the project detail view keeps Projects active.
- Added visible keyboard focus treatment and reduced-motion support.
- The task modal has dialog semantics, focuses its first field, closes with Escape, traps Tab/Shift+Tab focus and returns focus to its opener.
- Added a persistent global Capture work action.
- These changes improve keyboard navigation in the existing local HTML workspace. They do not replace a full accessibility audit, screen-reader testing, or a future component-system implementation.


## Actionable Founder overview — 2026-12-04

- Project portfolio rows now open the exact project record.
- Priority work rows open the exact task editor.
- Projects flagged by the local work-health calculation can be opened directly from the attention list.
- Pending CEO decision rows provide a direct route to the decision register.
- Actions use existing project/task/decision records and existing navigation handlers; no new domain fields or workflow states were introduced.
- These shortcuts operate on browser-local data and do not imply backend synchronization or AI-generated prioritization.


## Task status integrity boundary — 2026-12-04

- The local task status controls allow draft work to move through the available planning/working states, while retaining the existing task-contract requirement before `in_progress`.
- The controls do not allow a user to newly set `review` or `done`. A filled task contract is not evidence, and this local workspace does not yet provide evidence registration, verification or independent reviewer authorization.
- Existing imported or previously saved `review`/`done` records remain readable and filterable; this guard does not rewrite historical records or claim that they were independently verified.
- The status control is still browser-local workflow guidance, not server-side authorization or a substitute for the future authenticated task lifecycle API.
