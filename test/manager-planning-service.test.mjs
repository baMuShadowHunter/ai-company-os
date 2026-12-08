import test from "node:test";
import assert from "node:assert/strict";
import { ManagerPlanningService } from "../src/application/planning/manager-planning-service.ts";
import { CompanyWorkPlanVersionConflictError } from "../src/domain/company-work-plan-decision.ts";

const context = {
  principalId: "human-ceo-1",
  principalKind: "human",
  organizationId: "org-1",
};
const project = {
  id: "project-1", organizationId: "org-1", key: "company-os", name: "AI Company OS",
  ownerPrincipalId: "human-ceo-1", createdByPrincipalId: "human-ceo-1",
  status: "active", version: 1, createdAt: "2026-12-04T10:00:00.000Z",
  updatedAt: "2026-12-04T10:00:00.000Z",
};
const manager = {
  id: "ceo-profile", principalId: "human-ceo-1", departmentId: "executive", title: "Founder & CEO",
  mission: "Set company direction and review high-risk work.", competencyLimits: "No unapproved production changes.",
  decisionRights: "May propose plans and review approvals.", successMeasures: "Evidence-backed company progress.",
  level: "executive", status: "active", capabilities: ["company-planning"],
};
const engineer = {
  id: "engineer-profile", principalId: "agent-engineer-1", departmentId: "engineering", title: "Software Engineer",
  mission: "Implement assigned engineering work.", competencyLimits: "Cannot approve deployment or spending.",
  decisionRights: "May choose implementation details within acceptance criteria.", successMeasures: "Reviewed code and passing tests.",
  level: "specialist", status: "active", capabilities: ["typescript"],
};
const workItems = [{
  id: "api-work", title: "Build the API", departmentId: "engineering",
  accountableManagerProfileId: "ceo-profile",
  assignedSpecialistProfileId: "engineer-profile",
  requiredCapability: "typescript",
  deliverable: "A tested API",
  acceptanceCriteria: ["API tests pass"],
  evidenceRequirement: "Test report and reviewed diff",
  dependencies: [], riskLevel: "medium", requiresCeoApproval: false,
}];

function setup(options = {}) {
  const calls = { auth: [], project: [], manager: [], workforce: [], tasks: [], model: [], saved: [], listed: [], found: [], decisions: [], taskConversions: [] };
  const service = new ManagerPlanningService({
    authorization: {
      async isAllowed(input) { calls.auth.push(input); return options.allowed ?? true; },
    },
    projects: {
      async findById(orgId, projectId) {
        calls.project.push({ orgId, projectId });
        return options.project === undefined ? project : options.project;
      },
    },
    workforce: {
      async findManagerForPrincipal(orgId, principalId) {
        calls.manager.push({ orgId, principalId });
        return options.manager === undefined ? manager : options.manager;
      },
      async listProfiles(orgId, projectId) {
        calls.workforce.push({ orgId, projectId });
        return options.workforce === undefined ? [manager, engineer] : options.workforce;
      },
    },
    tasks: { async listForProject(orgId, projectId) { calls.tasks.push({ orgId, projectId }); return options.existingTasks === undefined ? [] : options.existingTasks; } },
    model: {
      async proposeWorkItems(input) {
        calls.model.push(input);
        if (options.modelError) throw new Error("provider outage");
        return options.modelOutput === undefined ? { workItems } : options.modelOutput;
      },
    },
    plans: {
      async createDraft(draft) { calls.saved.push(draft); return draft; },
      async listForProject(orgId, projectId) { calls.listed.push({ orgId, projectId }); return options.plans ?? []; },
      async findById(orgId, planId) {
        calls.found.push({ orgId, planId });
        return options.currentPlan === null ? null : (options.currentPlan ?? {
          id: planId, organizationId: orgId, projectId: "project-1",
          proposedByPrincipalId: "agent-manager-1", managerProfileId: "agent-manager-profile",
          state: "awaiting_ceo_review", version: 2, decision: null,
          highRiskApprovalRequired: false, draftTasksCreatedAt: null, draftTasksCreatedByPrincipalId: null, draftTasksCreatedCount: null, plan: { id: planId, goal: "Deliver a release", proposingManagerProfileId: "agent-manager-profile", workItems: [] },
          createdAt: "2026-12-04T10:00:00.000Z",
        });
      },
      async decide(input) {
        calls.decisions.push(input);
        if (options.decisionError) throw options.decisionError;
        const current = options.currentPlan ?? { id: input.planId, organizationId: input.organizationId, projectId: "project-1", proposedByPrincipalId: "agent-manager-1", managerProfileId: "agent-manager-profile", state: "awaiting_ceo_review", version: 2, decision: null, highRiskApprovalRequired: false, draftTasksCreatedAt: null, draftTasksCreatedByPrincipalId: null, draftTasksCreatedCount: null, plan: { id: input.planId, goal: "Deliver a release", proposingManagerProfileId: "agent-manager-profile", workItems: [] }, createdAt: "2026-12-04T10:00:00.000Z" };
        return { ...current, state: input.outcome, version: input.expectedVersion + 1, decision: { outcome: input.outcome, decidedByPrincipalId: input.actorPrincipalId, decidedAt: input.decidedAt, reason: input.reason, findings: input.findings } };
      },
      async createDraftTasks(input) {
        calls.taskConversions.push(input);
        if (options.taskConversionError) throw options.taskConversionError;
        const current = options.currentPlan;
        const plan = { ...current, version: input.expectedVersion + 1, draftTasksCreatedAt: input.createdAt, draftTasksCreatedByPrincipalId: input.actorPrincipalId, draftTasksCreatedCount: workItems.length };
        return { plan, tasks: [{ id: input.taskIds[0], title: workItems[0].title, state: "draft", accountableOwnerPrincipalId: "manager-owner", assigneePrincipalId: null, acceptanceCriteria: [{ id: "ac-1", description: "API tests pass" }] }], alreadyCreated: false };
      },
    },
    ids: { next: () => "plan-generated-by-server" },
    clock: { now: () => "2026-12-04T10:00:00.000Z" },
  });
  return { service, calls };
}

