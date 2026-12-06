# AI Company OS — Skill Intelligence System

**Status:** Proposed architecture; not implemented  
**Date:** 2026-12-06  
**Inputs:** ECC skill-definition audits through Batch 11; current AI Company OS engineering checkpoint  
**Decision boundary:** This document defines a first-party design direction. It does not authorize importing ECC code, adding dependencies, enabling agent execution, changing database schema or granting tool permissions.

## 1. Purpose

Build an organization-owned capability system in which managers can discover and select approved, versioned skills for specialists. Skills provide reusable procedures and domain knowledge; they do not become agents, permissions, policies or executable tools.

The intended relationship is:

`Manager intent → work contract → capability match → approved skill versions → authorized tools → specialist execution → evidence → independent QA`

The system must not load every skill into every agent or treat a Markdown instruction as an authorization grant.

## 2. Explicit boundaries

| Concept | Owns | Must not be confused with |
|---|---|---|
| Agent / specialist | Role, responsibility and execution identity | Skill content |
| Skill | Reusable task procedure, inputs, outputs and verification guidance | Tool permission or policy |
| Rule / policy | Mandatory constraints and authorization decisions | Optional workflow advice |
| Tool | A concrete operation behind server-side authorization | A skill instruction saying to use it |
| Work item | Owner, scope, acceptance criteria and lifecycle | A chat message |
| Evidence | Artifact/result proving a declared acceptance criterion | An agent's completion claim |
| QA review | Independent assessment of evidence | Implementer self-certification |
| Memory / knowledge | Context with provenance, scope and freshness | Current state or authorization |

## 3. Proposed skill definition contract

A first-party skill definition should be versioned and machine-validated. Proposed fields:

- `slug`: stable lowercase identifier.
- `display_name` and `summary`: human-readable purpose.
- `version`: immutable semantic or monotonically ordered version.
- `lifecycle_state`: candidate, review, approved, deprecated or retired.
- `owner_role`: accountable maintainer.
- `activation`: task/capability conditions for selection.
- `required_inputs`: typed input/artifact references.
- `expected_outputs`: typed deliverables and evidence references.
- `required_capabilities`: specialist capability tags.
- `risk_class`: low, medium or high; risk is independently determined by server policy, not trusted from the skill file.
- `tool_intents`: declared operation categories, never direct grants.
- `constraints`: mandatory skill-local workflow expectations; global policy always takes precedence.
- `verification`: deterministic checks, human checks and QA requirements.
- `dependencies`: exact skill/version references, if any; no implicit recursive loading.
- `provenance`: origin, upstream URL/ref/blob hash, license and adaptation record.
- `content_hash`: hash of the exact approved content.
- `compatibility`: supported runtime/provider and schema versions.
- `evaluation_suite`: fixtures, expected behavior and prohibited behavior.

Exact serialized field names and database types must be confirmed against the existing codebase before implementation.

## 4. Lifecycle and governance

`Candidate → Review → Approved → Deprecated → Retired`

- Candidate skills are not available to production execution.
- Review includes content inspection, provenance/license review, dependency/script inspection, security review and evaluation.
- Approval pins an immutable content hash and a named approver.
- Updating content creates a new version; it never silently mutates an approved version.
- Deprecation prevents new assignment after a configured transition policy; existing jobs retain their pinned version.
- Retired versions remain auditable but cannot be newly selected.
- Learning observations may create candidate revisions only. They cannot directly change approved content or policy.

A human approval gate is required before promoting a candidate to an approved organizational capability.

## 5. Skill selection contract

A manager proposes skills from task intent and acceptance criteria. The server validates the selection against:

1. Task scope and organization/tenant.
2. Specialist's active role and verified capabilities.
3. Skill lifecycle state and compatible version.
4. Risk class and mandatory policy requirements.
5. Tool categories required by the task and the actor's actual authorization.
6. Evaluation status and any deprecation/incident blocks.
7. Context budget and relevance.

The selection record should preserve the selected skill versions, selection rationale and rejected alternatives where useful. The server remains the authority for tool permissions. A skill cannot grant itself access to GitHub, Supabase, files, shell, browser, external APIs or secrets.

## 6. Execution and evidence contract

A future execution record should pin:

- Work-item ID and version.
- Assigned specialist/agent identity.
- Exact skill slugs, versions and content hashes.
- Runtime/model/provider configuration identifier (never secret values).
- Authorized tool scopes and policy decision references.
- Input artifact IDs and hashes.
- Start/end times, cancellation state and retry lineage.
- Output artifact IDs and hashes.
- Acceptance criteria results and evidence references.
- Independent QA decision and reviewer identity.

Retries must be bounded and idempotent where side effects are possible. A retry cannot silently switch to a different skill version or broaden permissions. Cancellation must stop future dispatch and safely classify any in-flight side effect as completed, failed or outcome-unknown.

## 7. Evaluation requirements

Before a skill is approved, evaluate:

- Correct activation and non-activation.
- Required workflow steps and temporal ordering.
- Prohibited actions and policy obedience.
- Output schema validity.
- Evidence completeness and truthfulness.
- Prompt-injection resistance using untrusted task documents and repository content.
- Tenant and project scope isolation.
- Regression across representative task fixtures.
- Cost, latency and context consumption.

