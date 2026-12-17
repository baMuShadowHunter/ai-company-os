export const WORKSPACE_STORAGE_KEY = "company-os.local.v1";

export interface ProjectRecord {
  id: string; name: string; key: string; type?: string; status?: string;
  description?: string; owner?: string; managerProfileId?: string; createdAt?: string;
  [key: string]: unknown;
}
export interface TaskRecord {
  id: string; title: string; projectId: string; department?: string; assignee?: string;
  priority?: string; dueDate?: string; description?: string; status?: string;
  executionReadiness?: string; deliverable?: string; acceptanceCriteria?: string[];
  evidenceRequired?: string; accountableManagerProfileId?: string; createdAt?: string;
  [key: string]: unknown;
}
export interface PersonRecord {
  id: string; name: string; title?: string; department?: string; kind?: string;
  responsibility?: string; status?: string; roleLevel?: string; capabilities?: string[];
  mission?: string; expertise?: string; competencyLimits?: string; deliverables?: string;
  qualityStandards?: string; decisionRights?: string; successMeasures?: string;
  reportsTo?: string; [key: string]: unknown;
}
export interface WorkspaceState {
  /** Stable identity for this browser workspace; preserved in backups for safe migration provenance. */
  workspaceId: string;
  projects: ProjectRecord[];
  tasks: TaskRecord[];
  people: PersonRecord[];
  decisions: Array<Record<string, unknown>>;
  plans: Array<Record<string, unknown>>;
}

export interface WorkspaceRecordCounts {
  projects: number;
  tasks: number;
  people: number;
  decisions: number;
  plans: number;
}
export function summarizeWorkspace(state: WorkspaceState): WorkspaceRecordCounts {
  return {
    projects: state.projects.length,
    tasks: state.tasks.length,
    people: state.people.length,
    decisions: state.decisions.length,
    plans: state.plans.length,
  };
}

/** Browser-only writes are permitted in local development for UI work and automated tests only. */
export function canUseBrowserOnlyWorkspace(isDevelopment: boolean): boolean {
  return isDevelopment;
}

export interface StorageRecovery {
  kind: "unavailable" | "malformed-json" | "invalid-shape" | "invalid-collection";
  raw: string | null;
  message: string;
}
export interface WorkspaceRead {
  state: WorkspaceState;
  recovery: StorageRecovery | null;
}

export const DEFAULT_PEOPLE: PersonRecord[] = [
  { id: "role-ceo", name: "Founder / CEO", title: "Chief Executive Officer", department: "Leadership", kind: "Human", responsibility: "Sets company direction, priorities and final approvals.", status: "Owner", roleLevel: "executive", capabilities: [] },
  { id: "role-cto", name: "CTO", title: "Chief Technology Officer", department: "Technology", kind: "AI role", responsibility: "Owns technical direction, architecture and engineering quality.", status: "Planned", roleLevel: "manager", capabilities: [] },
  { id: "role-cfo", name: "CFO", title: "Chief Financial Officer", department: "Finance", kind: "AI role", responsibility: "Supports budgets, costs, forecasts and financial reporting.", status: "Planned", roleLevel: "manager", capabilities: [] },
  { id: "role-coo", name: "COO", title: "Chief Operating Officer", department: "Operations", kind: "AI role", responsibility: "Coordinates company operations, processes and delivery.", status: "Planned", roleLevel: "manager", capabilities: [] },
  { id: "role-cmo", name: "CMO", title: "Chief Marketing Officer", department: "Marketing", kind: "AI role", responsibility: "Owns positioning, campaigns, content and growth strategy.", status: "Planned", roleLevel: "manager", capabilities: [] },
  { id: "role-product", name: "Product Manager", title: "Product & Research Manager", department: "Product", kind: "AI role", responsibility: "Turns ideas and feedback into validated product plans.", status: "Planned", roleLevel: "manager", capabilities: [] },
  { id: "role-engineering", name: "Engineering Specialist", title: "Software Engineer", department: "Technology", kind: "AI role", responsibility: "Implements, tests and maintains software deliverables.", status: "Planned", roleLevel: "specialist", capabilities: [] },
  { id: "role-design", name: "Design Specialist", title: "Product / Visual Designer", department: "Design", kind: "AI role", responsibility: "Creates user flows, interfaces and visual assets.", status: "Planned", roleLevel: "specialist", capabilities: [] },
  { id: "role-content", name: "Content & Editing Specialist", title: "Content / Media Editor", department: "Content & Media", kind: "AI role", responsibility: "Produces and edits written, image, audio and video assets.", status: "Planned", roleLevel: "specialist", capabilities: [] },
  { id: "role-research", name: "Research Analyst", title: "Research & Analysis", department: "Research", kind: "AI role", responsibility: "Finds sources, compares options and prepares evidence-backed reports.", status: "Planned", roleLevel: "specialist", capabilities: [] },
];