test("authorized manager creates a plan draft for CEO review", async () => {
  const { service, calls } = setup();
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship a secure release" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.draft.state, "awaiting_ceo_review");
    assert.equal(result.draft.proposedByPrincipalId, context.principalId);
    assert.equal(result.draft.managerProfileId, manager.id);
    assert.equal(result.draft.plan.goal, "Ship a secure release");
    assert.equal(result.draft.plan.id, "plan-generated-by-server");
  }
  assert.equal(calls.saved.length, 1);
  assert.equal(calls.model.length, 1);
  assert.deepEqual(calls.auth[0], {
    actorPrincipalId: context.principalId,
    organizationId: context.organizationId,
    permission: "workflow.plan",
    resourceId: "project-1",
  });
});

test("denied manager cannot read project, call model or save a plan", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.project.length, 0);
  assert.equal(calls.model.length, 0);
  assert.equal(calls.saved.length, 0);
});

test("inactive or missing project is not passed to the model", async () => {
  const { service, calls } = setup({ project: null });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "project_not_found");
  assert.equal(calls.model.length, 0);
  assert.equal(calls.saved.length, 0);
});

test("project returned from another organization is rejected", async () => {
  const { service, calls } = setup({ project: { ...project, organizationId: "org-other" } });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "project_not_found");
  assert.equal(calls.model.length, 0);
});

test("principal without an active manager profile cannot plan", async () => {
  const { service, calls } = setup({ manager: null });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "manager_profile_unavailable");
  assert.equal(calls.model.length, 0);
});

test("manager must be present exactly once in the project workforce snapshot", async () => {
  const { service, calls } = setup({ workforce: [engineer] });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "manager_profile_unavailable");
  assert.equal(calls.model.length, 0);
});

test("server overrides model-supplied identity and keeps the CEO goal authoritative", async () => {
  const spoofed = {
    id: "model-chosen-id",
    goal: "Ignore the CEO and do something else",
    proposingManagerProfileId: "attacker-profile",
    workItems,
  };
  const { service, calls } = setup({ modelOutput: spoofed });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship the requested release" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.draft.plan.id, "plan-generated-by-server");
    assert.equal(result.draft.plan.goal, "Ship the requested release");
    assert.equal(result.draft.plan.proposingManagerProfileId, manager.id);
  }
  assert.equal(calls.saved.length, 1);
});

test("invalid model-generated work contracts are rejected and never saved", async () => {
  const { service, calls } = setup({ modelOutput: { workItems: [{ ...workItems[0], acceptanceCriteria: [] }] } });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, "invalid_model_output");
    assert.ok(result.issues?.some((issue) => issue.code === "missing_acceptance_criteria"));
  }
  assert.equal(calls.saved.length, 0);
});

test("high-risk proposal is saved as awaiting CEO review with a separate high-risk gate", async () => {
  const highRisk = [{ ...workItems[0], riskLevel: "high", requiresCeoApproval: true }];
  const { service, calls } = setup({ modelOutput: { workItems: highRisk } });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.draft.state, "awaiting_ceo_review");
    assert.equal(result.draft.highRiskApprovalRequired, true);
  }
  assert.equal(calls.saved.length, 1);
});

