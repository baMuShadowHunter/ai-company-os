/// <reference types="vite/client" />
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  backupEnvelope, canUseBrowserOnlyWorkspace, readWorkspace, validateBackup, WORKSPACE_STORAGE_KEY,
  type PersonRecord, type ProjectRecord, type TaskRecord, type WorkspaceState,
} from "./workspace";
import { canTransitionLocalTask, createTaskDraftsFromPlan, hasReportingCycle, isManagerProfile } from "./workspace-operations";
import { PersonalPlanner } from "./PersonalPlanner";
import { FounderApprovalInbox } from "./FounderApprovalInbox";

type View = "overview" | "today" | "planner" | "projects" | "tasks" | "workforce" | "decisions" | "plans";
type FormKind = "project" | "task" | "person" | "decision" | "plan";
type DecisionRecord = { id: string; title: string; context: string; recommendation: string; status: string; outcome: string; createdAt: string };
type PlanRecord = { id: string; title: string; instruction: string; objective: string; projectId: string; managerId: string; proposedTasks: string[]; evidence: string; constraints: string; risks: string; status: string; createdAt: string };
type CloudWorkspaceDocument = { state: WorkspaceState; version: number; updatedAt: string | null };
type CloudWorkspaceResponse = { document: CloudWorkspaceDocument | null; version: number };
type CloudWorkspaceStatus = "checking" | "needs-import" | "linked" | "conflict" | "unavailable";
type CloudWorkspaceState = {
  status: CloudWorkspaceStatus;
  version: number;
  document: CloudWorkspaceDocument | null;
  reason?: string;
};
async function requestCloudWorkspace(): Promise<CloudWorkspaceResponse> {
  const response = await fetch("/api/v1/workspace", { cache: "no-store", credentials: "same-origin" });
  const body = await response.json().catch(() => null) as { document?: CloudWorkspaceDocument | null; version?: number; error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    throw new Error(body?.error?.code || body?.error?.message || ("Workspace API returned HTTP " + response.status + "."));
  }
  if (!body || typeof body.version !== "number" || (body.document !== null && !body.document)) {
    throw new Error("Workspace API returned an invalid response.");
  }
  return { document: body.document ?? null, version: body.version };
}
async function writeCloudWorkspace(expectedVersion: number, state: WorkspaceState): Promise<CloudWorkspaceDocument> {
  const response = await fetch("/api/v1/workspace", {
    method: "PUT",
    cache: "no-store",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ expectedVersion, state }),
  });
  const body = await response.json().catch(() => null) as { document?: CloudWorkspaceDocument; error?: { code?: string; message?: string }; currentVersion?: number } | null;
  if (!response.ok) {
    const error = new Error(body?.error?.code || body?.error?.message || ("Workspace API returned HTTP " + response.status + "."));
    if (response.status === 409) (error as Error & { currentVersion?: number }).currentVersion = body?.currentVersion;
    throw error;
  }
  if (!body?.document || typeof body.document.version !== "number") {
    throw new Error("Workspace API did not return the saved document.");
  }
  return body.document;
}

