import type { OrganizationContext } from "../identity/organization-context.ts";
import type { Project } from "../../domain/project.ts";
import {
  validateCompanyWorkPlan,
  type ProposedCompanyWorkPlan,
  type WorkforceProfileSnapshot,
  type CompanyWorkPlanIssue,
} from "../../domain/company-work-plan.ts";
import {
  decideCompanyWorkPlan,
  CompanyWorkPlanDecisionForbiddenError,
  CompanyWorkPlanInvalidTransitionError,
  CompanyWorkPlanNotFoundError,
  CompanyWorkPlanProposerCannotDecideError,
  CompanyWorkPlanTaskCreationForbiddenError,
  CompanyWorkPlanInvalidTaskPlanError,
  CompanyWorkPlanVersionConflictError,
  type CompanyWorkPlanDecision,
  type CompanyWorkPlanDecisionCommand,
  type CompanyWorkPlanReviewState,
} from "../../domain/company-work-plan-decision.ts";

export interface ManagerWorkforceProfile extends WorkforceProfileSnapshot {
  readonly principalId: string;
  readonly title: string;
  readonly mission: string;
  readonly competencyLimits: string;
  readonly decisionRights: string;
  readonly successMeasures: string;
}

export interface ManagerPlanningAuthorizationPort {
  isAllowed(input: {
    readonly actorPrincipalId: string;
    readonly organizationId: string;
    readonly permission: "workflow.plan" | "workflow.plan.decide" | "workflow.plan.tasks.create";
    readonly resourceId?: string;
  }): Promise<boolean>;
}

export interface PlanningProjectReader {
  findById(organizationId: string, projectId: string): Promise<Project | null>;
}

export interface PlanningWorkforceDirectory {
  findManagerForPrincipal(
    organizationId: string,
    principalId: string,
  ): Promise<ManagerWorkforceProfile | null>;
  listProfiles(
    organizationId: string,
    projectId: string,
  ): Promise<readonly ManagerWorkforceProfile[]>;
}

export interface PlanningTaskSnapshot {
  readonly id: string;
  readonly title: string;
  readonly status: string;
}
export interface PlanningTaskReader {
  listForProject(organizationId: string, projectId: string): Promise<readonly PlanningTaskSnapshot[]>;
}

export interface ManagerPlanningModelPort {
  proposeWorkItems(input: {
    readonly companyGoal: string;
    readonly constraints: string;
    readonly project: Pick<Project, "id" | "key" | "name">;
    readonly manager: ManagerWorkforceProfile;
    readonly workforce: readonly ManagerWorkforceProfile[];
    readonly existingTasks: readonly PlanningTaskSnapshot[];
  }): Promise<unknown>;
}

export interface CompanyWorkPlanDraft {
  readonly id: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly proposedByPrincipalId: string;
  readonly managerProfileId: string;
  readonly state: CompanyWorkPlanReviewState;
  readonly version: number;
  readonly decision: CompanyWorkPlanDecision | null;
  readonly highRiskApprovalRequired: boolean;
  readonly draftTasksCreatedAt: string | null;
  readonly draftTasksCreatedByPrincipalId: string | null;
  readonly draftTasksCreatedCount: number | null;
  readonly plan: ProposedCompanyWorkPlan;
  readonly createdAt: string;
}

export interface CompanyWorkPlanRepository {
  createDraft(draft: CompanyWorkPlanDraft): Promise<CompanyWorkPlanDraft>;
  findById(organizationId: string, planId: string): Promise<CompanyWorkPlanDraft | null>;
  listForProject(organizationId: string, projectId: string): Promise<readonly CompanyWorkPlanDraft[]>;
  decide(input: { readonly organizationId: string; readonly planId: string; readonly expectedVersion: number; readonly actorPrincipalId: string; readonly outcome: CompanyWorkPlanDecisionCommand["outcome"]; readonly reason: string; readonly findings: readonly string[]; readonly decidedAt: string }): Promise<CompanyWorkPlanDraft>;
  createDraftTasks(input: { readonly organizationId: string; readonly planId: string; readonly expectedVersion: number; readonly actorPrincipalId: string; readonly taskIds: readonly string[]; readonly createdAt: string }): Promise<CompanyWorkPlanDraftTaskConversion>;
}