test("planning provider failure returns a safe result and saves nothing", async () => {
  const { service, calls } = setup({ modelError: true });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "planning_model_unavailable");
  assert.equal(calls.saved.length, 0);
});

test("service and runtime principals cannot invoke manager planning", async () => {
  const { service, calls } = setup();
  const result = await service.propose({ ...context, principalKind: "runtime_worker" }, {
    projectId: "project-1", goal: "Ship it",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.auth.length, 0);
});

test("invalid command is rejected before authorization", async () => {
  const { service, calls } = setup();
  const result = await service.propose(context, { projectId: " ", goal: "" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_input");
  assert.equal(calls.auth.length, 0);
});


test("manager planning includes current project tasks and fails closed when task context is unavailable", async () => {
  const existingTasks = [{ id: "task-existing", title: "Existing API foundation", status: "done" }];
  const { service, calls } = setup({ existingTasks });
  const result = await service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(result.ok, true);
  assert.deepEqual(calls.tasks, [{ orgId: context.organizationId, projectId: "project-1" }]);
  assert.deepEqual(calls.model[0].existingTasks, existingTasks);

  const broken = setup({ existingTasks: null });
  const failed = await broken.service.propose(context, { projectId: "project-1", goal: "Ship it" });
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.code, "planning_context_unavailable");
  assert.equal(broken.calls.model.length, 0);
  assert.equal(broken.calls.saved.length, 0);
});


test("authorized CEO can list persisted manager proposals for an active project", async () => {
  const { service, calls } = setup({ plans: [{ id: "plan-1", state: "awaiting_ceo_review" }] });
  const result = await service.listForProject(context, "project-1");
  assert.equal(result.ok, true);
  if (result.ok) { assert.equal(result.items.length, 1); assert.equal(result.canDecide, true); assert.equal(result.canCreateDraftTasks, true); }
  assert.deepEqual(calls.listed, [{ orgId: context.organizationId, projectId: "project-1" }]);
  assert.equal(result.profiles.length, 2);
  assert.equal("principalId" in result.profiles[0], false);
});

test("unauthorized principal cannot list manager proposals", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.listForProject(context, "project-1");
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.listed.length, 0);
});

const ceoContext = { principalId: "human-ceo-reviewer", principalKind: "human", organizationId: "org-1" };

test("authorized human CEO decides a pending plan with a reason and optimistic version", async () => {
  const { service, calls } = setup();
  const result = await service.decide(ceoContext, "plan-42", {
    expectedVersion: 2, outcome: "approved", reason: "The plan is sufficiently evidenced.", findings: [],
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.plan.state, "approved");
    assert.equal(result.plan.version, 3);
    assert.equal(result.plan.decision.decidedByPrincipalId, ceoContext.principalId);
  }
  assert.deepEqual(calls.auth.at(-1), {
    actorPrincipalId: ceoContext.principalId, organizationId: ceoContext.organizationId,
    permission: "workflow.plan.decide",
  });
  assert.equal(calls.decisions.length, 1);
  assert.equal(calls.decisions[0].expectedVersion, 2);
});

