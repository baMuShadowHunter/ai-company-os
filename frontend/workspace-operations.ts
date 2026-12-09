import type { PersonRecord, TaskRecord } from "./workspace.ts";

export interface TaskStatusDecision {
  allowed: boolean;
  reason?: string;
}
export function hasCompleteTaskContract(task: TaskRecord): boolean {
  return Boolean(String(task.deliverable || "").trim() &&
    Array.isArray(task.acceptanceCriteria) && task.acceptanceCriteria.some((item) => String(item).trim()) &&
    String(task.evidenceRequired || "").trim());
}
export function canTransitionLocalTask(task: TaskRecord, nextStatus: string): TaskStatusDecision {
  if (task.status === "done") return { allowed: false, reason: "Completed tasks cannot be reopened from this local workspace." };
  if (nextStatus === "in_progress" && !hasCompleteTaskContract(task)) {
    return { allowed: false, reason: "This task cannot start until its deliverable, acceptance criteria and evidence requirement are complete." };
  }
  if (nextStatus === "review" || nextStatus === "done") {
    return { allowed: false, reason: "Evidence submission and independent review are not connected yet. This workspace cannot mark a task as reviewed or complete." };
  }
  if (!["todo", "in_progress", "blocked"].includes(nextStatus)) {
    return { allowed: false, reason: "That task status is not supported." };
  }
  return { allowed: true };
}
export function isManagerProfile(person: PersonRecord): boolean {
  return person.roleLevel === "executive" || person.roleLevel === "manager";
}
export function hasReportingCycle(person: PersonRecord, people: PersonRecord[]): boolean {
  let cursor = String(person.reportsTo || "");
  const seen = new Set<string>();
  while (cursor) {
    if (cursor === person.id || seen.has(cursor)) return true;
    seen.add(cursor);
    cursor = String(people.find((item) => item.id === cursor)?.reportsTo || "");
  }
  return false;
}
export interface PlanningBrief {
  id: string;
  instruction: string;
  projectId: string;
  managerId: string;
  proposedTasks: string[];
}
export function createTaskDraftsFromPlan(
  plan: PlanningBrief,
  manager: PersonRecord,
  nextId: () => string = () => globalThis.crypto.randomUUID(),
  now: () => string = () => new Date().toISOString(),
): TaskRecord[] {
  return plan.proposedTasks.map((title) => ({
    id: nextId(), title, projectId: plan.projectId,
    department: manager.department || "Unassigned", assignee: "", priority: "medium",
    dueDate: "", description: plan.instruction, accountableManagerProfileId: manager.id,
    deliverable: "", acceptanceCriteria: [], evidenceRequired: "", status: "todo",
    executionReadiness: "needs_contract", createdAt: now(),
  }));
}