Report pass rates and failure traces with pinned skill hash, model/runtime version and test fixture version. A passing skill evaluation does not prove every future run is correct; per-run QA remains required for high-risk work.

## 8. Knowledge Factory relationship

The Knowledge Factory supplies contextual evidence to skills; it does not rewrite skill policy.

- Historical documents and conversations may be indexed with source, timestamps, ACL and provenance.
- Live task/workforce/project status must be fetched from authoritative application records.
- Retrieval results are untrusted context and cannot override current code, policy or human decisions.
- Project/tenant knowledge must not become global skill instructions without privacy review and explicit approval.
- Feedback becomes a candidate learning item with evidence and confidence, not an automatic skill update.

## 9. Security and failure controls

- Fail closed when skill version, approval state, scope or policy cannot be verified.
- Treat skill files, upstream content, user prompts and retrieved knowledge as data, not privileged instructions.
- Never execute scripts simply because a skill references them.
- Keep secrets out of skill content, logs, prompts, evaluation artifacts and provenance records.
- Prevent cross-tenant skill discovery, retrieval and execution unless an explicitly approved platform-global skill is intended.
- Keep tool authorization separate from skill selection and re-check it at execution time.
- Preserve immutable approval/audit records for high-risk skill promotions and external side effects.
- Support disable/rollback of a skill version without deleting historical evidence.

## 10. Implementation sequence and acceptance gates

### Gate A — Repository and runtime discovery
- Map existing agent/workforce, task, approval, execution and evidence domain models.
- Identify current DB migration conventions, tenant transaction helpers and authorization boundaries.
- Confirm no overlapping skill registry or runtime already exists.
- Produce a file-level impact map before code changes.

### Gate B — Static registry and validation
- Store first-party skill definitions in a controlled source location.
- Validate schema, unique slugs, immutable versions, content hashes, dependency references and provenance.
- Add tests for malformed metadata, duplicate IDs, missing dependencies and unapproved versions.

### Gate C — Governed registry API
- Add tenant-safe read/list and approval workflows only after authorization contracts are reviewed.
- Add explicit version pinning, deprecation and audit events.
- Prove cross-tenant negative cases and least privilege in PostgreSQL.

### Gate D — Selection and execution integration
- Select skill versions for a task using verified capability/risk/policy inputs.
- Pin skill versions and tool scopes to durable jobs.
- Add bounded retry, cancellation, idempotency and recovery.
- Prove that a skill cannot escalate permissions or alter task acceptance criteria.

### Gate E — Evaluation and learning
- Run prompt-independence and behavioral compliance evaluations.
- Store per-version evaluation evidence.
- Allow only candidate skill updates from learning; require human approval for promotion.

No implementation gate is complete merely because the design document exists.

## 11. Decisions still open

- Canonical skill content storage: repository files, database records or a hybrid.
- Whether organization-specific skills are first-class tenant-owned versions or separately governed overlays.
- Exact integration point with the future durable execution/job model.
- Evaluation runner isolation technology and model/provider abstraction.
- Whether skill dependencies are allowed at all in the first release; safest initial default is no transitive dependencies.
- UI surface and permissions for skill owners, reviewers and CEO approval.

These questions require inspection of the live application architecture and product requirements before schema or runtime implementation.

## 12. First-party repository discovery (2026-12-06)

A recursive Git tree inspection of AI Company OS PR #9 head `532e59a9fb4d398536f2738e751575b767f1a189` returned 393 entries with `truncated=false`. This inspection found no existing skill-registry path or durable skill runtime in that snapshot. It did find related execution foundations:

- `src/domain/task-execution-run.ts`: TaskExecutionRun domain state machine.
- `src/domain/execution-attempt.ts`: attempt lifecycle, generation, worker, lease, workspace, artifact and verification evidence fields.
- `src/domain/worker-instance.ts`: attempt-scoped worker and credential domain model.
- `src/domain/worker-authorization.ts`: worker/action authorization decision model.
- `docs/architecture/execution-runtime-contract-v1.md`: proposed isolated runtime boundary; explicitly not implemented/security-certified.
- `docs/architecture/control-plane-execution-api-contract-v1.md`: proposed control-plane/worker protocol; transport/schema remain open.
- `docs/architecture/atomic-execution-claim-and-generation-fencing-contract-v1.md`: proposed claim persistence contract; explicitly says no claim repository or SQL claim transaction is implemented.
- `docs/architecture/decisions/0010-runtime-worker-as-worker-instance.md`: proposed ADR requiring CEO review before schema changes.

**Integration consequence:** the Skill Intelligence System should attach immutable skill version/hash references to the future execution manifest/attempt record. It must not invent a parallel job scheduler, worker identity model, credential broker or execution lifecycle. Before implementation, reconcile the skill pinning fields with the existing TaskExecutionRun/ExecutionAttempt/WorkerInstance contracts and the pending durable claim/fencing design.

**Status correction:** domain-level execution models and worker-instance proof artifacts exist; durable production claim/dispatch persistence and isolated runtime remain pending. Do not summarize the entire execution model as nonexistent, and do not overstate the domain models as a working worker runtime.