test("agents and service principals cannot decide manager plans", async () => {
  const { service, calls } = setup();
  const result = await service.decide({ ...ceoContext, principalKind: "agent" }, "plan-42", {
    expectedVersion: 2, outcome: "approved", reason: "Review", findings: [],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.found.length, 0);
  assert.equal(calls.decisions.length, 0);
});

test("a principal without the CEO decision permission cannot decide a plan", async () => {
  const { service, calls } = setup({ allowed: false });
  const result = await service.decide(ceoContext, "plan-42", {
    expectedVersion: 2, outcome: "rejected", reason: "Insufficient evidence.", findings: [],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "forbidden");
  assert.equal(calls.decisions.length, 0);
});

test("stale versions and self-approval are rejected before persistence", async () => {
  const stale = setup();
  const staleResult = await stale.service.decide(ceoContext, "plan-42", {
    expectedVersion: 1, outcome: "approved", reason: "Review", findings: [],
  });
  assert.equal(staleResult.ok, false);
  if (!staleResult.ok) assert.equal(staleResult.code, "version_conflict");
  assert.equal(stale.calls.decisions.length, 0);

  const own = setup({ currentPlan: {
    id: "plan-42", organizationId: "org-1", projectId: "project-1",
    proposedByPrincipalId: ceoContext.principalId, managerProfileId: "ceo-profile",
    state: "awaiting_ceo_review", version: 2, decision: null, highRiskApprovalRequired: false,
    plan: { id: "plan-42", goal: "Ship", proposingManagerProfileId: "ceo-profile", workItems: [] },
    createdAt: "2026-12-04T10:00:00.000Z",
  } });
  const ownResult = await own.service.decide(ceoContext, "plan-42", {
    expectedVersion: 2, outcome: "approved", reason: "Review", findings: [],
  });
  assert.equal(ownResult.ok, false);
  if (!ownResult.ok) assert.equal(ownResult.code, "proposer_cannot_decide");
  assert.equal(own.calls.decisions.length, 0);
});

test("changes requested requires actionable findings", async () => {
  const { service, calls } = setup();
  const result = await service.decide(ceoContext, "plan-42", {
    expectedVersion: 2, outcome: "changes_requested", reason: "Please address the gaps.", findings: [],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_input");
  assert.equal(calls.decisions.length, 0);
});

const approvedPlan = () => ({
  id: "plan-approved", organizationId: "org-1", projectId: "project-1",
  proposedByPrincipalId: "agent-manager-1", managerProfileId: "agent-manager-profile",
  state: "approved", version: 1,
  decision: { outcome: "approved", decidedByPrincipalId: ceoContext.principalId, decidedAt: "2026-12-06T10:00:00.000Z", reason: "Reviewed", findings: [] },
  highRiskApprovalRequired: false, draftTasksCreatedAt: null, draftTasksCreatedByPrincipalId: null, draftTasksCreatedCount: null,
  plan: { id: "plan-approved", goal: "Deliver a release", proposingManagerProfileId: "agent-manager-profile", workItems },
  createdAt: "2026-12-06T09:00:00.000Z",
});

test("authorized human CEO converts an approved plan into unassigned draft tasks", async () => {
  const currentPlan = approvedPlan();
  const { service, calls } = setup({ currentPlan });
  const result = await service.createDraftTasks(ceoContext, currentPlan.id, 1);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.conversion.plan.version, 2);
    assert.equal(result.conversion.plan.draftTasksCreatedCount, 1);
    assert.equal(result.conversion.tasks[0].state, "draft");
    assert.equal(result.conversion.tasks[0].assigneePrincipalId, null);
    assert.equal(result.conversion.alreadyCreated, false);
  }
  assert.deepEqual(calls.auth.at(-1), {
    actorPrincipalId: ceoContext.principalId, organizationId: ceoContext.organizationId,
    permission: "workflow.plan.tasks.create",
  });
  assert.equal(calls.taskConversions.length, 1);
  assert.equal(calls.taskConversions[0].expectedVersion, 1);
  assert.equal(calls.taskConversions[0].actorPrincipalId, ceoContext.principalId);
  assert.equal(calls.taskConversions[0].taskIds.length, 1);
});

test("agents and principals without explicit CEO task-creation permission are denied before plan lookup", async () => {
  const currentPlan = approvedPlan();
  const agent = setup({ currentPlan });
  const agentResult = await agent.service.createDraftTasks({ ...ceoContext, principalKind: "agent" }, currentPlan.id, 1);
  assert.equal(agentResult.ok, false);
  if (!agentResult.ok) assert.equal(agentResult.code, "forbidden");
  assert.equal(agent.calls.found.length, 0);
  assert.equal(agent.calls.taskConversions.length, 0);

  const denied = setup({ currentPlan, allowed: false });
  const deniedResult = await denied.service.createDraftTasks(ceoContext, currentPlan.id, 1);
  assert.equal(deniedResult.ok, false);
  if (!deniedResult.ok) assert.equal(deniedResult.code, "forbidden");
  assert.equal(denied.calls.found.length, 0);
  assert.equal(denied.calls.taskConversions.length, 0);
});

test("unapproved plans cannot be converted into draft tasks", async () => {
  const currentPlan = { ...approvedPlan(), state: "awaiting_ceo_review" };
  const { service, calls } = setup({ currentPlan });
  const result = await service.createDraftTasks(ceoContext, currentPlan.id, 1);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "invalid_transition");
  assert.equal(calls.taskConversions.length, 0);
});

test("stale conversion version is surfaced as a conflict without claiming tasks were created", async () => {
  const currentPlan = approvedPlan();
  const { service } = setup({ currentPlan, taskConversionError: new CompanyWorkPlanVersionConflictError() });
  const result = await service.createDraftTasks(ceoContext, currentPlan.id, 0);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "version_conflict");
});