export interface ManagerPlanningIdGenerator { next(): string; }
export interface ManagerPlanningClock { now(): string; }

export interface CompanyWorkPlanDraftTaskSummary {
  readonly id: string;
  readonly title: string;
  readonly state: string;
  readonly accountableOwnerPrincipalId: string | null;
  readonly assigneePrincipalId: string | null;
  readonly acceptanceCriteria: readonly { readonly id: string; readonly description: string }[];
}
export interface CompanyWorkPlanDraftTaskConversion {
  readonly plan: CompanyWorkPlanDraft;
  readonly tasks: readonly CompanyWorkPlanDraftTaskSummary[];
  readonly alreadyCreated: boolean;
}
export type ManagerPlanDecisionCommand = CompanyWorkPlanDecisionCommand;
export type ManagerPlanDecisionResult =
  | { readonly ok: true; readonly plan: CompanyWorkPlanDraft }
  | { readonly ok: false; readonly code: "forbidden" | "invalid_input" | "not_found" | "planning_context_unavailable" | "version_conflict" | "invalid_transition" | "proposer_cannot_decide"; readonly message: string };

export interface ManagerPlanningDependencies {
  readonly authorization: ManagerPlanningAuthorizationPort;
  readonly projects: PlanningProjectReader;
  readonly workforce: PlanningWorkforceDirectory;
  readonly tasks: PlanningTaskReader;
  readonly model: ManagerPlanningModelPort;
  readonly plans: CompanyWorkPlanRepository;
  readonly ids: ManagerPlanningIdGenerator;
  readonly clock: ManagerPlanningClock;
}

export interface ProposeCompanyPlanCommand {
  readonly projectId: string;
  readonly goal: string;
  readonly constraints?: string;
}

export type ManagerPlanningErrorCode =
  | "forbidden"
  | "invalid_input"
  | "project_not_found"
  | "manager_profile_unavailable"
  | "planning_context_unavailable"
  | "invalid_model_output"
  | "planning_model_unavailable";

export type ManagerPlanningResult =
  | { readonly ok: true; readonly draft: CompanyWorkPlanDraft }
  | {
      readonly ok: false;
      readonly code: ManagerPlanningErrorCode;
      readonly message: string;
      readonly issues?: readonly CompanyWorkPlanIssue[];
    };

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Coordinates an authorized manager planning request. The model proposes only
 * work items; identity, project scope, plan ID and CEO-review state are assigned
 * by the application. No plan is executed or auto-approved here.
 */
export class ManagerPlanningService {
  private readonly dependencies: ManagerPlanningDependencies;

  constructor(dependencies: ManagerPlanningDependencies) {
    this.dependencies = dependencies;
  }

