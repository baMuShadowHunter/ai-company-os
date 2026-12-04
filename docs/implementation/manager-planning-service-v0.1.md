# Manager planning application service v0.1

- Status: provider-neutral application orchestration and tenant-scoped PostgreSQL plan persistence are implemented; production model adapter, authorization evaluator and HTTP route remain absent
- Permission vocabulary: `workflow.plan` from the proposed authorization catalog
- Scope: an authorized human/AI manager proposes a project-scoped multi-department work plan for CEO review

## Implemented flow

1. Validate the command and principal kind.
2. Check `workflow.plan` authorization for the exact project before reading project data.
3. Load the active project within the authenticated organization.
4. Resolve the manager profile from the authenticated principal and verify it appears exactly once in the project workforce snapshot.
5. Ask an injected model port for work items using the CEO goal, constraints, project and workforce context.
6. Treat model output as untrusted. The server assigns plan ID, organization/project scope, proposing manager and original CEO goal.
7. Run the deterministic company-plan validator for manager/specialist availability, declared capabilities, task contracts, dependencies and CEO approval gates.
8. Save a draft in `awaiting_ceo_review`; do not create execution tasks, grant tools or start workers.

## Boundaries

- The model port is provider-neutral; no OpenAI, Anthropic or Gemini SDK is installed or configured.
- Authorization, project reader, workforce directory and plan repository are interfaces. There are no production adapters for these ports yet.
- A successful unit test with in-memory adapters proves application orchestration behavior, not a deployed authenticated workflow.
- All proposed plans await CEO review. High-risk items carry an additional explicit approval requirement.
- Provider failures and invalid model output save no plan.
- Model output cannot choose its own actor, organization, project, plan ID or CEO goal.

## Next integration gates

1. Implement durable workforce profiles with principal mapping, department, reporting line, role level, machine-readable capabilities and versioned charter.
2. Add CEO decision linkage and explicit plan revision/approval transitions on top of the persisted proposal repository.
3. Implement the production authorization evaluator and real authentication provider before exposing an HTTP route.
4. Add a selected provider adapter with structured-output enforcement, timeouts, token/cost budgets and redacted traces.
5. Connect approved plans to task drafts in one transaction; keep execution dispatch behind the worker broker.
