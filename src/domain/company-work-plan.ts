export type WorkforceRoleLevel = "executive" | "manager" | "specialist";
export type WorkforceProfileStatus = "active" | "inactive" | "suspended";
export type WorkRiskLevel = "low" | "medium" | "high";

export interface WorkforceProfileSnapshot {
  readonly id: string;
  readonly departmentId: string;
  readonly level: WorkforceRoleLevel;
  readonly status: WorkforceProfileStatus;
  readonly capabilities: readonly string[];
}

export interface ProposedCompanyWorkItem {
  readonly id: string;
  readonly title: string;
  readonly departmentId: string;
  readonly accountableManagerProfileId: string;
  readonly assignedSpecialistProfileId: string;
  readonly requiredCapability: string;
  readonly deliverable: string;
  readonly acceptanceCriteria: readonly string[];
  readonly evidenceRequirement: string;
  readonly dependencies: readonly string[];
  readonly riskLevel: WorkRiskLevel;
  readonly requiresCeoApproval: boolean;
}

export interface ProposedCompanyWorkPlan {
  readonly id: string;
  readonly goal: string;
  readonly proposingManagerProfileId: string;
  readonly workItems: readonly ProposedCompanyWorkItem[];
}

export type CompanyWorkPlanIssueCode =
  | "invalid_plan"
  | "duplicate_workforce_profile"
  | "manager_not_available"
  | "department_not_available"
  | "work_item_invalid"
  | "duplicate_work_item"
  | "manager_not_available_for_item"
  | "specialist_not_available"
  | "specialist_capability_missing"
  | "missing_acceptance_criteria"
  | "missing_evidence_requirement"
  | "invalid_dependency"
  | "dependency_cycle"
  | "approval_gate_missing";

export interface CompanyWorkPlanIssue {
  readonly code: CompanyWorkPlanIssueCode;
  readonly path: string;
  readonly message: string;
}

export type CompanyWorkPlanValidation =
  | {
      readonly ok: true;
      readonly plan: ProposedCompanyWorkPlan;
      readonly topologicalOrder: readonly string[];
      readonly requiresCeoApproval: boolean;
    }
  | {
      readonly ok: false;
      readonly issues: readonly CompanyWorkPlanIssue[];
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every(nonBlank);
}

function isRiskLevel(value: unknown): value is WorkRiskLevel {
  return value === "low" || value === "medium" || value === "high";
}

function isRoleLevel(value: unknown): value is WorkforceRoleLevel {
  return value === "executive" || value === "manager" || value === "specialist";
}

function isProfileStatus(value: unknown): value is WorkforceProfileStatus {
  return value === "active" || value === "inactive" || value === "suspended";
}

function profileIsAvailable(
  profile: WorkforceProfileSnapshot | undefined,
  levels: readonly WorkforceRoleLevel[],
): boolean {
  return !!profile && profile.status === "active" && levels.includes(profile.level);
}

function topologicalSort(
  items: readonly ProposedCompanyWorkItem[],
): { readonly order: readonly string[]; readonly cyclic: boolean } {
  const byId = new Map(items.map((item) => [item.id, item]));
  const indegree = new Map(items.map((item) => [item.id, 0]));
  const dependents = new Map(items.map((item) => [item.id, [] as string[]]));

  for (const item of items) {
    for (const dependencyId of item.dependencies) {
      if (!byId.has(dependencyId)) continue;
      indegree.set(item.id, (indegree.get(item.id) ?? 0) + 1);
      dependents.get(dependencyId)?.push(item.id);
    }
  }

  const ready = items.filter((item) => indegree.get(item.id) === 0).map((item) => item.id);
  const order: string[] = [];

  while (ready.length > 0) {
    const current = ready.shift();
    if (!current) continue;
    order.push(current);
    for (const dependentId of dependents.get(current) ?? []) {
      const next = (indegree.get(dependentId) ?? 0) - 1;
      indegree.set(dependentId, next);
      if (next === 0) ready.push(dependentId);
    }
  }

  return { order, cyclic: order.length !== items.length };
}

/**
 * Validates an untrusted manager/model-proposed work plan against the current
 * workforce snapshot. It does not approve, persist, authorize or execute work.
 */
