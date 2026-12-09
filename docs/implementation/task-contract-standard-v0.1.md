# Task contract standard v0.1

- Status: Implemented in the local founder workspace on `dev`
- Scope: founder-authored task contract fields and readiness visibility
- Runtime boundary: browser-local data only; no AI worker or execution enforcement

## Required task contract

Every task created or edited through the task form must define:

1. **Expected deliverable** — the concrete output the assignee is accountable for producing.
2. **Acceptance criteria** — at least one testable condition, with one criterion per line.
3. **Evidence required** — the artifact, link, test result, source or other proof a reviewer should inspect.

The task list marks a contract complete only when all three are present. Search includes deliverable and acceptance-criteria text. Existing tasks without these fields remain compatible and are marked **Contract needed** until edited.

## Important limits

- Evidence required is a specification of what should be supplied; it is not evidence that the work has been completed.
- The local workspace does not yet enforce evidence submission, independent review, approval permissions or completion gates.
- Tasks generated from previously approved planning briefs are preserved and marked incomplete rather than silently assigned invented criteria.
- The task-domain TypeScript aggregate in `src/domain/task.ts` is a separate backend prototype; this UI increment does not connect to or claim to persist through that aggregate.

## Next gate

Connect the task contract to a persisted task application service, then implement evidence references, independent review and permission-checked state transitions. Do not enable AI task execution before those controls are real and tested.