  async listForProject(
    context: OrganizationContext,
    projectId: string,
  ): Promise<{ readonly ok: true; readonly items: readonly CompanyWorkPlanDraft[]; readonly profiles: readonly Pick<ManagerWorkforceProfile, "id" | "title" | "level" | "departmentId" | "status" | "capabilities">[]; readonly canDecide: boolean; readonly canCreateDraftTasks: boolean } | { readonly ok: false; readonly code: "forbidden" | "invalid_input" | "project_not_found" | "planning_context_unavailable"; readonly message: string }> {
    if (!nonBlank(projectId)) return { ok: false, code: "invalid_input", message: "A valid project ID is required." };
    if (context.principalKind !== "human" && context.principalKind !== "agent") {
      return { ok: false, code: "forbidden", message: "Only an authorized human or AI manager may view company plans." };
    }
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "workflow.plan",
      resourceId: projectId,
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "The principal cannot view plans for this project." };
    const project = await this.dependencies.projects.findById(context.organizationId, projectId);
    if (!project || project.organizationId !== context.organizationId || project.status !== "active") {
      return { ok: false, code: "project_not_found", message: "The requested active project was not found." };
    }
    try {
      const [items, profiles] = await Promise.all([
        this.dependencies.plans.listForProject(context.organizationId, projectId),
        this.dependencies.workforce.listProfiles(context.organizationId, projectId),
      ]);
      let canDecide = false;
      let canCreateDraftTasks = false;
      if (context.principalKind === "human") {
        try {
          [canDecide, canCreateDraftTasks] = await Promise.all([
            this.dependencies.authorization.isAllowed({ actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "workflow.plan.decide" }),
            this.dependencies.authorization.isAllowed({ actorPrincipalId: context.principalId, organizationId: context.organizationId, permission: "workflow.plan.tasks.create" }),
          ]);
        } catch {
          canDecide = false;
          canCreateDraftTasks = false;
        }
      }
      return {
        ok: true,
        items,
        canDecide,
        canCreateDraftTasks,
        profiles: profiles.map(({ id, title, level, departmentId, status, capabilities }) =>
          ({ id, title, level, departmentId, status, capabilities })),
      };
    } catch {
      return { ok: false, code: "planning_context_unavailable", message: "Manager plan evidence could not be loaded safely." };
    }
  }

  async decide(
    context: OrganizationContext,
    planId: string,
    command: ManagerPlanDecisionCommand,
  ): Promise<ManagerPlanDecisionResult> {
    if (context.principalKind !== "human") {
      return { ok: false, code: "forbidden", message: "Only an authenticated human executive may decide a manager plan." };
    }
    if (!nonBlank(planId) || !command || !Number.isInteger(command.expectedVersion) ||
        !["approved", "rejected", "changes_requested"].includes(command.outcome) ||
        !nonBlank(command.reason) || !Array.isArray(command.findings)) {
      return { ok: false, code: "invalid_input", message: "A plan ID, expected version, decision, reason and findings are required." };
    }

    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "workflow.plan.decide",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "This human principal does not have CEO manager-plan decision permission." };

    let current: CompanyWorkPlanDraft | null;
    try {
      current = await this.dependencies.plans.findById(context.organizationId, planId);
    } catch {
      return { ok: false, code: "planning_context_unavailable", message: "The manager plan could not be loaded safely." };
    }
    if (!current) return { ok: false, code: "not_found", message: "The manager plan was not found in this organization." };

    const decidedAt = this.dependencies.clock.now();
    const preview = decideCompanyWorkPlan(current, command, {
      actorPrincipalId: context.principalId,
      occurredAt: decidedAt,
    });
    if (!preview.ok) {
      const code = preview.code === "version_conflict" ? "version_conflict"
        : preview.code === "proposer_cannot_decide" ? "proposer_cannot_decide"
        : preview.code === "invalid_transition" ? "invalid_transition" : "invalid_input";
      return { ok: false, code, message: preview.message };
    }

    try {
      const plan = await this.dependencies.plans.decide({
        organizationId: context.organizationId,
        planId,
        expectedVersion: command.expectedVersion,
        actorPrincipalId: context.principalId,
        outcome: command.outcome,
        reason: command.reason,
        findings: command.findings,
        decidedAt,
      });
      return { ok: true, plan };
    } catch (error) {
      if (error instanceof CompanyWorkPlanVersionConflictError) return { ok: false, code: "version_conflict", message: error.message };
      if (error instanceof CompanyWorkPlanInvalidTransitionError) return { ok: false, code: "invalid_transition", message: error.message };
      if (error instanceof CompanyWorkPlanDecisionForbiddenError) return { ok: false, code: "forbidden", message: error.message };
      if (error instanceof CompanyWorkPlanNotFoundError) return { ok: false, code: "not_found", message: error.message };
      if (error instanceof CompanyWorkPlanProposerCannotDecideError) return { ok: false, code: "proposer_cannot_decide", message: error.message };
      return { ok: false, code: "planning_context_unavailable", message: "The manager plan decision could not be committed safely." };
    }
  }

  async createDraftTasks(
    context: OrganizationContext,
    planId: string,
    expectedVersion: number,
  ): Promise<{ readonly ok: true; readonly conversion: CompanyWorkPlanDraftTaskConversion } | { readonly ok: false; readonly code: "forbidden" | "invalid_input" | "not_found" | "planning_context_unavailable" | "version_conflict" | "invalid_transition"; readonly message: string }> {
    if (context.principalKind !== "human") return { ok: false, code: "forbidden", message: "Only an authenticated human executive may create draft tasks from an approved manager plan." };
    if (!nonBlank(planId) || !Number.isInteger(expectedVersion) || expectedVersion < 0) {
      return { ok: false, code: "invalid_input", message: "A plan ID and non-negative expected version are required." };
    }
    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "workflow.plan.tasks.create",
    });
    if (!allowed) return { ok: false, code: "forbidden", message: "This human principal does not have CEO draft-task creation permission." };

    let current: CompanyWorkPlanDraft | null;
    try {
      current = await this.dependencies.plans.findById(context.organizationId, planId);
    } catch {
      return { ok: false, code: "planning_context_unavailable", message: "The manager plan could not be loaded safely." };
    }
    if (!current) return { ok: false, code: "not_found", message: "The manager plan was not found in this organization." };
    if (current.state !== "approved") return { ok: false, code: "invalid_transition", message: "Only an approved manager plan can be converted into draft tasks." };

    try {
      const conversion = await this.dependencies.plans.createDraftTasks({
        organizationId: context.organizationId,
        planId,
        expectedVersion,
        actorPrincipalId: context.principalId,
        taskIds: current.plan.workItems.map(() => this.dependencies.ids.next()),
        createdAt: this.dependencies.clock.now(),
      });
      return { ok: true, conversion };
    } catch (error) {
      if (error instanceof CompanyWorkPlanVersionConflictError) return { ok: false, code: "version_conflict", message: error.message };
      if (error instanceof CompanyWorkPlanInvalidTransitionError) return { ok: false, code: "invalid_transition", message: error.message };
      if (error instanceof CompanyWorkPlanDecisionForbiddenError || error instanceof CompanyWorkPlanTaskCreationForbiddenError) return { ok: false, code: "forbidden", message: error.message };
      if (error instanceof CompanyWorkPlanNotFoundError) return { ok: false, code: "not_found", message: error.message };
      if (error instanceof CompanyWorkPlanInvalidTaskPlanError) return { ok: false, code: "invalid_input", message: error.message };
      return { ok: false, code: "planning_context_unavailable", message: "The approved plan could not be converted atomically. No partial tasks were committed." };
    }
  }

  async propose(
    context: OrganizationContext,
    command: ProposeCompanyPlanCommand,
  ): Promise<ManagerPlanningResult> {
    if (
      !command ||
      !nonBlank(command.projectId) ||
      !nonBlank(command.goal) ||
      command.goal.trim().length > 4000 ||
      (command.constraints !== undefined &&
        (typeof command.constraints !== "string" || command.constraints.length > 8000))
    ) {
      return {
        ok: false,
        code: "invalid_input",
        message: "A project, company goal (up to 4,000 characters) and optional constraints (up to 8,000 characters) are required.",
      };
    }

    if (context.principalKind !== "human" && context.principalKind !== "agent") {
      return { ok: false, code: "forbidden", message: "Only an authorized human or AI manager may propose a company plan." };
    }

    const allowed = await this.dependencies.authorization.isAllowed({
      actorPrincipalId: context.principalId,
      organizationId: context.organizationId,
      permission: "workflow.plan",
      resourceId: command.projectId,
    });
    if (!allowed) {
      return { ok: false, code: "forbidden", message: "The principal cannot propose a plan for this project." };
    }

    const project = await this.dependencies.projects.findById(context.organizationId, command.projectId);
    if (!project || project.organizationId !== context.organizationId || project.status !== "active") {
      return { ok: false, code: "project_not_found", message: "The requested active project was not found." };
    }

    const manager = await this.dependencies.workforce.findManagerForPrincipal(
      context.organizationId,
      context.principalId,
    );
    if (!manager || manager.principalId !== context.principalId || manager.status !== "active" ||
      (manager.level !== "executive" && manager.level !== "manager")) {
      return {
        ok: false,
        code: "manager_profile_unavailable",
        message: "The authenticated principal is not mapped to an active executive or manager profile.",
      };
    }

    const workforce = await this.dependencies.workforce.listProfiles(
      context.organizationId,
      command.projectId,
    );
    const matchingManagerProfiles = workforce.filter((profile) =>
      profile.id === manager.id && profile.principalId === context.principalId,
    );
    if (matchingManagerProfiles.length !== 1) {
      return {
        ok: false,
        code: "manager_profile_unavailable",
        message: "The manager profile must appear exactly once in the current workforce directory.",
      };
    }

    let existingTasks: readonly PlanningTaskSnapshot[];
    try {
      existingTasks = await this.dependencies.tasks.listForProject(context.organizationId, project.id);
      if (!Array.isArray(existingTasks) || existingTasks.length > 200 ||
          existingTasks.some(task => !task || typeof task.id !== "string" || typeof task.title !== "string" ||
            typeof task.status !== "string")) {
        throw new Error("The project task context is incomplete or exceeds the 200-task planning limit.");
      }
    } catch {
      return {
        ok: false,
        code: "planning_context_unavailable",
        message: "The current project task context could not be loaded safely. No plan was saved.",
      };
    }

    let modelOutput: unknown;
    try {
      modelOutput = await this.dependencies.model.proposeWorkItems({
        companyGoal: command.goal.trim(),
        constraints: command.constraints?.trim() ?? "",
        project: { id: project.id, key: project.key, name: project.name },
        manager,
        workforce,
        existingTasks: existingTasks.map(task => ({ id: task.id, title: task.title, status: task.status })),
      });
    } catch {
      return {
        ok: false,
        code: "planning_model_unavailable",
        message: "The planning model could not produce a proposal. No plan was saved.",
      };
    }

    if (!isRecord(modelOutput) || !Array.isArray(modelOutput.workItems)) {
      return {
        ok: false,
        code: "invalid_model_output",
        message: "The planning model must return a workItems array. No plan was saved.",
      };
    }

    // Model output cannot choose its own identity, organization, project, or
    // authenticated manager. These fields are constructed from trusted context.
    const planId = this.dependencies.ids.next();
    const validation = validateCompanyWorkPlan({
      id: planId,
      goal: command.goal.trim(),
      proposingManagerProfileId: manager.id,
      workItems: modelOutput.workItems,
    }, workforce);

    if (!validation.ok) {
      return {
        ok: false,
        code: "invalid_model_output",
        message: "The proposed work plan failed workforce, dependency or approval validation.",
        issues: validation.issues,
      };
    }

    const draft: CompanyWorkPlanDraft = {
      id: planId,
      organizationId: context.organizationId,
      projectId: project.id,
      proposedByPrincipalId: context.principalId,
      managerProfileId: manager.id,
      state: "awaiting_ceo_review",
      version: 0,
      decision: null,
      highRiskApprovalRequired: validation.requiresCeoApproval,
      draftTasksCreatedAt: null,
      draftTasksCreatedByPrincipalId: null,
      draftTasksCreatedCount: null,
      plan: validation.plan,
      createdAt: this.dependencies.clock.now(),
    };

    return { ok: true, draft: await this.dependencies.plans.createDraft(draft) };
  }
}