export function validateCompanyWorkPlan(
  candidate: unknown,
  workforce: readonly WorkforceProfileSnapshot[],
): CompanyWorkPlanValidation {
  const issues: CompanyWorkPlanIssue[] = [];
  const addIssue = (code: CompanyWorkPlanIssueCode, path: string, message: string): void => {
    issues.push({ code, path, message });
  };

  if (!isRecord(candidate)) {
    return { ok: false, issues: [{ code: "invalid_plan", path: "$", message: "A work plan object is required." }] };
  }
  if (!Array.isArray(workforce)) {
    return { ok: false, issues: [{ code: "invalid_plan", path: "workforce", message: "A trusted workforce snapshot is required." }] };
  }

  const planId = candidate.id;
  const goal = candidate.goal;
  const proposingManagerProfileId = candidate.proposingManagerProfileId;
  const rawItems = candidate.workItems;

  if (!nonBlank(planId) || !nonBlank(goal) || !nonBlank(proposingManagerProfileId) || !Array.isArray(rawItems) || rawItems.length === 0) {
    addIssue("invalid_plan", "$", "Plan ID, company goal, proposing manager and at least one work item are required.");
  }

  const profiles = new Map<string, WorkforceProfileSnapshot>();
  for (let index = 0; index < workforce.length; index += 1) {
    const profile: unknown = workforce[index];
    if (
      !isRecord(profile) ||
      !nonBlank(profile.id) ||
      !nonBlank(profile.departmentId) ||
      !isRoleLevel(profile.level) ||
      !isProfileStatus(profile.status) ||
      !isStringArray(profile.capabilities)
    ) {
      addIssue("invalid_plan", "workforce[" + index + "]", "Workforce directory contains an invalid profile snapshot.");
      continue;
    }
    if (profiles.has(profile.id)) {
      addIssue("duplicate_workforce_profile", "workforce[" + index + "].id", "Workforce profile IDs must be unique.");
      continue;
    }
    profiles.set(profile.id, profile as unknown as WorkforceProfileSnapshot);
  }

  const activeDepartments = new Set([...profiles.values()].filter((profile) => profile.status === "active").map((profile) => profile.departmentId));

  const proposingManager = profiles.get(String(proposingManagerProfileId ?? ""));
  if (!profileIsAvailable(proposingManager, ["executive", "manager"])) {
    addIssue("manager_not_available", "proposingManagerProfileId", "The proposing manager must be an active executive or manager in the workforce directory.");
  }

  const items: ProposedCompanyWorkItem[] = [];
  const itemIds = new Set<string>();
  let requiresCeoApproval = false;

  if (Array.isArray(rawItems)) {
    for (let index = 0; index < rawItems.length; index += 1) {
      const raw: unknown = rawItems[index];
      const path = "workItems[" + index + "]";
      if (
        !isRecord(raw) ||
        !nonBlank(raw.id) ||
        !nonBlank(raw.title) ||
        !nonBlank(raw.departmentId) ||
        !nonBlank(raw.accountableManagerProfileId) ||
        !nonBlank(raw.assignedSpecialistProfileId) ||
        !nonBlank(raw.requiredCapability) ||
        !nonBlank(raw.deliverable) ||
        !isStringArray(raw.acceptanceCriteria) ||
        typeof raw.evidenceRequirement !== "string" ||
        !isStringArray(raw.dependencies) ||
        !isRiskLevel(raw.riskLevel) ||
        typeof raw.requiresCeoApproval !== "boolean"
      ) {
        addIssue("work_item_invalid", path, "Each work item needs an identity, department, accountable manager, assigned specialist, capability, deliverable, acceptance criteria, evidence requirement, dependencies, risk level and approval flag.");
        continue;
      }

      if (itemIds.has(raw.id)) {
        addIssue("duplicate_work_item", path + ".id", "Work item IDs must be unique within the plan.");
        continue;
      }
      itemIds.add(raw.id);

      if (!activeDepartments.has(raw.departmentId)) {
        addIssue("department_not_available", path + ".departmentId", "Work items must target a department represented by an active workforce profile.");
      }

      if (raw.acceptanceCriteria.length === 0) {
        addIssue("missing_acceptance_criteria", path + ".acceptanceCriteria", "Every work item needs at least one acceptance criterion.");
      }
      if (raw.evidenceRequirement.trim().length === 0) {
        addIssue("missing_evidence_requirement", path + ".evidenceRequirement", "Every work item needs an evidence requirement.");
      }

      const accountableManager = profiles.get(raw.accountableManagerProfileId);
      if (!profileIsAvailable(accountableManager, ["executive", "manager"])) {
        addIssue("manager_not_available_for_item", path + ".accountableManagerProfileId", "The accountable manager must be an active executive or manager.");
      }

      const specialist = profiles.get(raw.assignedSpecialistProfileId);
      if (!specialist || specialist.status !== "active" || specialist.level !== "specialist") {
        addIssue("specialist_not_available", path + ".assignedSpecialistProfileId", "The assigned employee must be an active specialist.");
      } else if (!specialist.capabilities.includes(raw.requiredCapability)) {
        addIssue("specialist_capability_missing", path + ".requiredCapability", "The assigned specialist does not declare the required capability.");
      }

      if (raw.riskLevel === "high" && !raw.requiresCeoApproval) {
        addIssue("approval_gate_missing", path + ".requiresCeoApproval", "High-risk work must pause for explicit CEO approval before execution.");
      }
      if (raw.requiresCeoApproval) requiresCeoApproval = true;

      const dependencies = raw.dependencies as string[];
      if (new Set(dependencies).size !== dependencies.length) {
        addIssue("invalid_dependency", path + ".dependencies", "A work item cannot list the same dependency more than once.");
      }
      if (dependencies.includes(raw.id)) {
        addIssue("invalid_dependency", path + ".dependencies", "A work item cannot depend on itself.");
      }

      items.push({
        id: raw.id,
        title: raw.title,
        departmentId: raw.departmentId,
        accountableManagerProfileId: raw.accountableManagerProfileId,
        assignedSpecialistProfileId: raw.assignedSpecialistProfileId,
        requiredCapability: raw.requiredCapability,
        deliverable: raw.deliverable,
        acceptanceCriteria: [...raw.acceptanceCriteria],
        evidenceRequirement: raw.evidenceRequirement,
        dependencies: [...dependencies],
        riskLevel: raw.riskLevel,
        requiresCeoApproval: raw.requiresCeoApproval,
      });
    }
  }

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    for (const dependencyId of item.dependencies) {
      if (!itemIds.has(dependencyId)) {
        addIssue("invalid_dependency", "workItems[" + index + "].dependencies", "Dependency " + dependencyId + " does not exist in this plan.");
      }
    }
  }

  const graph = topologicalSort(items);
  if (graph.cyclic) {
    addIssue("dependency_cycle", "workItems", "Work item dependencies contain a cycle; the plan cannot be scheduled.");
  }

  if (issues.length === 0) {
    return {
      ok: true,
      plan: {
        id: planId as string,
        goal: goal as string,
        proposingManagerProfileId: proposingManagerProfileId as string,
        workItems: items,
      },
      topologicalOrder: graph.order,
      requiresCeoApproval,
    };
  }

  return { ok: false, issues };
}