const NAV: Array<{ id: View; label: string; icon: string }> = [
  { id: "overview", label: "Overview", icon: "⌂" }, { id: "today", label: "Today", icon: "◷" },
  { id: "planner", label: "Personal Planner", icon: "▤" },
  { id: "projects", label: "Projects", icon: "▦" }, { id: "tasks", label: "Tasks", icon: "☷" },
  { id: "workforce", label: "AI Workforce", icon: "♙" }, { id: "decisions", label: "CEO Decisions", icon: "◇" },
  { id: "plans", label: "Plans & Reviews", icon: "◎" },
];
const todayKey = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};
const uid = () => globalThis.crypto?.randomUUID?.() ?? "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
const text = (value: unknown, fallback = "—") => typeof value === "string" && value.trim() ? value : fallback;
const statusName = (value: unknown) => text(value, "Not set").replaceAll("_", " ");
function download(name: string, contents: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function readInitial() {
  try { return readWorkspace(window.localStorage); }
  catch (error) { return readWorkspace({ getItem() { throw error; } }); }
}

export default function App() {
  const [view, setView] = useState<View>("overview");
  const [workspace, setWorkspace] = useState(() => readInitial());
  const workspaceStateRef = useRef(workspace.state);
  const initialRecoveryRef = useRef(workspace.recovery !== null);
  const [cloud, setCloud] = useState<CloudWorkspaceState>({ status: "checking", version: 0, document: null });
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    void requestCloudWorkspace()
      .then((result) => {
        if (!active) return;
        if (!result.document) {
          setCloud({ status: "needs-import", version: 0, document: null });
          return;
        }
        const localState = workspaceStateRef.current;
        const cloudDocument = result.document;
        if (!initialRecoveryRef.current && JSON.stringify(localState) === JSON.stringify(cloudDocument.state)) {
          try { window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(cloudDocument.state)); } catch { /* Cloud remains canonical even if the local cache cannot be refreshed. */ }
          setWorkspace({ state: cloudDocument.state, recovery: null });
          setCloud({ status: "linked", version: cloudDocument.version, document: cloudDocument });
        } else {
          setCloud({ status: "conflict", version: cloudDocument.version, document: cloudDocument });
        }
      })
      .catch((error) => {
        if (active) setCloud({
          status: "unavailable",
          version: 0,
          document: null,
          reason: error instanceof Error ? error.message : "Cloud workspace is not available.",
        });
      });
    return () => { active = false; };
  }, []);

  const [restorePreview, setRestorePreview] = useState<{ fileName: string; state: WorkspaceState } | null>(null);
  const [formKind, setFormKind] = useState<FormKind | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskProjectFilter, setTaskProjectFilter] = useState("all");
  const [taskStatusFilter, setTaskStatusFilter] = useState("all");
  const [peopleSearch, setPeopleSearch] = useState("");
  const importRef = useRef<HTMLInputElement>(null);
  const state = workspace.state;
  const today = todayKey();
  const editingProject = state.projects.find((item) => item.id === editingId);
  const editingTask = state.tasks.find((item) => item.id === editingId);
  const editingPerson = state.people.find((item) => item.id === editingId);
  const openTasks = state.tasks.filter((task) => task.status !== "done");
  const overdue = openTasks.filter((task) => !!task.dueDate && task.dueDate < today);
  const dueToday = openTasks.filter((task) => task.dueDate === today);
  const blocked = openTasks.filter((task) => task.status === "blocked");
  const unassigned = openTasks.filter((task) => !task.assignee);
  const activeProjects = state.projects.filter((project) => project.status === "active");
  const sortedTasks = useMemo(() => [...state.tasks].sort((a, b) =>
    (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31")), [state.tasks]);
  const heading = NAV.find((item) => item.id === view)?.label ?? "Overview";
  const projectById = (id: string) => state.projects.find((project) => project.id === id);
  const projectName = (id: string) => projectById(id)?.name ?? "No project";
  const filteredProjects = useMemo(() => state.projects.filter((project) => {
    const query = projectSearch.trim().toLowerCase();
    const matchesQuery = !query || [project.name, project.key, project.description].some((value) => String(value ?? "").toLowerCase().includes(query));
    return matchesQuery && (projectStatusFilter === "all" || project.status === projectStatusFilter);
  }), [state.projects, projectSearch, projectStatusFilter]);
  const filteredTasks = useMemo(() => sortedTasks.filter((task) => {
    const query = taskSearch.trim().toLowerCase();
    const matchesQuery = !query || [task.title, task.description, task.deliverable, state.projects.find((project) => project.id === task.projectId)?.name]
      .some((value) => String(value ?? "").toLowerCase().includes(query));
    return matchesQuery && (taskProjectFilter === "all" || task.projectId === taskProjectFilter) &&
      (taskStatusFilter === "all" || task.status === taskStatusFilter);
  }), [sortedTasks, taskSearch, taskProjectFilter, taskStatusFilter, state.projects]);
  const filteredPeople = useMemo(() => state.people.filter((person) => {
    const query = peopleSearch.trim().toLowerCase();
    return !query || [person.name, person.title, person.department, person.responsibility, ...(person.capabilities ?? [])]
      .some((value) => String(value ?? "").toLowerCase().includes(query));
  }), [state.people, peopleSearch]);


  const save = async (next: WorkspaceState): Promise<boolean> => {
    if (workspace.recovery) { setNotice("Storage recovery is active. Import a valid backup or explicitly reset this browser workspace before editing."); return false; }
    if (!next.workspaceId) { setNotice("Workspace source identity is missing. Reload before saving."); return false; }

    if (cloud.status !== "linked" && !canUseBrowserOnlyWorkspace(import.meta.env.DEV)) {
      const reason = cloud.status === "checking"
        ? "The private database connection is still being checked. No record was saved."
        : cloud.status === "needs-import"
          ? "Upload or restore your existing browser workspace to the private database before editing records."
          : cloud.status === "conflict"
            ? "Resolve the browser/cloud conflict before editing. Neither copy has been replaced."
            : "The private database is unavailable. Production editing is blocked until the database connection is restored.";
      setNotice(reason);
      return false;
    }

    // Development mode keeps a clearly-labelled browser-only path for UI work
    // and automated tests. Production writes must go to PostgreSQL first.
    if (cloud.status !== "linked") {
      try {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        setNotice("Could not save a development recovery copy in this browser. " + (error instanceof Error ? error.message : ""));
        return false;
      }
      workspaceStateRef.current = next;
      setWorkspace({ state: next, recovery: null });
      setNotice("Development-only browser save. This change is not stored in the shared database.");
      return true;
    }

    const previousState = workspaceStateRef.current;
    try {
      const saved = await writeCloudWorkspace(cloud.version, next);
      if (workspaceStateRef.current !== previousState) {
        setCloud({ status: "conflict", version: saved.version, document: saved });
        setNotice("Another workspace update completed while this save was pending. Review the latest database copy before retrying.");
        return false;
      }

      workspaceStateRef.current = saved.state;
      let cacheUpdated = true;
      try {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(saved.state));
      } catch {
        cacheUpdated = false;
      }
      setWorkspace({ state: saved.state, recovery: null });
      setCloud({ status: "linked", version: saved.version, document: saved });
      setNotice(cacheUpdated
        ? "Saved to the private database and cached in this browser."
        : "Saved to the private database. The browser cache could not be refreshed; the database remains canonical.");
      return true;
    } catch (error) {
      const isVersionConflict = error instanceof Error && "currentVersion" in error;
      try {
        const latest = await requestCloudWorkspace();
        if (
          latest.document &&
          JSON.stringify(latest.document.state) === JSON.stringify(next) &&
          workspaceStateRef.current === previousState
        ) {
          workspaceStateRef.current = latest.document.state;
          try { window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(latest.document.state)); } catch { /* The database is canonical. */ }
          setWorkspace({ state: latest.document.state, recovery: null });
          setCloud({ status: "linked", version: latest.version, document: latest.document });
          setNotice("The database already contains this exact change; the save is confirmed.");
          return true;
        }
        if (latest.document) {
          setCloud({ status: "conflict", version: latest.version, document: latest.document });
          setNotice(isVersionConflict
            ? "The database version changed before this save. No overwrite was made; review the cloud copy and retry."
            : "The database did not confirm this change. Review the current cloud copy before retrying.");
        } else if (isVersionConflict) {
          setCloud({ status: "needs-import", version: 0, document: null });
          setNotice("The database workspace is empty. Review the browser data and explicitly upload it before editing.");
        } else {
          setCloud({ status: "unavailable", version: cloud.version, document: cloud.document, reason: error instanceof Error ? error.message : "Cloud update failed." });
          setNotice("The database did not confirm this save. No local-only save was accepted; check the connection and retry.");
        }
      } catch {
        setCloud({ status: "unavailable", version: cloud.version, document: cloud.document, reason: error instanceof Error ? error.message : "Cloud update could not be confirmed." });
        setNotice("The database did not confirm this save. No local-only save was accepted; check the connection and retry.");
      }
      return false;
    }
  };

  const refreshCloud = async () => {
    setCloud((current) => ({ ...current, status: "checking", reason: undefined }));
    try {
      const result = await requestCloudWorkspace();
      if (!result.document) {
        setCloud({ status: "needs-import", version: 0, document: null });
        return;
      }
      if (!workspace.recovery && JSON.stringify(workspaceStateRef.current) === JSON.stringify(result.document.state)) {
        try { window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(result.document.state)); } catch { /* Keep the verified cloud copy available in memory. */ }
        setWorkspace({ state: result.document.state, recovery: null });
        setCloud({ status: "linked", version: result.document.version, document: result.document });
      } else {
        setCloud({ status: "conflict", version: result.document.version, document: result.document });
      }
    } catch (error) {
      setCloud({ status: "unavailable", version: cloud.version, document: cloud.document, reason: error instanceof Error ? error.message : "Cloud workspace is not available." });
    }
  };

  const importBrowserWorkspaceToCloud = async () => {
    if (workspace.recovery) { setNotice("Resolve browser storage recovery before importing this workspace."); return; }
    if (cloud.status !== "needs-import") return;
    const counts = [state.projects.length, state.tasks.length, state.people.length, state.decisions.length, state.plans.length];
    if (!window.confirm("Upload this browser workspace to the private Founder database? This will preserve " +
      counts[0] + " projects, " + counts[1] + " tasks, " + counts[2] + " workforce profiles, " +
      counts[3] + " decisions and " + counts[4] + " plans. A safety backup will be downloaded first.")) return;
    download("company-os-pre-cloud-import-" + today + ".json", backupEnvelope(state));
    const importSnapshot = state;
    try {
      const saved = await writeCloudWorkspace(0, importSnapshot);
      if (workspaceStateRef.current !== importSnapshot) {
        setCloud({ status: "conflict", version: saved.version, document: saved });
        setNotice("The uploaded snapshot is saved in the cloud, but this browser changed during upload. The newer local edits are preserved; review both copies before syncing.");
        return;
      }
      setCloud({ status: "linked", version: saved.version, document: saved });
      setNotice("Browser workspace uploaded to the private cloud. Existing IDs and unrecognized record fields were preserved.");
    } catch (error) {
      if (error instanceof Error && "currentVersion" in error) {
        await refreshCloud();
        setNotice("A cloud workspace was created on another device. Nothing was uploaded; review both copies before choosing.");
      } else {
        setCloud({ status: "unavailable", version: 0, document: null, reason: error instanceof Error ? error.message : "Cloud import failed." });
        setNotice("Cloud import did not complete. Your browser workspace and downloaded backup are preserved.");
      }
    }
  };

  const useCloudWorkspace = () => {
    if (!cloud.document || cloud.status !== "conflict") return;
    if (!window.confirm("Use the cloud workspace on this browser? A backup of this browser's current workspace will be downloaded first. The local version will be replaced in this browser, not deleted from the cloud.")) return;
    download("company-os-local-before-cloud-switch-" + today + ".json", backupEnvelope(state));
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(cloud.document.state));
      workspaceStateRef.current = cloud.document.state;
      setWorkspace({ state: cloud.document.state, recovery: null });
      setCloud({ status: "linked", version: cloud.document.version, document: cloud.document });
      setNotice("This browser is now using the cloud workspace. Your previous browser copy was downloaded as a backup.");
    } catch (error) {
      setNotice("Could not switch this browser to the cloud workspace. The previous data remains available. " + (error instanceof Error ? error.message : ""));
    }
  };

  const replaceCloudWithBrowserWorkspace = async () => {
    if (!cloud.document || cloud.status !== "conflict" || workspace.recovery) return;
    if (!window.confirm("Replace the current cloud workspace with this browser's copy? The cloud copy will be downloaded as a backup first. This replaces all five cloud collections.")) return;
    download("company-os-cloud-before-local-replacement-" + today + ".json", backupEnvelope(cloud.document.state));
    const browserSnapshot = state;
    try {
      const saved = await writeCloudWorkspace(cloud.version, browserSnapshot);
      if (workspaceStateRef.current !== browserSnapshot) {
        setCloud({ status: "conflict", version: saved.version, document: saved });
        setNotice("The selected browser snapshot reached the cloud, but a newer local edit remains. Review the two copies before syncing.");
        return;
      }
      setCloud({ status: "linked", version: saved.version, document: saved });
      setNotice("The cloud workspace was updated from this browser's copy. The previous cloud snapshot was downloaded.");
    } catch (error) {
      if (error instanceof Error && "currentVersion" in error) {
        await refreshCloud();
        setNotice("The cloud changed again before replacement. No overwrite occurred; review the latest cloud version.");
      } else {
        setCloud({ status: "unavailable", version: cloud.version, document: cloud.document, reason: error instanceof Error ? error.message : "Cloud replacement failed." });
        setNotice("Cloud replacement failed. Both the browser and downloaded cloud backup remain available.");
      }
    }
  };

  const openForm = (kind: FormKind, id: string | null = null) => {
    setEditingId(id); setFormKind(kind); setNotice("");
  };
  const closeForm = () => { setFormKind(null); setEditingId(null); };

  const saveProject = async (project: ProjectRecord) => {
    if (state.projects.some((item) => item.key === project.key && item.id !== project.id)) {
      setNotice("That project key already exists. Choose another."); return;
    }
    const nextProjects = editingId
      ? state.projects.map((item) => item.id === editingId ? { ...item, ...project } : item)
      : [project, ...state.projects];
    if (await save({ ...state, projects: nextProjects })) closeForm();
  };
  const saveTask = async (task: TaskRecord) => {
    if (!projectById(task.projectId)) { setNotice("Choose an existing project for this task."); return; }
    const nextTasks = editingId
      ? state.tasks.map((item) => item.id === editingId ? { ...item, ...task } : item)
      : [task, ...state.tasks];
    if (await save({ ...state, tasks: nextTasks })) closeForm();
  };
  const changeTaskStatus = async (taskId: string, nextStatus: string) => {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    const decision = canTransitionLocalTask(task, nextStatus);
    if (!decision.allowed) { setNotice(decision.reason ?? "This task status change is not allowed."); return; }
    await save({ ...state, tasks: state.tasks.map((item) => item.id === taskId ? { ...item, status: nextStatus } : item) });
  };
  const savePerson = async (person: PersonRecord) => {
    if (hasReportingCycle(person, state.people)) { setNotice("That reporting line would create a cycle. Choose another manager."); return; }
    const nextPeople = editingId
      ? state.people.map((item) => item.id === editingId ? { ...item, ...person } : item)
      : [...state.people, person];
    if (await save({ ...state, people: nextPeople })) closeForm();
  };
  const saveDecision = async (decision: DecisionRecord) => {
    if (await save({ ...state, decisions: [decision as unknown as Record<string, unknown>, ...state.decisions] })) closeForm();
  };
  const changeDecisionStatus = async (decisionId: string, status: "approved" | "rejected" | "deferred") => {
    const outcome = status === "approved" ? "Approved by Founder" : status === "rejected" ? "Rejected by Founder" : "Deferred by Founder";
    await save({ ...state, decisions: state.decisions.map((item) => item.id === decisionId ? { ...item, status, outcome } : item) });
  };
  const savePlan = async (plan: PlanRecord) => {
    if (!projectById(plan.projectId)) { setNotice("Choose an existing project for this plan."); return; }
    if (!state.people.some((person) => person.id === plan.managerId && isManagerProfile(person))) {
      setNotice("Choose an existing executive or manager profile."); return;
    }
    if (await save({ ...state, plans: [plan as unknown as Record<string, unknown>, ...state.plans] })) closeForm();
  };
  const approvePlan = async (plan: PlanRecord) => {
    if (plan.status !== "draft") return;
    const project = projectById(plan.projectId);
    const manager = state.people.find((person) => person.id === plan.managerId);
    if (!project || !manager) { setNotice("This plan needs a valid project and accountable manager before task drafts can be created."); return; }
    if (!window.confirm("Approve this plan and create " + plan.proposedTasks.length + " unassigned task drafts? Each draft will still need its deliverable, acceptance criteria and evidence before execution.")) return;
    const drafts = createTaskDraftsFromPlan(plan, manager);
    await save({
      ...state,
      tasks: [...drafts, ...state.tasks],
      plans: state.plans.map((item) => item.id === plan.id ? { ...item, status: "approved" } : item),
    });
  };
  const exportBackup = () => {
    if (workspace.recovery) {
      if (workspace.recovery.raw !== null) download("company-os-raw-recovery-" + today + ".txt", workspace.recovery.raw, "text/plain");
      else setNotice("Browser storage could not be read, so no raw value is available to export.");
      return;
    }
    download("company-os-backup-" + today + ".json", backupEnvelope(state));
  };
  const exportDailyBrief = () => {
    const groups = [
      { title: "Overdue", items: overdue },
      { title: "Due today", items: dueToday },
      { title: "Awaiting review", items: openTasks.filter((task) => task.status === "review") },
      { title: "Blocked", items: blocked },
      { title: "Unscheduled", items: openTasks.filter((task) => !task.dueDate) },
    ];
    const clean = (value: unknown) => String(value ?? "").replace(/\\r?\\n/g, " ").trim();
    const taskLine = (task: TaskRecord) => {
      const lines = ["- [ ] **" + clean(task.title) + "** — " + clean(projectName(task.projectId)) + " | " +
        clean(task.department || "Unassigned") + " | " + clean(task.assignee || "Unassigned") + " | " +
        clean(task.priority || "No priority") + " | " + (task.dueDate || "No due date")];
      if (task.accountableManagerProfileId) lines.push("  - Accountable manager: " + clean(state.people.find((person) => person.id === task.accountableManagerProfileId)?.name));
      if (task.deliverable) lines.push("  - Deliverable: " + clean(task.deliverable));
      if (task.acceptanceCriteria?.length) lines.push("  - Acceptance: " + task.acceptanceCriteria.map(clean).join("; "));
      if (task.evidenceRequired) lines.push("  - Evidence required: " + clean(task.evidenceRequired));
      if (task.description) lines.push("  - Context: " + clean(task.description));
      return lines.join("\\n");
    };
    const total = groups.reduce((sum, group) => sum + group.items.length, 0);
    const lines = [
      "# Founder daily brief — " + today, "",
      "Generated from records saved in this browser workspace. This is a deterministic status export, not an AI-generated assessment or proof that work was performed.", "",
      "## Snapshot", "",
      "- Active projects: " + activeProjects.length,
      "- Open tasks: " + openTasks.length,
      "- Overdue: " + overdue.length,
      "- Due today: " + dueToday.length,
      "- Blocked: " + blocked.length,
      "- Items in listed queues (may overlap): " + total,
    ];
    groups.forEach((group) => lines.push("", "## " + group.title, "", group.items.length ? group.items.map(taskLine).join("\\n") : "- None"));
    download("company-os-daily-brief-" + today + ".md", lines.join("\\n") + "\\n", "text/markdown;charset=utf-8");
  };
  const importBackup = async (event: FormEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const next = validateBackup(JSON.parse(await file.text()) as unknown);
      setRestorePreview({ fileName: file.name, state: next });
      setNotice("Backup validated. Review its contents before restoring; your current workspace has not changed.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "The backup could not be read."); }
    finally { input.value = ""; }
  };
  const confirmRestore = async () => {
    if (!restorePreview) return;
    const restoredState = restorePreview.state;
    const shouldWriteToCloud = cloud.status === "linked" || cloud.status === "needs-import";
    if (!shouldWriteToCloud && !canUseBrowserOnlyWorkspace(import.meta.env.DEV)) {
      setNotice("This backup cannot be restored until the private database is connected or the existing cloud/browser conflict is resolved. The preview is still available.");
      return;
    }

    try {
      if (workspace.recovery && workspace.recovery.raw !== null) {
        download("company-os-raw-recovery-" + today + ".txt", workspace.recovery.raw, "text/plain");
      } else if (!workspace.recovery) {
        download("company-os-pre-restore-safety-" + today + ".json", backupEnvelope(state));
      }

      if (shouldWriteToCloud) {
        const expectedVersion = cloud.status === "linked" ? cloud.version : 0;
        const saved = await writeCloudWorkspace(expectedVersion, restoredState);
        if (workspaceStateRef.current !== state) {
          setCloud({ status: "conflict", version: saved.version, document: saved });
          setNotice("The backup reached the database, but another browser change occurred during restore. Review the cloud and browser copies before continuing.");
          setRestorePreview(null);
          return;
        }

        workspaceStateRef.current = saved.state;
        try { window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(saved.state)); } catch { /* The database remains canonical. */ }
        setWorkspace({ state: saved.state, recovery: null });
        setCloud({ status: "linked", version: saved.version, document: saved });
        setRestorePreview(null);
        setNotice("Backup restored to the private database. The previous browser copy was downloaded.");
        return;
      }

      // Browser-only restore is a development/test convenience, never a
      // production persistence path.
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(restoredState));
      workspaceStateRef.current = restoredState;
      setWorkspace({ state: restoredState, recovery: null });
      setRestorePreview(null);
      setNotice("Development-only backup restore. This copy is not stored in the shared database.");
    } catch (error) {
      if (error instanceof Error && "currentVersion" in error) await refreshCloud();
      setNotice("Restore was not confirmed. No browser-only production restore was accepted; the preview and existing records remain available. " + (error instanceof Error ? error.message : ""));
    }
  };
  const resetRecovery = () => {
    if (!workspace.recovery || !window.confirm("Permanently clear this browser's saved Company OS value and start a new empty workspace? Export the original value first if it is available. This cannot be undone.")) return;
    try {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
      const reset = readWorkspace(window.localStorage);
      workspaceStateRef.current = reset.state;
      setWorkspace(reset);
      if (cloud.status === "linked") setCloud({ status: "conflict", version: cloud.version, document: cloud.document });
      setNotice("A new empty browser workspace is ready. The cloud copy, if any, has not been changed.");
    } catch (error) { setNotice("The saved value could not be reset. " + (error instanceof Error ? error.message : "")); }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/app/"><span className="brand-mark">C</span><span><strong>Company OS</strong><small>FOUNDER WORKSPACE</small></span></a>
        <div className="workspace-label">YOUR COMPANY</div>
        <nav aria-label="Workspace navigation">
          {NAV.map((item) => <button key={item.id} className={view === item.id ? "nav-item active" : "nav-item"} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined}>
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
            {item.id === "tasks" && openTasks.length > 0 && <span className="nav-count">{openTasks.length}</span>}
          </button>)}
        </nav>
        <div className="sidebar-bottom"><div className="sync-state"><span className="state-dot" /> {cloud.status === "linked" ? "Cloud workspace linked" : cloud.status === "checking" ? "Checking private cloud" : cloud.status === "conflict" ? "Cloud/local review needed" : "Browser workspace"}</div><p>{cloud.status === "linked" ? "Projects, tasks, workforce, decisions and plans are saved to the private cloud and cached here." : "Browser records remain local until you explicitly import or link them to the private cloud workspace."}</p>
          <button className="sidebar-link" onClick={exportBackup}>Export / recovery backup</button><button className="sidebar-link" onClick={() => importRef.current?.click()}>Import backup</button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div><div className="eyebrow">FOUNDER / CEO</div><h1>{heading}</h1></div>
          <div className="top-actions"><span className="local-pill"><span className="state-dot" /> {cloud.status === "linked" ? "Cloud synced · v" + cloud.version : cloud.status === "conflict" ? "Cloud conflict" : cloud.status === "checking" ? "Checking cloud" : "Browser-only"}</span><button className="button secondary" onClick={exportBackup}>Backup</button>
            <button className="button primary" onClick={() => { setView("tasks"); openForm("task"); }}>＋ Capture work</button></div>
        </header>
        {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
        {cloud.status !== "checking" && <section className="panel cloud-workspace-panel" aria-labelledby="cloud-workspace-title">
          <div className="panel-heading"><div><span className="eyebrow">PRIVATE WORKSPACE STORAGE</span><h3 id="cloud-workspace-title">{cloud.status === "linked" ? "Cloud workspace connected" : cloud.status === "needs-import" ? "Cloud workspace is empty" : cloud.status === "conflict" ? "Review browser and cloud copies" : "Cloud storage unavailable"}</h3>
            <p>{cloud.status === "linked" ? "Version " + cloud.version + (cloud.document?.updatedAt ? " · Updated " + new Date(cloud.document.updatedAt).toLocaleString() : "") : cloud.status === "needs-import" ? "Your current browser records have not been uploaded. Nothing will be copied until you choose." : cloud.status === "conflict" ? "The two copies differ. Choose which version should be used; neither copy is silently overwritten." : (cloud.reason || "The private database connection is not ready. Production edits are blocked until it is linked.")}</p></div>
            <button className="button secondary compact" onClick={() => { void refreshCloud(); }}>Refresh</button>
          </div>
          {cloud.status === "needs-import" && <><div className="signal-list"><Signal label="Projects in this browser" value={state.projects.length} /><Signal label="Tasks" value={state.tasks.length} /><Signal label="Workforce profiles" value={state.people.length} /><Signal label="CEO decisions" value={state.decisions.length} /><Signal label="Plans" value={state.plans.length} /></div><p className="provenance">Upload creates the first private cloud snapshot. Existing IDs, dates and unrecognized fields are retained. A backup is downloaded first.</p><button className="button primary" onClick={() => { void importBrowserWorkspaceToCloud(); }} disabled={!!workspace.recovery}>Upload this browser workspace</button></>}
          {cloud.status === "conflict" && cloud.document && <><div className="signal-list"><Signal label="Browser projects" value={state.projects.length} /><Signal label="Cloud projects" value={cloud.document.state.projects.length} /><Signal label="Browser tasks" value={state.tasks.length} /><Signal label="Cloud tasks" value={cloud.document.state.tasks.length} /><Signal label="Cloud version" value={cloud.version} /></div><p className="provenance">The browser copy remains active and is saved locally. Choosing either action downloads a safety copy before changing the browser or cloud.</p><div className="inline-actions"><button className="button secondary" onClick={useCloudWorkspace} disabled={!!workspace.recovery}>Use cloud copy on this browser</button><button className="button danger" onClick={() => { void replaceCloudWithBrowserWorkspace(); }} disabled={!!workspace.recovery}>Replace cloud with browser copy</button></div></>}
          {cloud.status === "unavailable" && <p className="provenance">Production edits remain blocked until the API can reach the private Founder database. Existing browser records remain available for backup or explicit first-time import.</p>}
        </section>}
        {restorePreview && <section className="panel restore-preview" role="region" aria-labelledby="restore-preview-title">
          <div className="panel-heading"><div><span className="eyebrow">BACKUP RESTORE PREVIEW</span><h2 id="restore-preview-title">Review before replacing this workspace</h2>
            <p>{restorePreview.fileName} · No saved data has been changed yet.</p></div></div>
          <div className="signal-list">
            <Signal label="Projects in backup" value={restorePreview.state.projects.length} />
            <Signal label="Tasks in backup" value={restorePreview.state.tasks.length} />
            <Signal label="Workforce profiles" value={restorePreview.state.people.length} />
            <Signal label="CEO decisions" value={restorePreview.state.decisions.length} />
            <Signal label="Planning briefs" value={restorePreview.state.plans.length} />
          </div>
          <p className="provenance">Restoring replaces the records in this browser with the backup contents. A safety copy of the current workspace will be downloaded first.</p>
          <div className="inline-actions"><button className="button secondary" onClick={() => setRestorePreview(null)}>Cancel restore</button>
            <button className="button primary" onClick={confirmRestore}>Confirm restore</button></div>
        </section>}
        {workspace.recovery && <section className="recovery-panel" role="alert"><div><span className="eyebrow warning-text">ACTION REQUIRED</span><h2>Saved workspace data needs recovery</h2>
          <p>The original value has not been overwritten. Export it as raw text if available, or import a known-good Company OS backup. Normal editing is paused until recovery is complete.</p><small>{workspace.recovery.kind}: {workspace.recovery.message}</small></div>
          <div className="recovery-actions"><button className="button secondary" onClick={exportBackup}>Export original value</button><button className="button secondary" onClick={() => importRef.current?.click()}>Import valid backup</button><button className="button danger" onClick={resetRecovery}>Reset browser workspace</button></div>
        </section>}

        {view === "overview" && <section className="view-content">
          <div className="welcome-row"><div><p className="eyebrow">COMPANY SNAPSHOT · {today}</p><h2>Good to see you, Founder.</h2><p className="subheading">A clear view of the work, people and decisions recorded in this workspace.</p></div><button className="button secondary" onClick={() => setView("today")}>Open today’s queue →</button></div>
          <div className="metric-grid"><Metric label="Active projects" value={activeProjects.length} detail="Recorded as active" /><Metric label="Open tasks" value={openTasks.length} detail="Not marked complete" /><Metric label="Overdue" value={overdue.length} detail="Past due date" tone={overdue.length ? "warning" : "normal"} /><Metric label="Pending decisions" value={state.decisions.filter((item) => item.status === "pending").length} detail="Awaiting CEO review" /></div>
          <div className="content-grid">
            <section className="panel"><div className="panel-heading"><div><h3>Project portfolio</h3><p>Current records, not AI forecasts</p></div><button className="text-button" onClick={() => setView("projects")}>View all</button></div>
              {state.projects.length ? <div className="record-list">{state.projects.slice(0, 5).map((project) => <ProjectRow key={project.id} project={project} taskCount={state.tasks.filter((task) => task.projectId === project.id).length} onEdit={() => { setView("projects"); openForm("project", project.id); }} />)}</div> : <Empty title="No projects yet" detail="Create a project to give work a clear home." action="Create project" onClick={() => { setView("projects"); openForm("project"); }} />}
            </section>
            <section className="panel"><div className="panel-heading"><div><h3>Needs your attention</h3><p>Deterministic signals from saved records</p></div><button className="text-button" onClick={() => setView("today")}>Review queue</button></div>
              <div className="signal-list"><Signal label="Overdue tasks" value={overdue.length} /><Signal label="Due today" value={dueToday.length} /><Signal label="Blocked tasks" value={blocked.length} /><Signal label="Unassigned tasks" value={unassigned.length} /></div>
              <p className="provenance">This summary reflects the workspace records currently loaded in this browser. It does not imply that an employee or AI agent performed work.</p>
            </section>
          </div>
          <section className="panel"><div className="panel-heading"><div><h3>Recent work</h3><p>Latest tasks in your portfolio</p></div><button className="text-button" onClick={() => setView("tasks")}>All tasks</button></div>
            {sortedTasks.length ? <TaskTable tasks={sortedTasks.slice(0, 5)} projectName={projectName} onEdit={(id) => { setView("tasks"); openForm("task", id); }} onStatusChange={changeTaskStatus} /> : <Empty title="Nothing in the task queue" detail="Capture a task with a deliverable and evidence requirement." action="Capture a task" onClick={() => { setView("tasks"); openForm("task"); }} />}
          </section>
        </section>}

        {view === "today" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">DAILY OPERATING QUEUE · {today}</p><h2>Today’s priorities</h2><p className="subheading">Sorted from due dates and statuses in the current workspace.</p></div><div className="inline-actions"><button className="button secondary" onClick={exportDailyBrief}>Export daily brief</button><button className="button primary" onClick={() => { setView("tasks"); openForm("task"); }}>＋ Capture work</button></div></div>
          <div className="metric-grid three"><Metric label="Overdue" value={overdue.length} detail="Needs attention" tone="warning" /><Metric label="Due today" value={dueToday.length} detail="Scheduled for today" /><Metric label="Blocked" value={blocked.length} detail="Requires a decision" /></div>
          <section className="panel"><div className="panel-heading"><div><h3>Open task queue</h3><p>{openTasks.length} unfinished task records</p></div></div>{openTasks.length ? <TaskTable tasks={sortedTasks.filter((task) => task.status !== "done")} projectName={projectName} onEdit={(id) => { setView("tasks"); openForm("task", id); }} onStatusChange={changeTaskStatus} /> : <Empty title="Your queue is clear" detail="No open tasks are recorded in this workspace." />}</section>
        </section>}

        {view === "planner" && <section className="view-content"><PersonalPlanner /></section>}

        {view === "projects" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">PORTFOLIO</p><h2>Projects</h2><p className="subheading">Keep every product, initiative and internal project visible.</p></div><button className="button primary" onClick={() => openForm("project")}>＋ New project</button></div>
          {formKind === "project" && <ProjectForm key={editingProject?.id ?? "new-project"} initial={editingProject} onSave={saveProject} onCancel={closeForm} />}
          <div className="filter-bar"><label>Search projects<input aria-label="Search projects" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Name, key or description" /></label>
            <label>Status<select aria-label="Filter projects by status" value={projectStatusFilter} onChange={(event) => setProjectStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="planning">Planning</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label></div>
          <section className="panel">{filteredProjects.length ? <div className="record-list">{filteredProjects.map((project) => <ProjectRow key={project.id} project={project} taskCount={state.tasks.filter((task) => task.projectId === project.id).length} onEdit={() => openForm("project", project.id)} />)}</div> : <Empty title={state.projects.length ? "No matching projects" : "No projects created"} detail={state.projects.length ? "Change the search or status filter." : "Start with one project. You can add tasks after it exists."} action={state.projects.length ? undefined : "Create project"} onClick={state.projects.length ? undefined : () => openForm("project")} />}</section>
        </section>}

        {view === "tasks" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">EXECUTION REGISTER</p><h2>Tasks</h2><p className="subheading">Every task needs a deliverable, acceptance criteria and evidence.</p></div><button className="button primary" onClick={() => openForm("task")} disabled={state.projects.length === 0}>＋ New task</button></div>
          {state.projects.length === 0 && <div className="inline-hint">Create a project first. Tasks must belong to a project.</div>}
          {formKind === "task" && <TaskForm key={editingTask?.id ?? "new-task"} initial={editingTask} projects={state.projects} onSave={saveTask} onCancel={closeForm} />}
          <div className="filter-bar task-filters"><label>Search tasks<input aria-label="Search tasks" value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} placeholder="Title, project or deliverable" /></label>
            <label>Project<select aria-label="Filter tasks by project" value={taskProjectFilter} onChange={(event) => setTaskProjectFilter(event.target.value)}><option value="all">All projects</option>{state.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label>Status<select aria-label="Filter tasks by status" value={taskStatusFilter} onChange={(event) => setTaskStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="review">In review</option><option value="done">Done</option></select></label></div>
          <section className="panel">{filteredTasks.length ? <TaskTable tasks={filteredTasks} projectName={projectName} onEdit={(id) => openForm("task", id)} onStatusChange={changeTaskStatus} /> : <Empty title={state.tasks.length ? "No matching tasks" : "No tasks recorded"} detail={state.tasks.length ? "Change the search or filters." : "Capture work with clear acceptance criteria and evidence."} />}</section>
        </section>}

        {view === "workforce" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">ORGANIZATION</p><h2>AI Workforce</h2><p className="subheading">Role profiles and planned capacity. A profile is not proof that an AI agent is active.</p></div><button className="button primary" onClick={() => openForm("person")}>＋ Add role profile</button></div>
          <div className="notice neutral"><span>AI employees are not yet connected to an execution runtime. Planned profiles describe intended roles only.</span></div>
          {formKind === "person" && <PersonForm key={editingPerson?.id ?? "new-person"} initial={editingPerson} people={state.people} onSave={savePerson} onCancel={closeForm} />}
          <div className="filter-bar"><label>Search workforce<input aria-label="Search workforce" value={peopleSearch} onChange={(event) => setPeopleSearch(event.target.value)} placeholder="Name, role, department or capability" /></label></div>
          <section className="panel"><div className="record-list">{filteredPeople.length ? filteredPeople.map((person) => <PersonRow key={person.id} person={person} onEdit={() => openForm("person", person.id)} />) : <Empty title="No matching profiles" detail="Try another name, role, department or capability." />}</div></section>
        </section>}

        {view === "decisions" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">FOUNDER AUTHORITY</p><h2>CEO Decisions</h2><p className="subheading">Decisions recorded for founder review.</p></div><button className="button primary" onClick={() => openForm("decision")}>＋ Record decision</button></div>
          {formKind === "decision" && <DecisionForm onSave={saveDecision} onCancel={closeForm} />}
          <section className="panel">{state.decisions.length ? <div className="record-list">{state.decisions.map((raw, index) => {
            const item = raw as unknown as DecisionRecord;
            return <DecisionRow key={item.id ?? index} item={item} onChange={(status) => changeDecisionStatus(item.id, status)} />;
          })}</div> : <Empty title="No local decisions pending" detail="Record a personal decision here. AI-generated decision workflows are not connected yet." />}</section>
          <FounderApprovalInbox />
        </section>}

        {view === "plans" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">MANAGER COORDINATION</p><h2>Plans & Reviews</h2><p className="subheading">Planning briefs and task drafts awaiting manager execution.</p></div><button className="button primary" onClick={() => openForm("plan")} disabled={state.projects.length === 0 || !state.people.some(isManagerProfile)}>＋ New plan</button></div>
          {formKind === "plan" && <PlanForm projects={state.projects} people={state.people.filter(isManagerProfile)} onSave={savePlan} onCancel={closeForm} />}
          <section className="panel">{state.plans.length ? <div className="record-list">{state.plans.map((raw, index) => {
            const plan = raw as unknown as PlanRecord;
            return <PlanRow key={plan.id ?? index} plan={plan} managerName={state.people.find((person) => person.id === plan.managerId)?.name ?? "Manager missing"} projectName={projectName(plan.projectId)} onApprove={() => approvePlan(plan)} />;
          })}</div> : <Empty title="No planning briefs yet" detail="Create a manager brief, review the proposed work and approve task drafts. This does not execute AI work." />}</section>
        </section>}

        <footer className="page-footer"><span>Company OS · Founder workspace</span><span>{cloud.status === "linked" ? "Projects, tasks, workforce, decisions and plans are stored in the private cloud workspace." : "Projects, tasks, workforce, decisions and plans are stored in this browser until cloud storage is connected."}</span></footer>
      </main>
      <input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={importBackup} aria-label="Import Company OS backup" />
    </div>
  );
}

function Metric({ label, value, detail, tone = "normal" }: { label: string; value: number; detail: string; tone?: "normal" | "warning" }) {
  return <div className="metric-card"><span>{label}</span><strong className={tone === "warning" ? "metric-warning" : ""}>{value}</strong><small>{detail}</small></div>;
}
function Signal({ label, value }: { label: string; value: number }) { return <div className="signal-row"><span>{label}</span><strong>{value}</strong></div>; }
function Empty({ title, detail, action, onClick }: { title: string; detail: string; action?: string; onClick?: () => void }) {
  return <div className="empty-state"><span className="empty-icon">◇</span><strong>{title}</strong><p>{detail}</p>{action && onClick && <button className="button secondary" onClick={onClick}>{action}</button>}</div>;
}
function ProjectRow({ project, taskCount, onEdit }: { project: ProjectRecord; taskCount: number; onEdit: () => void }) {
  return <div className="record-row"><div className="record-main"><strong>{project.name}</strong><p><span className="mono">{project.key}</span> · {taskCount} task{taskCount === 1 ? "" : "s"} · {text(project.description, "No description yet.")}</p></div><span className={"status status-" + String(project.status ?? "planning")}>{statusName(project.status)}</span><button className="button secondary compact" onClick={onEdit} aria-label={"Edit project " + project.name}>Edit</button></div>;
}
function TaskTable({ tasks, projectName, onEdit, onStatusChange }: { tasks: TaskRecord[]; projectName: (id: string) => string; onEdit: (id: string) => void; onStatusChange: (id: string, status: string) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>Task</th><th>Project</th><th>Owner</th><th>Due</th><th>Status</th><th>Action</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}>
    <td><strong>{task.title}</strong><small>{text(task.deliverable, "Deliverable not set")}</small></td><td>{projectName(task.projectId)}</td><td>{text(task.assignee, "Unassigned")}</td><td>{text(task.dueDate, "—")}</td>
    <td><select className="status-select" aria-label={"Status for " + task.title} value={task.status ?? "todo"} onChange={(event) => onStatusChange(task.id, event.target.value)}>
      <option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option>
      {task.status === "review" && <option value="review" disabled>In review</option>}{task.status === "done" && <option value="done" disabled>Done</option>}
    </select></td><td><button className="button secondary compact" onClick={() => onEdit(task.id)} aria-label={"Edit task " + task.title}>Edit</button></td>
  </tr>)}</tbody></table></div>;
}
function PersonRow({ person, onEdit }: { person: PersonRecord; onEdit: () => void }) {
  const level = text(person.roleLevel, "specialist");
  const initials = person.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return <div className="record-row person-row"><div className="avatar">{initials}</div><div className="record-main"><strong>{person.name}</strong><p>{text(person.title)} · {text(person.department, "Unassigned")} · {text(person.responsibility, "Role charter not yet completed.")}</p>
    <div className="tag-list"><span className="tag">{level}</span><span className="tag">{text(person.kind, "AI role")}</span>{(person.capabilities ?? []).slice(0, 4).map((capability) => <span className="tag" key={capability}>{capability}</span>)}</div>
  </div><span className="status">{statusName(person.status)}</span><button className="button secondary compact" onClick={onEdit} aria-label={"Edit charter for " + person.name}>Edit charter</button></div>;
}
function DecisionRow({ item, onChange }: { item: DecisionRecord; onChange: (status: "approved" | "rejected" | "deferred") => void }) {
  return <div className="record-row"><div className="record-main"><strong>{item.title}</strong><p>{text(item.context, "No context supplied.")}</p><p><b>Recommendation:</b> {text(item.recommendation)}</p>{item.outcome && <p><b>Outcome:</b> {item.outcome}</p>}</div>
    <span className="status">{statusName(item.status)}</span>{item.status === "pending" && <div className="inline-actions"><button className="button secondary compact" onClick={() => onChange("approved")} aria-label={"Approve decision " + item.title}>Approve</button><button className="button secondary compact" onClick={() => onChange("rejected")} aria-label={"Reject decision " + item.title}>Reject</button><button className="text-button" onClick={() => onChange("deferred")} aria-label={"Defer decision " + item.title}>Defer</button></div>}
  </div>;
}
function PlanRow({ plan, managerName, projectName, onApprove }: { plan: PlanRecord; managerName: string; projectName: string; onApprove: () => void }) {
  return <div className="record-row"><div className="record-main"><strong>{plan.title}</strong><p>{text(plan.objective, "No objective supplied.")}</p><p>{projectName} · Accountable manager: {managerName} · {plan.proposedTasks?.length ?? 0} proposed tasks</p></div>
    <span className="status">{statusName(plan.status)}</span>{plan.status === "draft" && <button className="button secondary compact" onClick={onApprove} aria-label={"Approve & create drafts for plan " + plan.title}>Approve & create drafts</button>}
  </div>;
}

