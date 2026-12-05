import type { WorkspaceState } from "./workspace.ts";

export type ProjectMatchStatus = "candidate_create" | "candidate_match_review" | "ambiguous_match" | "duplicate_local_key" | "unsupported_status";
export interface CloudProjectIdentity { id: string; key: string; name: string; status: string; version: number; }
export interface CloudTaskIdentity { id: string; projectId: string; title: string; state: string; version: number; }
export interface ProjectMigrationItem {
  localProjectId: string; localKey: string; localName: string; localStatus: string; cloudStatusMapping: "direct" | "requires_review"; status: ProjectMatchStatus;
  candidateCloudProjectIds: string[]; candidateCloudProjectVersions: Array<{ id: string; version: number }>; reason: string;
}
export interface TaskMigrationItem {
  localTaskId: string; localTitle: string; status: "blocked_unmapped_project" | "manual_identity_review";
  candidateCloudProjectIds: string[]; reason: string;
}
export interface MigrationPreview {
  workspaceId: string; generatedAt: string;
  sourceCounts: { projects: number; tasks: number; people: number; decisions: number; plans: number };
  cloudCounts: { projects: number; tasks: number };
  cloudVersions: { projects: Array<{ id: string; version: number }>; tasks: Array<{ id: string; version: number }> };
  projects: ProjectMigrationItem[]; tasks: TaskMigrationItem[];
  summary: { candidateCreate: number; candidateMatchReview: number; ambiguous: number; blockedTasks: number; manualTaskReview: number; localOnly: number };
  writesEnabled: false;
}

/** Read-only classification. Similarity never authorizes a merge or a cloud write. */
export function buildMigrationPreview(
  local: WorkspaceState,
  cloud: { projects: CloudProjectIdentity[]; tasks: CloudTaskIdentity[] },
  generatedAt = new Date().toISOString(),
): MigrationPreview {
  for (const [kind, records] of [["project", cloud.projects], ["task", cloud.tasks]] as const) {
    for (const record of records) {
      if (!Number.isSafeInteger(record.version) || record.version < 0) throw new TypeError(`Cloud ${kind} ${record.id} is missing a valid version. Refresh the inventory; migration preview cannot proceed without version evidence.`);
    }
  }
  const cloudByKey = new Map<string, CloudProjectIdentity[]>();
  for (const item of cloud.projects) {
    const key = normalize(item.key);
    if (key) cloudByKey.set(key, [...(cloudByKey.get(key) ?? []), item]);
  }
  const localKeyCounts = new Map<string, number>();
  for (const item of local.projects) {
    const key = normalize(item.key);
    if (key) localKeyCounts.set(key, (localKeyCounts.get(key) ?? 0) + 1);
  }
  const projects = local.projects.map((item): ProjectMigrationItem => {
    const key = normalize(item.key);
    const candidates = key ? cloudByKey.get(key) ?? [] : [];
    const ids = candidates.map(candidate => candidate.id);
    if (key && (localKeyCounts.get(key) ?? 0) > 1) return {
      localProjectId: item.id, localKey: item.key, localName: item.name, localStatus: item.status ?? "planning", cloudStatusMapping: (item.status ?? "planning") === "active" ? "direct" : "requires_review", status: "duplicate_local_key",
      candidateCloudProjectIds: ids, candidateCloudProjectVersions: candidates.map(candidate => ({ id: candidate.id, version: candidate.version })), reason: "Multiple local projects share this key. Resolve local identity before migration.",
    };
    if (candidates.length > 1) return {
      localProjectId: item.id, localKey: item.key, localName: item.name, localStatus: item.status ?? "planning", cloudStatusMapping: (item.status ?? "planning") === "active" ? "direct" : "requires_review", status: "ambiguous_match",
      candidateCloudProjectIds: ids, candidateCloudProjectVersions: candidates.map(candidate => ({ id: candidate.id, version: candidate.version })), reason: "Multiple cloud projects share this key. Human selection is required.",
    };
    if (candidates.length === 1) return {
      localProjectId: item.id, localKey: item.key, localName: item.name, localStatus: item.status ?? "planning", cloudStatusMapping: (item.status ?? "planning") === "active" ? "direct" : "requires_review", status: "candidate_match_review",
      candidateCloudProjectIds: ids,
      candidateCloudProjectVersions: candidates.map(candidate => ({ id: candidate.id, version: candidate.version })),
      reason: normalize(candidates[0].name) === normalize(item.name)
        ? "Project key matches. Verify ownership and content; no merge is automatic."
        : "Project key matches but names differ. Verify identity; no cloud record will be overwritten.",
    };
    const status = normalize(item.status ?? "planning");
    if (status && !["planning", "active", "paused", "completed"].includes(status)) return {
      localProjectId: item.id, localKey: item.key, localName: item.name, localStatus: item.status ?? "planning", cloudStatusMapping: (item.status ?? "planning") === "active" ? "direct" : "requires_review", status: "unsupported_status",
      candidateCloudProjectIds: [], candidateCloudProjectVersions: [], reason: "No verified mapping exists for this local status. Keep this record local pending review.",
    };
    return {
      localProjectId: item.id, localKey: item.key, localName: item.name, localStatus: item.status ?? "planning", cloudStatusMapping: (item.status ?? "planning") === "active" ? "direct" : "requires_review", status: "candidate_create",
      candidateCloudProjectIds: [], candidateCloudProjectVersions: [], reason: (item.status ?? "planning") === "active"
        ? "No cloud project has this key. Cloud creation defaults to active; this status maps directly. Ownership still requires review."
        : `No cloud project has this key. Cloud creation defaults to active, so local status “${item.status ?? "planning"}” requires an explicit status decision. Do not create until reviewed.`,
    };
  });
  const projectByLocalId = new Map(projects.map(item => [item.localProjectId, item]));
  const tasks = local.tasks.map((task): TaskMigrationItem => {
    const parent = projectByLocalId.get(task.projectId);
    const blocked = !parent || ["ambiguous_match", "duplicate_local_key", "unsupported_status"].includes(parent.status);
    return {
      localTaskId: task.id, localTitle: task.title,
      status: blocked ? "blocked_unmapped_project" : "manual_identity_review",
      candidateCloudProjectIds: parent?.candidateCloudProjectIds ?? [],
      reason: blocked
        ? "Parent project has no unambiguous migration candidate. Task migration is blocked."
        : "No durable source-to-cloud task identity exists. Title similarity is insufficient; server idempotency is required.",
    };
  });
  const summary = {
    candidateCreate: projects.filter(item => item.status === "candidate_create").length,
    candidateMatchReview: projects.filter(item => item.status === "candidate_match_review").length,
    ambiguous: projects.filter(item => item.status === "ambiguous_match" || item.status === "duplicate_local_key").length,
    blockedTasks: tasks.filter(item => item.status === "blocked_unmapped_project").length,
    manualTaskReview: tasks.filter(item => item.status === "manual_identity_review").length,
    localOnly: projects.filter(item => item.status === "unsupported_status").length,
  };
  return {
    workspaceId: local.workspaceId, generatedAt,
    sourceCounts: { projects: local.projects.length, tasks: local.tasks.length, people: local.people.length, decisions: local.decisions.length, plans: local.plans.length },
    cloudCounts: { projects: cloud.projects.length, tasks: cloud.tasks.length },
    cloudVersions: { projects: cloud.projects.map(({ id, version }) => ({ id, version })), tasks: cloud.tasks.map(({ id, version }) => ({ id, version })) },
    projects, tasks, summary, writesEnabled: false,
  };
}
function normalize(value: string): string { return value.trim().toLocaleLowerCase("en-US"); }