export function createWorkspaceId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "workspace-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + "-" + Math.random().toString(36).slice(2);
}
function emptyState(): WorkspaceState {
  return { workspaceId: createWorkspaceId(), projects: [], tasks: [], people: DEFAULT_PEOPLE, decisions: [], plans: [] };
}
function recovery(kind: StorageRecovery["kind"], raw: string | null, message: string): WorkspaceRead {
  return { state: emptyState(), recovery: { kind, raw, message } };
}
export function readWorkspace(storage: Pick<Storage, "getItem"> & Partial<Pick<Storage, "setItem">>): WorkspaceRead {
  let raw: string | null;
  try {
    raw = storage.getItem(WORKSPACE_STORAGE_KEY);
  } catch (error) {
    return recovery("unavailable", null, error instanceof Error ? error.message : "Browser storage could not be read.");
  }
  if (raw === null) {
    const state = emptyState();
    try { storage.setItem?.(WORKSPACE_STORAGE_KEY, JSON.stringify(state)); } catch { /* Keep the in-memory workspace usable when browser storage is unavailable for writes. */ }
    return { state, recovery: null };
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    return recovery("malformed-json", raw, error instanceof Error ? error.message : "Saved workspace data is not valid JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return recovery("invalid-shape", raw, "Saved workspace data must be an object.");
  }
  const data = value as Record<string, unknown>;
  for (const key of ["projects", "tasks", "people", "decisions", "plans"]) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      return recovery("invalid-collection", raw, 'The "' + key + '" collection is not a valid array.');
    }
  }
  const workspaceId = typeof data.workspaceId === "string" && data.workspaceId.trim() ? data.workspaceId : createWorkspaceId();
  const state: WorkspaceState = {
      workspaceId,
      projects: (data.projects as ProjectRecord[] | undefined) ?? [],
      tasks: (data.tasks as TaskRecord[] | undefined) ?? [],
      people: (data.people as PersonRecord[] | undefined)?.length ? data.people as PersonRecord[] : DEFAULT_PEOPLE,
      decisions: (data.decisions as Array<Record<string, unknown>> | undefined) ?? [],
      plans: (data.plans as Array<Record<string, unknown>> | undefined) ?? [],
    };
  if (data.workspaceId !== workspaceId) {
    try { storage.setItem?.(WORKSPACE_STORAGE_KEY, JSON.stringify(state)); } catch { /* Do not discard readable legacy data if metadata persistence fails. */ }
  }
  return { state, recovery: null };
}
export function validateBackup(value: unknown): WorkspaceState {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("This is not a supported Company OS backup.");
  const backup = value as Record<string, unknown>;
  if (backup.format !== "company-os-backup-v1" || !backup.data || typeof backup.data !== "object" || Array.isArray(backup.data)) {
    throw new Error("This is not a supported Company OS backup.");
  }
  const data = backup.data as Record<string, unknown>;
  for (const key of ["projects", "tasks", "people"]) {
    if (!Array.isArray(data[key])) throw new Error("Backup is missing the " + key + " collection.");
  }
  for (const key of ["decisions", "plans"]) {
    if (data[key] !== undefined && !Array.isArray(data[key])) throw new Error("The " + key + " collection is invalid.");
  }
  const requirements: Record<string, string[]> = {
    projects: ["id", "name", "key"], tasks: ["id", "title", "projectId"],
    people: ["id", "name"], decisions: ["id", "title"], plans: ["id", "title"],
  };
  for (const [key, fields] of Object.entries(requirements)) {
    const rows = (data[key] as unknown[] | undefined) ?? [];
    rows.forEach((row, index) => {
      if (!row || typeof row !== "object" || Array.isArray(row) ||
          fields.some((field) => typeof (row as Record<string, unknown>)[field] !== "string" ||
            !(row as Record<string, string>)[field].trim())) {
        throw new Error("Invalid " + key + " record at row " + (index + 1) + ".");
      }
    });
  }
  return {
    workspaceId: typeof data.workspaceId === "string" && data.workspaceId.trim() ? data.workspaceId : createWorkspaceId(),
    projects: data.projects as ProjectRecord[],
    tasks: data.tasks as TaskRecord[],
    people: data.people as PersonRecord[],
    decisions: (data.decisions as Array<Record<string, unknown>> | undefined) ?? [],
    plans: (data.plans as Array<Record<string, unknown>> | undefined) ?? [],
  };
}
export function backupEnvelope(state: WorkspaceState): string {
  return JSON.stringify({ format: "company-os-backup-v1", exportedAt: new Date().toISOString(), data: state }, null, 2);
}