function ProjectForm({ initial, onSave, onCancel }: { initial?: ProjectRecord; onSave: (project: ProjectRecord) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim(); const key = String(form.get("key") ?? "").trim().toLowerCase();
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) return;
    onSave({ ...(initial ?? {}), id: initial?.id ?? uid(), name, key, type: String(form.get("type") || "Product"), status: String(form.get("status") || "planning"), description: String(form.get("description") || "").trim(), owner: String(form.get("owner") || "Founder"), managerProfileId: String(form.get("managerProfileId") || ""), createdAt: initial?.createdAt ?? new Date().toISOString() });
  };
  return <section className="panel form-panel"><div className="panel-heading"><div><h3>{initial ? "Edit project" : "Create a project"}</h3><p>Project identity and ownership</p></div><button className="text-button" onClick={onCancel}>Close</button></div>
    <form onSubmit={submit} className="form-grid"><label>Project name<input name="name" required maxLength={120} defaultValue={initial?.name ?? ""} /></label><label>Project key<input name="key" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={48} defaultValue={initial?.key ?? ""} /></label>
      <label>Type<select name="type" defaultValue={initial?.type ?? "Product"}><option>Product</option><option>Client work</option><option>Internal</option><option>Research</option><option>Marketing</option></select></label>
      <label>Status<select name="status" defaultValue={initial?.status ?? "planning"}><option value="planning">Planning</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label>
      <label>Owner<input name="owner" maxLength={120} defaultValue={String(initial?.owner ?? "Founder")} /></label>
      <label className="wide">Description<textarea name="description" rows={3} maxLength={4000} defaultValue={String(initial?.description ?? "")} /></label>
      <div className="wide form-actions"><button className="button primary" type="submit">{initial ? "Save changes" : "Save project"}</button><button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form></section>;
}
function TaskForm({ initial, projects, onSave, onCancel }: { initial?: TaskRecord; projects: ProjectRecord[]; onSave: (task: TaskRecord) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const deliverable = String(form.get("deliverable") ?? "").trim();
    const acceptanceCriteria = String(form.get("acceptanceCriteria") ?? "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const evidenceRequired = String(form.get("evidenceRequired") ?? "").trim();
    if (!deliverable || acceptanceCriteria.length === 0 || !evidenceRequired) return;
    onSave({ ...(initial ?? {}), id: initial?.id ?? uid(), title: String(form.get("title") ?? "").trim(), projectId: String(form.get("projectId") ?? ""), department: String(form.get("department") || "Unassigned"), assignee: String(form.get("assignee") || ""), priority: String(form.get("priority") || "medium"), dueDate: String(form.get("dueDate") || ""), description: String(form.get("description") || "").trim(), deliverable, acceptanceCriteria, evidenceRequired, status: initial?.status ?? "todo", executionReadiness: "ready", createdAt: initial?.createdAt ?? new Date().toISOString() });
  };
  return <section className="panel form-panel"><div className="panel-heading"><div><h3>{initial ? "Edit task" : "Capture a task"}</h3><p>Define what done means before work starts.</p></div><button className="text-button" onClick={onCancel}>Close</button></div>
    <form onSubmit={submit} className="form-grid"><label className="wide">Task title<input name="title" required maxLength={200} defaultValue={initial?.title ?? ""} /></label>
      <label>Project<select name="projectId" required defaultValue={initial?.projectId ?? ""}><option value="" disabled>Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
      <label>Department<input name="department" maxLength={80} defaultValue={String(initial?.department ?? "")} /></label><label>Assignee<input name="assignee" maxLength={120} defaultValue={String(initial?.assignee ?? "")} /></label>
      <label>Priority<select name="priority" defaultValue={initial?.priority ?? "medium"}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
      <label>Due date<input name="dueDate" type="date" defaultValue={String(initial?.dueDate ?? "")} /></label>
      <label className="wide">Expected deliverable<textarea name="deliverable" required rows={2} maxLength={2000} defaultValue={String(initial?.deliverable ?? "")} /></label>
      <label className="wide">Acceptance criteria<textarea name="acceptanceCriteria" required rows={3} defaultValue={(initial?.acceptanceCriteria ?? []).join("\n")} /></label>
      <label className="wide">Evidence required<textarea name="evidenceRequired" required rows={2} maxLength={2000} defaultValue={String(initial?.evidenceRequired ?? "")} /></label>
      <label className="wide">Context<textarea name="description" rows={2} maxLength={4000} defaultValue={String(initial?.description ?? "")} /></label>
      <div className="wide form-actions"><button className="button primary" type="submit">{initial ? "Save changes" : "Save task"}</button><button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form></section>;
}
function PersonForm({ initial, people, onSave, onCancel }: { initial?: PersonRecord; people: PersonRecord[]; onSave: (person: PersonRecord) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const roleLevel = String(form.get("roleLevel") || "specialist");
    const capabilities = Array.from(new Set(String(form.get("capabilities") || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean)));
    if (capabilities.some((item) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item))) return;
    onSave({ ...(initial ?? {}), id: initial?.id ?? uid(), name: String(form.get("name") || "").trim(), title: String(form.get("title") || "").trim(), department: String(form.get("department") || "Unassigned"), kind: String(form.get("kind") || "AI role"), responsibility: String(form.get("responsibility") || "").trim(), status: String(form.get("status") || "Planned"), roleLevel, isManager: roleLevel !== "specialist", reportsTo: String(form.get("reportsTo") || ""), capabilities,
      mission: String(form.get("mission") || "").trim(), expertise: String(form.get("expertise") || "").trim(), competencyLimits: String(form.get("competencyLimits") || "").trim(), deliverables: String(form.get("deliverables") || "").trim(), qualityStandards: String(form.get("qualityStandards") || "").trim(), decisionRights: String(form.get("decisionRights") || "").trim(), successMeasures: String(form.get("successMeasures") || "").trim() });
  };
  return <section className="panel form-panel"><div className="panel-heading"><div><h3>{initial ? "Edit role charter" : "Add workforce profile"}</h3><p>Define accountability, limits and measurable outcomes.</p></div><button className="text-button" onClick={onCancel}>Close</button></div>
    <form onSubmit={submit} className="form-grid"><label>Name<input name="name" required maxLength={120} defaultValue={initial?.name ?? ""} /></label><label>Title<input name="title" required maxLength={120} defaultValue={String(initial?.title ?? "")} /></label>
      <label>Department<input name="department" required maxLength={80} defaultValue={String(initial?.department ?? "")} /></label><label>Role level<select name="roleLevel" defaultValue={initial?.roleLevel ?? "specialist"}><option value="executive">Executive</option><option value="manager">Manager</option><option value="specialist">Specialist</option></select></label>
      <label>Profile kind<select name="kind" defaultValue={initial?.kind ?? "AI role"}><option>AI role</option><option>Human</option></select></label><label>Status<select name="status" defaultValue={initial?.status ?? "Planned"}><option>Owner</option><option>Planned</option><option>Active</option><option>Paused</option></select></label>
      <label>Reports to<select name="reportsTo" defaultValue={String(initial?.reportsTo ?? "")}><option value="">No reporting manager</option>{people.filter((person) => person.id !== initial?.id && isManagerProfile(person)).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
      <label>Capabilities (one slug per line)<textarea name="capabilities" rows={2} defaultValue={(initial?.capabilities ?? []).join("\n")} placeholder="research\ntechnical-writing" /></label>
      <label className="wide">Responsibility<input name="responsibility" required maxLength={1000} defaultValue={String(initial?.responsibility ?? "")} /></label>
      <label>Mission<textarea name="mission" required rows={2} defaultValue={String(initial?.mission ?? "")} /></label><label>Expertise<textarea name="expertise" required rows={2} defaultValue={String(initial?.expertise ?? "")} /></label>
      <label>Competency limits<textarea name="competencyLimits" required rows={2} defaultValue={String(initial?.competencyLimits ?? "")} /></label><label>Expected deliverables<textarea name="deliverables" required rows={2} defaultValue={String(initial?.deliverables ?? "")} /></label>
      <label>Quality standards<textarea name="qualityStandards" required rows={2} defaultValue={String(initial?.qualityStandards ?? "")} /></label><label>Decision rights<textarea name="decisionRights" required rows={2} defaultValue={String(initial?.decisionRights ?? "")} /></label>
      <label className="wide">Success measures<textarea name="successMeasures" required rows={2} defaultValue={String(initial?.successMeasures ?? "")} /></label>
      <div className="wide form-actions"><button className="button primary" type="submit">{initial ? "Save charter" : "Create profile"}</button><button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form></section>;
}
function DecisionForm({ onSave, onCancel }: { onSave: (decision: DecisionRecord) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    onSave({ id: uid(), title: String(form.get("title") || "").trim(), context: String(form.get("context") || "").trim(), recommendation: String(form.get("recommendation") || "").trim(), status: "pending", outcome: "", createdAt: new Date().toISOString() });
  };
  return <section className="panel form-panel"><div className="panel-heading"><div><h3>Record a CEO decision</h3><p>Capture the context and recommendation before deciding.</p></div><button className="text-button" onClick={onCancel}>Close</button></div>
    <form onSubmit={submit} className="form-grid"><label className="wide">Decision title<input name="title" required maxLength={200} /></label><label className="wide">Context<textarea name="context" required rows={3} maxLength={4000} /></label><label className="wide">Recommendation<textarea name="recommendation" required rows={3} maxLength={4000} /></label>
      <div className="wide form-actions"><button className="button primary" type="submit">Save for review</button><button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div></form></section>;
}
function PlanForm({ projects, people, onSave, onCancel }: { projects: ProjectRecord[]; people: PersonRecord[]; onSave: (plan: PlanRecord) => void; onCancel: () => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const proposedTasks = String(form.get("proposedTasks") || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 30);
    if (!proposedTasks.length) return;
    onSave({ id: uid(), title: String(form.get("title") || "").trim(), instruction: String(form.get("instruction") || "").trim(), objective: String(form.get("objective") || "").trim(), projectId: String(form.get("projectId") || ""), managerId: String(form.get("managerId") || ""), proposedTasks, evidence: String(form.get("evidence") || "").trim(), constraints: String(form.get("constraints") || "").trim(), risks: String(form.get("risks") || "").trim(), status: "draft", createdAt: new Date().toISOString() });
  };
  return <section className="panel form-panel"><div className="panel-heading"><div><h3>Create a manager planning brief</h3><p>Founder instruction for a named accountable manager.</p></div><button className="text-button" onClick={onCancel}>Close</button></div>
    <form onSubmit={submit} className="form-grid"><label className="wide">Plan title<input name="title" required maxLength={200} /></label>
      <label>Project<select name="projectId" required defaultValue=""><option value="" disabled>Select project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
      <label>Accountable manager<select name="managerId" required defaultValue=""><option value="" disabled>Select manager</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
      <label className="wide">Founder instruction<textarea name="instruction" required rows={3} /></label><label className="wide">Objective<textarea name="objective" required rows={2} /></label>
      <label className="wide">Proposed tasks (one per line)<textarea name="proposedTasks" required rows={4} /></label>
      <label>Evidence expected<textarea name="evidence" rows={2} /></label><label>Constraints<textarea name="constraints" rows={2} /></label><label className="wide">Risks<textarea name="risks" rows={2} /></label>
      <div className="wide form-actions"><button className="button primary" type="submit">Save draft plan</button><button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div>
    </form></section>;
}
