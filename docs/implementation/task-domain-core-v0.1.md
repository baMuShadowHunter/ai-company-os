# Task domain core v0.1 — implementation record

- Date: 2026-12-03
- Status: Source and test suite committed; CI verified successfully for the exact implementation commit recorded below
- Branch: `dev`
- Scope: pure task lifecycle transition module only
- Source: `src/domain/task.ts`
- Tests: `test/task.test.mjs`
- CI: `.github/workflows/domain-core.yml`

## 1. What exists

The first executable increment introduces a framework-independent TypeScript task aggregate and deterministic transition function.

Implemented task states:
- draft
- ready
- assigned
- in_progress
- blocked
- review
- completed
- failed
- cancelled

Implemented commands:
- revise_draft
- mark_ready
- assign
- start
- block
- resume
- submit_for_review
- review
- fail
- reopen
- cancel

Implemented invariants:
- Task ID, organization, owning project and creator are required at draft creation. The project is an explicit aggregate relationship; resource scope remains a separate execution/resource boundary.
- Draft scheduling requires title, description, accountable owner, concrete resource scope and uniquely identified acceptance criteria.
- State transitions require an expected aggregate version; stale versions are rejected.
- Each accepted transition increments the version once and emits an attributable domain-event value.
- Assignment and execution admission require non-empty server-issued identifiers.
- Blocking requires a reason and unique blocker IDs; resumption requires every current blocker ID to be accounted for as resolved.
- Review submission requires evidence references covering every acceptance criterion.
- Evidence references cannot be duplicated or point to unknown criteria.
- Reviewer identity is derived from the trusted transition context, not supplied separately in the command.
- The submitter cannot independently review their own submission.
- Changes requested returns the task to In Progress with findings.
- Only an independent passing review can move this implementation's task state to Completed.
- Failed tasks require an explicit reopen command; reopening increments the work cycle and clears current execution assignment/evidence pointers.
- Completed and cancelled tasks cannot be transitioned again.
- Cancellation from Failed is explicitly rejected pending lifecycle semantics clarification.
- Unknown command types, malformed context and malformed command payloads are rejected rather than silently advancing the version.
- Source task objects are not mutated by the pure transition function.

## 2. Project relationship alignment

The task aggregate now carries a required `projectId`, matching the product's project-to-task ownership model and the logical database blueprint. `scope` remains distinct: it describes the concrete resource boundary for execution/authorization and must not be overloaded as the parent-project foreign key. Project existence and same-organization ownership still require application/repository enforcement.

## 3. What this code deliberately does not do

This is a domain function, not a complete application or security boundary.

It does not:
- authenticate the actor or prove that a principal ID is genuine;
- authorize any command or verify organization membership, role, resource grant or delegation;
- verify that an execution run was actually admitted;
- verify that blocker records correspond to resolved dependencies;
- inspect evidence artifacts, hashes, test receipts or storage provenance;
- prove the reviewer is an eligible human or has the required independent-review permission;
- persist task state, serialize concurrent requests or guarantee aggregate version checks against a database;
- persist audit events or write an outbox transactionally;
- fence workers, acquire leases or mediate external actions;
- publish events;
- expose an HTTP API, UI or agent adapter.

The application layer must authenticate and authorize before invoking the domain function. Database persistence must later perform the version comparison and state write atomically. A caller must never be able to invoke this function directly with fabricated policy facts and thereby bypass authorization.

## 4. Test coverage authored

The test file covers draft validation and revision, accountable owner, valid and invalid transitions, optimistic-version conflict behavior at the pure-function boundary, assignment, execution admission, blocking/resume, evidence mapping, duplicate evidence, reviewer independence, changes requested, successful review, failed-task reopen, cancellation and non-mutation.

GitHub Actions run #15 completed successfully for source/test commit `8a91ef1e36450943e8f8cc571a4d33ed63c8966e`: Node.js 26.14.0 setup passed, TypeScript 7.0.2 strict type-check passed, and all 27 Node test cases passed. The suite includes runtime malformed-command and unknown-review-outcome rejection. Later documentation-only commits do not change the source, tests, package scripts, TypeScript configuration or workflow.

## 5. Runtime/test setup

- `.nvmrc` pins Node.js 26.14.0.
- `package.json` provides `npm test`, `npm run typecheck` and `npm run check`.
- `tsconfig.json` enables strict checking and erasable TypeScript syntax.
- The unit suite uses Node's built-in test runner; the TypeScript compiler is invoked at an exact package version by the type-check script.
- GitHub Actions workflow runs type-check and unit tests on pushes to `dev` and pull requests targeting `dev`.

No database, API framework, ORM, workflow engine, coding agent runtime or deployment stack is included.

## 6. Known semantic decisions still open

1. Does a task's accountable owner have to be a human, or may an AI manager/team own accountability?
2. Can a Failed task be cancelled, or is reopen the only permitted transition out of Failed?
3. Should reopening preserve the prior assignee or require a fresh assignment? This implementation clears the current assignee and increments workCycle; assignment history must be persisted separately.
4. Can the same task be submitted for review repeatedly within one execution run, or must rework create a new TaskExecutionRun?
5. Which exact evidence classes are mandatory for each task type?
6. Which principal types are eligible to perform independent review?
7. Can a human complete a task without a coding execution run, and if so, which task types and evidence policy apply?

The current code makes the narrow choices visible; it does not silently claim these questions are settled for the whole product.

## 7. Next implementation gate

Before adding persistence:
1. Run type-check and tests on Node 26.14.0 for the exact source commit.
2. Fix any compiler/runtime incompatibility; do not lower strictness to obtain a green check.
3. Add exhaustive transition-table tests and model-based/property-based tests.
4. Review the unresolved lifecycle semantics against the product task model.
5. Then implement a PostgreSQL repository adapter with atomic expected-version updates and transactionally persisted audit/outbox records.
6. Follow with real PostgreSQL concurrency and RLS tests.

This record documents a small domain-core prototype, not a production-ready task service.
