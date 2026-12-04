# Company work-plan validation v0.1

- Status: implemented deterministic domain gate; not connected to a model provider or persistence
- Scope: validate untrusted manager/model-proposed multi-department work plans before approval or task creation

## Why this exists

The Company OS is intended to operate as a company: CEO goals are owned by executives/managers, decomposed into specialist work, coordinated through dependencies, independently verified and reported back. Model output cannot be trusted as an executable plan merely because it is valid JSON or sounds professional.

## Implemented

`src/domain/company-work-plan.ts` validates a proposed plan against a supplied workforce snapshot:

- The proposing owner and each accountable owner must be active executive/manager profiles.
- Each delegated item must identify an active specialist and a capability that specialist actually declares.
- Every item requires a department, deliverable, acceptance criteria and evidence requirement.
- Work item IDs must be unique.
- Dependencies must reference work items in the same plan, cannot self-reference or repeat, and must form an acyclic graph.
- A deterministic topological order is returned for dependency-safe scheduling.
- High-risk work cannot be admitted without an explicit CEO approval requirement.
- Validation returns structured issue codes and paths; it never silently repairs invalid model output.

The validator accepts unknown input deliberately: manager/model output is an untrusted boundary. Workforce profiles are supplied by a trusted directory adapter in a future application layer.

## Deliberate boundaries

This module does **not**:
- call an LLM or choose a model provider;
- prove that a profile's capability claim is truthful or that its charter is complete;
- persist/approve the plan or create tasks;
- authorize the manager or specialist to access a particular project/resource;
- issue credentials, invoke tools, schedule workers or execute work;
- replace the CEO's approval decision or the existing task/execution state machines.

A successful result means only that the proposed plan is structurally consistent with the supplied workforce snapshot. The application must still authorize the actor, confirm project/resource scope, obtain required CEO approval, persist the plan and task contracts, and dispatch through the safe execution broker.

## Next integration gates

1. Add versioned workforce directory and role-charter persistence.
2. Add manager planning application service with a provider-neutral model port and strict structured-output schema.
3. Store plans and approval decisions with immutable versions and audit history.
4. Convert approved work items to task drafts in one transaction, preserving dependencies and role assignments.
5. Implement real identity/resource authorization before exposing manager/task APIs.
6. Add provider adapters and isolated execution only after the control-plane and credential boundaries are operational.
