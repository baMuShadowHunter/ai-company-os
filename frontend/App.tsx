import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  backupEnvelope, readWorkspace, validateBackup, WORKSPACE_STORAGE_KEY,
  type PersonRecord, type ProjectRecord, type TaskRecord, type WorkspaceState,
} from "./workspace";

type View = "overview" | "today" | "projects" | "tasks" | "workforce" | "decisions" | "plans";
const NAV: Array<{ id: View; label: string; icon: string }> = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "today", label: "Today", icon: "◷" },
  { id: "projects", label: "Projects", icon: "▦" },
  { id: "tasks", label: "Tasks", icon: "☷" },
  { id: "workforce", label: "AI Workforce", icon: "♙" },
  { id: "decisions", label: "CEO Decisions", icon: "◇" },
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
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function readInitial() {
  try { return readWorkspace(window.localStorage); }
  catch (error) { return readWorkspace({ getItem() { throw error; } }); }
}

export default function App() {
  const [view, setView] = useState<View>("overview");
  const [workspace, setWorkspace] = useState(() => readInitial());
  const [notice, setNotice] = useState("");
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const state = workspace.state;
  const today = todayKey();

  const save = (next: WorkspaceState): boolean => {
    if (workspace.recovery) { setNotice("Storage recovery is active. Import a valid backup or explicitly reset this browser workspace before editing."); return false; }
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
      setWorkspace({ state: next, recovery: null });
      setNotice("Saved in this browser.");
      return true;
    } catch (error) {
      setNotice("Could not save to this browser. Your previous saved data has not been intentionally replaced. " + (error instanceof Error ? error.message : ""));
      return false;
    }
  };
  const projectById = (id: string) => state.projects.find((project) => project.id === id);
  const projectName = (id: string) => projectById(id)?.name ?? "No project";
  const openTasks = state.tasks.filter((task) => task.status !== "done");
  const overdue = openTasks.filter((task) => !!task.dueDate && task.dueDate < today);
  const dueToday = openTasks.filter((task) => task.dueDate === today);
  const blocked = openTasks.filter((task) => task.status === "blocked");
  const unassigned = openTasks.filter((task) => !task.assignee);
  const activeProjects = state.projects.filter((project) => project.status === "active");

  const sortedTasks = useMemo(() => [...state.tasks].sort((a, b) =>
    (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31")), [state.tasks]);
  const heading = NAV.find((item) => item.id === view)?.label ?? "Overview";

  const createProject = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const key = String(form.get("key") ?? "").trim().toLowerCase();
    if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key)) { setNotice("Enter a project name and a lowercase hyphenated key."); return; }
    if (state.projects.some((project) => project.key === key)) { setNotice("That project key already exists."); return; }
    const project: ProjectRecord = {
      id: uid(), name, key, type: String(form.get("type") || "Product"),
      status: String(form.get("status") || "planning"),
      description: String(form.get("description") || "").trim(),
      owner: "Founder", managerProfileId: "", createdAt: new Date().toISOString(),
    };
    if (save({ ...state, projects: [project, ...state.projects] })) {
      setShowProjectForm(false);
      event.currentTarget.reset();
    }
  };
  const createTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const projectId = String(form.get("projectId") ?? "");
    const deliverable = String(form.get("deliverable") ?? "").trim();
    const acceptanceCriteria = String(form.get("acceptanceCriteria") ?? "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const evidenceRequired = String(form.get("evidenceRequired") ?? "").trim();
    if (!title || !projectById(projectId) || !deliverable || acceptanceCriteria.length === 0 || !evidenceRequired) {
      setNotice("A task needs a project, expected deliverable, at least one acceptance criterion and required evidence.");
      return;
    }
    const task: TaskRecord = {
      id: uid(), title, projectId, department: String(form.get("department") || "Unassigned"),
      assignee: String(form.get("assignee") || ""), priority: String(form.get("priority") || "medium"),
      dueDate: String(form.get("dueDate") || ""), description: String(form.get("description") || "").trim(),
      deliverable, acceptanceCriteria, evidenceRequired, status: "todo", executionReadiness: "ready",
      createdAt: new Date().toISOString(),
    };
    if (save({ ...state, tasks: [task, ...state.tasks] })) {
      setShowTaskForm(false);
      event.currentTarget.reset();
    }
  };
  const exportBackup = () => {
    if (workspace.recovery) {
      if (workspace.recovery.raw !== null) download("company-os-raw-recovery-" + today + ".txt", workspace.recovery.raw, "text/plain");
      else setNotice("Browser storage could not be read, so no raw value is available to export.");
      return;
    }
    download("company-os-backup-" + today + ".json", backupEnvelope(state));
  };
  const importBackup = async (event: FormEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const next = validateBackup(parsed);
      if (workspace.recovery && workspace.recovery.raw !== null) {
        download("company-os-raw-recovery-" + today + ".txt", workspace.recovery.raw, "text/plain");
      } else if (!workspace.recovery) {
        download("company-os-pre-restore-safety-" + today + ".json", backupEnvelope(state));
      }
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
      setWorkspace({ state: next, recovery: null });
      setNotice("Backup restored. The previous data safety copy was downloaded.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The backup could not be restored.");
    } finally {
      input.value = "";
    }
  };
  const resetRecovery = () => {
    if (!workspace.recovery || !window.confirm("Permanently clear this browser's saved Company OS value and start a new empty workspace? Export the original value first if it is available. This cannot be undone.")) return;
    try {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
      setWorkspace(readWorkspace(window.localStorage));
      setNotice("A new empty local workspace is ready.");
    } catch (error) { setNotice("The saved value could not be reset. " + (error instanceof Error ? error.message : "")); }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/app/" aria-label="Company OS home">
          <span className="brand-mark">C</span><span><strong>Company OS</strong><small>FOUNDER WORKSPACE</small></span>
        </a>
        <div className="workspace-label">YOUR COMPANY</div>
        <nav aria-label="Workspace navigation">
          {NAV.map((item) => (
            <button key={item.id} className={view === item.id ? "nav-item active" : "nav-item"} onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
              {item.id === "tasks" && openTasks.length > 0 && <span className="nav-count">{openTasks.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sync-state"><span className="state-dot" /> Local workspace</div>
          <p>Saved in this browser. Cloud sync and AI execution are not connected yet.</p>
          <button className="sidebar-link" onClick={exportBackup}>Export / recovery backup</button>
          <button className="sidebar-link" onClick={() => importRef.current?.click()}>Import backup</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><div className="eyebrow">FOUNDER / CEO</div><h1>{heading}</h1></div>
          <div className="top-actions">
            <span className="local-pill"><span className="state-dot" /> Local only</span>
            <button className="button secondary" onClick={exportBackup}>Backup</button>
            <button className="button primary" onClick={() => { setView("tasks"); setShowTaskForm(true); }}>＋ Capture work</button>
          </div>
        </header>

        {notice && <div className="notice" role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
        {workspace.recovery && <section className="recovery-panel" role="alert">
          <div><span className="eyebrow warning-text">ACTION REQUIRED</span><h2>Saved workspace data needs recovery</h2>
            <p>The original value has not been overwritten. Export it as raw text if available, or import a known-good Company OS backup. Normal editing is paused until recovery is complete.</p>
            <small>{workspace.recovery.kind}: {workspace.recovery.message}</small></div>
          <div className="recovery-actions"><button className="button secondary" onClick={exportBackup}>Export original value</button><button className="button secondary" onClick={() => importRef.current?.click()}>Import valid backup</button><button className="button danger" onClick={resetRecovery}>Reset browser workspace</button></div>
        </section>}

        {view === "overview" && <section className="view-content">
          <div className="welcome-row"><div><p className="eyebrow">COMPANY SNAPSHOT · {today}</p><h2>Good to see you, Founder.</h2><p className="subheading">A clear view of the work, people and decisions recorded in this workspace.</p></div><button className="button secondary" onClick={() => setView("today")}>Open today’s queue →</button></div>
          <div className="metric-grid">
            <Metric label="Active projects" value={activeProjects.length} detail="Recorded as active" />
            <Metric label="Open tasks" value={openTasks.length} detail="Not marked complete" />
            <Metric label="Overdue" value={overdue.length} detail="Past due date" tone={overdue.length ? "warning" : "normal"} />
            <Metric label="Pending decisions" value={state.decisions.filter((item) => item.status === "pending").length} detail="Awaiting CEO review" />
          </div>
          <div className="content-grid">
            <section className="panel"><div className="panel-heading"><div><h3>Project portfolio</h3><p>Current records, not AI forecasts</p></div><button className="text-button" onClick={() => setView("projects")}>View all</button></div>
              {state.projects.length ? <div className="record-list">{state.projects.slice(0, 5).map((project) => <ProjectRow key={project.id} project={project} taskCount={state.tasks.filter((task) => task.projectId === project.id).length} />)}</div> : <Empty title="No projects yet" detail="Create a project to give work a clear home." action="Create project" onClick={() => { setView("projects"); setShowProjectForm(true); }} />}
            </section>
            <section className="panel"><div className="panel-heading"><div><h3>Needs your attention</h3><p>Deterministic signals from saved records</p></div><button className="text-button" onClick={() => setView("today")}>Review queue</button></div>
              <div className="signal-list"><Signal label="Overdue tasks" value={overdue.length} /><Signal label="Due today" value={dueToday.length} /><Signal label="Blocked tasks" value={blocked.length} /><Signal label="Unassigned tasks" value={unassigned.length} /></div>
              <p className="provenance">This summary reflects local records only. It does not imply that an employee or AI agent performed work.</p>
            </section>
          </div>
          <section className="panel"><div className="panel-heading"><div><h3>Recent work</h3><p>Latest tasks in your portfolio</p></div><button className="text-button" onClick={() => setView("tasks")}>All tasks</button></div>
            {sortedTasks.length ? <TaskTable tasks={sortedTasks.slice(0, 5)} projectName={projectName} /> : <Empty title="Nothing in the task queue" detail="Capture a task with a deliverable and evidence requirement." action="Capture a task" onClick={() => { setView("tasks"); setShowTaskForm(true); }} />}
          </section>
        </section>}

        {view === "today" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">DAILY OPERATING QUEUE · {today}</p><h2>Today’s priorities</h2><p className="subheading">Sorted from due dates and statuses saved in this browser.</p></div><button className="button primary" onClick={() => { setView("tasks"); setShowTaskForm(true); }}>＋ Capture work</button></div>
          <div className="metric-grid three"><Metric label="Overdue" value={overdue.length} detail="Needs attention" tone="warning" /><Metric label="Due today" value={dueToday.length} detail="Scheduled for today" /><Metric label="Blocked" value={blocked.length} detail="Requires a decision" /></div>
          <section className="panel"><div className="panel-heading"><div><h3>Open task queue</h3><p>{openTasks.length} unfinished task records</p></div></div>{openTasks.length ? <TaskTable tasks={sortedTasks.filter((task) => task.status !== "done")} projectName={projectName} /> : <Empty title="Your queue is clear" detail="No open tasks are recorded in this workspace." />}</section>
        </section>}

        {view === "projects" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">PORTFOLIO</p><h2>Projects</h2><p className="subheading">Keep every product, initiative and internal project visible.</p></div><button className="button primary" onClick={() => setShowProjectForm((value) => !value)}>＋ New project</button></div>
          {showProjectForm && <section className="panel form-panel"><div className="panel-heading"><div><h3>Create a project</h3><p>Project identity and ownership</p></div><button className="text-button" onClick={() => setShowProjectForm(false)}>Close</button></div><form onSubmit={createProject} className="form-grid">
            <label>Project name<input name="name" required maxLength={120} placeholder="e.g. AI Company OS" /></label>
            <label>Project key<input name="key" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={48} placeholder="ai-company-os" /></label>
            <label>Type<select name="type"><option>Product</option><option>Client work</option><option>Internal</option><option>Research</option><option>Marketing</option></select></label>
            <label>Status<select name="status"><option value="planning">Planning</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
            <label className="wide">Description<textarea name="description" rows={3} maxLength={4000} placeholder="What outcome should this project deliver?" /></label>
            <div className="wide form-actions"><button className="button primary" type="submit">Save project</button><button className="button secondary" type="button" onClick={() => setShowProjectForm(false)}>Cancel</button></div>
          </form></section>}
          <section className="panel">{state.projects.length ? <div className="record-list">{state.projects.map((project) => <ProjectRow key={project.id} project={project} taskCount={state.tasks.filter((task) => task.projectId === project.id).length} />)}</div> : <Empty title="No projects created" detail="Start with one project. You can add tasks after it exists." action="Create project" onClick={() => setShowProjectForm(true)} />}</section>
        </section>}

        {view === "tasks" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">EXECUTION REGISTER</p><h2>Tasks</h2><p className="subheading">Every task needs a deliverable, acceptance criteria and evidence.</p></div><button className="button primary" onClick={() => setShowTaskForm((value) => !value)} disabled={state.projects.length === 0}>＋ New task</button></div>
          {state.projects.length === 0 && <div className="inline-hint">Create a project first. Tasks must belong to a project.</div>}
          {showTaskForm && <section className="panel form-panel"><div className="panel-heading"><div><h3>Capture a task</h3><p>Define what done means before work starts.</p></div><button className="text-button" onClick={() => setShowTaskForm(false)}>Close</button></div><form onSubmit={createTask} className="form-grid">
            <label className="wide">Task title<input name="title" required maxLength={200} placeholder="A clear, outcome-focused task" /></label>
            <label>Project<select name="projectId" required defaultValue=""><option value="" disabled>Select project</option>{state.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
            <label>Department<input name="department" maxLength={80} placeholder="Technology, Research…" /></label>
            <label>Assignee<input name="assignee" maxLength={120} placeholder="Unassigned" /></label>
            <label>Priority<select name="priority" defaultValue="medium"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
            <label>Due date<input name="dueDate" type="date" /></label>
            <label className="wide">Expected deliverable<textarea name="deliverable" required rows={2} maxLength={2000} placeholder="What concrete output must be produced?" /></label>
            <label className="wide">Acceptance criteria<textarea name="acceptanceCriteria" required rows={3} placeholder="One criterion per line" /></label>
            <label className="wide">Evidence required<textarea name="evidenceRequired" required rows={2} maxLength={2000} placeholder="What proof will demonstrate completion?" /></label>
            <label className="wide">Context<textarea name="description" rows={2} maxLength={4000} placeholder="Useful context and constraints" /></label>
            <div className="wide form-actions"><button className="button primary" type="submit">Save task</button><button className="button secondary" type="button" onClick={() => setShowTaskForm(false)}>Cancel</button></div>
          </form></section>}
          <section className="panel">{state.tasks.length ? <TaskTable tasks={sortedTasks} projectName={projectName} /> : <Empty title="No tasks recorded" detail="Capture work with clear acceptance criteria and evidence." />}</section>
        </section>}

        {view === "workforce" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">ORGANIZATION</p><h2>AI Workforce</h2><p className="subheading">Role profiles and planned capacity. A profile is not proof that an AI agent is active.</p></div><span className="local-pill">Profiles only</span></div>
          <div className="notice neutral"><span>AI employees are not yet connected to an execution runtime. Planned profiles describe intended roles only.</span></div>
          <section className="panel"><div className="record-list">{state.people.map((person) => <PersonRow key={person.id} person={person} />)}</div></section>
        </section>}

        {view === "decisions" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">FOUNDER AUTHORITY</p><h2>CEO Decisions</h2><p className="subheading">Decisions recorded for founder review.</p></div></div>
          <section className="panel">{state.decisions.length ? <div className="record-list">{state.decisions.map((item, index) => <div className="record-row" key={String(item.id ?? index)}><div className="record-main"><strong>{text(item.title)}</strong><p>{text(item.context, "No context supplied.")}</p></div><span className="status">{statusName(item.status)}</span></div>)}</div> : <Empty title="No decisions pending" detail="Decision workflows are not yet connected to AI recommendations or approval actions." />}</section>
        </section>}

        {view === "plans" && <section className="view-content"><div className="welcome-row"><div><p className="eyebrow">MANAGER COORDINATION</p><h2>Plans & Reviews</h2><p className="subheading">Planning briefs saved in this workspace.</p></div></div>
          <section className="panel">{state.plans.length ? <div className="record-list">{state.plans.map((item, index) => <div className="record-row" key={String(item.id ?? index)}><div className="record-main"><strong>{text(item.title)}</strong><p>{text(item.objective, "No objective supplied.")}</p></div><span className="status">{statusName(item.status)}</span></div>)}</div> : <Empty title="No planning briefs yet" detail="Manager orchestration and AI plan execution are not live yet." />}</section>
        </section>}

        <footer className="page-footer"><span>Company OS · Founder workspace</span><span>Local data only · Last saved state is stored on this device</span></footer>
      </main>
      <input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={importBackup} aria-label="Import Company OS backup" />
    </div>
  );
}

function Metric({ label, value, detail, tone = "normal" }: { label: string; value: number; detail: string; tone?: "normal" | "warning" }) {
  return <div className="metric-card"><span>{label}</span><strong className={tone === "warning" ? "metric-warning" : ""}>{value}</strong><small>{detail}</small></div>;
}
function Signal({ label, value }: { label: string; value: number }) {
  return <div className="signal-row"><span>{label}</span><strong>{value}</strong></div>;
}
function Empty({ title, detail, action, onClick }: { title: string; detail: string; action?: string; onClick?: () => void }) {
  return <div className="empty-state"><span className="empty-icon">◇</span><strong>{title}</strong><p>{detail}</p>{action && onClick && <button className="button secondary" onClick={onClick}>{action}</button>}</div>;
}
function ProjectRow({ project, taskCount }: { project: ProjectRecord; taskCount: number }) {
  return <div className="record-row"><div className="record-main"><strong>{project.name}</strong><p><span className="mono">{project.key}</span> · {taskCount} task{taskCount === 1 ? "" : "s"} · {text(project.description, "No description yet.")}</p></div><span className={"status status-" + String(project.status ?? "planning")}>{statusName(project.status)}</span></div>;
}
function TaskTable({ tasks, projectName }: { tasks: TaskRecord[]; projectName: (id: string) => string }) {
  return <div className="table-wrap"><table><thead><tr><th>Task</th><th>Project</th><th>Owner</th><th>Due</th><th>Status</th></tr></thead><tbody>{tasks.map((task) => <tr key={task.id}><td><strong>{task.title}</strong><small>{text(task.deliverable, "Deliverable not set")}</small></td><td>{projectName(task.projectId)}</td><td>{text(task.assignee, "Unassigned")}</td><td>{text(task.dueDate, "—")}</td><td><span className={"status status-" + String(task.status ?? "todo")}>{statusName(task.status)}</span></td></tr>)}</tbody></table></div>;
}
function PersonRow({ person }: { person: PersonRecord }) {
  const roleLevel = text(person.roleLevel, "specialist");
  return <div className="record-row person-row"><div className="avatar">{person.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div><div className="record-main"><strong>{person.name}</strong><p>{text(person.title)} · {text(person.department, "Unassigned")} · {text(person.responsibility, "Role charter not yet completed.")}</p><div className="tag-list"><span className="tag">{roleLevel}</span><span className="tag">{text(person.kind, "AI role")}</span>{(person.capabilities ?? []).slice(0, 4).map((capability) => <span className="tag" key={capability}>{capability}</span>)}</div></div><span className="status">{statusName(person.status)}</span></div>;
}
