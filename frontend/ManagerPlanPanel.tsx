import { useEffect, useMemo, useState, type FormEvent } from "react";

interface ProjectOption { id: string; key: string; name: string; status: string; }
interface PlanningContext { principalKind: string; organizationId: string; }
interface ManagerProfileView { id: string; title: string; level: string; departmentId: string; status: string; capabilities: string[]; }
interface WorkItem {
  id: string; title: string; departmentId: string; accountableManagerProfileId: string;
  assignedSpecialistProfileId: string; requiredCapability: string; deliverable: string;
  acceptanceCriteria: string[]; evidenceRequirement: string; dependencies: string[];
  riskLevel: "low" | "medium" | "high"; requiresCeoApproval: boolean;
}
interface PlanDraft {
  id: string; state: "awaiting_ceo_review"; managerProfileId: string; highRiskApprovalRequired: boolean;
  createdAt: string; plan: { id: string; goal: string; workItems: WorkItem[] };
}
interface PlanListResponse { ok: true; items: PlanDraft[]; profiles: ManagerProfileView[]; }
async function errorMessage(response: Response): Promise<string> {
  try { const body = await response.json() as { error?: { message?: string } }; return body.error?.message ?? "The manager planning request failed."; }
  catch { return "The manager planning API returned an unreadable response."; }
}
export function ManagerPlanPanel({ accessToken, context, projects, planningAvailable, geminiConfigured }: {
  accessToken: string;
  context: PlanningContext;
  projects: readonly ProjectOption[];
  planningAvailable: boolean;
  geminiConfigured: boolean;
}) {
  const activeProjects = useMemo(() => projects.filter(project => project.status === "active"), [projects]);
  const [projectId, setProjectId] = useState("");
  const [goal, setGoal] = useState("");
  const [constraints, setConstraints] = useState("");
  const [drafts, setDrafts] = useState<PlanDraft[]>([]);
  const [profiles, setProfiles] = useState<ManagerProfileView[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!activeProjects.some(project => project.id === projectId)) setProjectId(activeProjects[0]?.id ?? "");
  }, [activeProjects, projectId]);

  useEffect(() => {
    if (!planningAvailable || !projectId) { setDrafts([]); setProfiles([]); return; }
    let active = true;
    setLoading(true); setError("");
    fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/manager-plans`, {
      headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, accept: "application/json" },
      cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw new Error(await errorMessage(response));
      return await response.json() as PlanListResponse;
    }).then(result => {
      if (!active) return;
      setDrafts(result.items); setProfiles(result.profiles ?? []);
    }).catch(reason => {
      if (active) { setDrafts([]); setProfiles([]); setError(reason instanceof Error ? reason.message : "Manager proposals could not be loaded."); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, context.organizationId, planningAvailable, projectId]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!planningAvailable || !geminiConfigured || context.principalKind !== "human" || !projectId || !goal.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/manager-plans`, {
        method: "POST",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ goal: goal.trim(), ...(constraints.trim() ? { constraints: constraints.trim() } : {}) }),
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      const result = await response.json() as { ok: true; draft: PlanDraft };
      setDrafts(current => [result.draft, ...current.filter(item => item.id !== result.draft.id)]);
      setGoal(""); setConstraints("");
      setNotice("Manager proposal saved for CEO review. No tasks were created or executed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The manager proposal could not be saved.");
    } finally { setBusy(false); }
  };

  const profileLabel = (id: string) => {
    const profile = profiles.find(item => item.id === id);
    return profile ? `${profile.title} · ${profile.level}` : `Unresolved profile · ${id}`;
  };

  return <section className="manager-plan-panel" aria-labelledby="manager-plan-title">
    <div className="manager-plan-heading">
      <div><span className="eyebrow">AI MANAGER WORK PLANNING</span><h3 id="manager-plan-title">Manager proposals</h3>
        <p>Generate a project-scoped proposal from current tasks and active workforce capabilities. Every proposal remains subject to CEO review.</p></div>
    </div>
    {!planningAvailable && <p className="approval-warning">Manager planning is not available in this server configuration. The authenticated project/workforce database service is not connected.</p>}
    {planningAvailable && activeProjects.length === 0 && <p className="approval-empty">No active cloud projects are available for planning.</p>}
    {planningAvailable && activeProjects.length > 0 && <>
      <label className="manager-plan-field">Project
        <select value={projectId} onChange={event => { setProjectId(event.target.value); setNotice(""); }}>
          {activeProjects.map(project => <option key={project.id} value={project.id}>{project.name} · {project.key}</option>)}
        </select>
      </label>
      {context.principalKind !== "human" && <p className="approval-warning">Only a verified human principal can request an AI manager proposal from this CEO workspace.</p>}
      {!geminiConfigured && <p className="approval-warning">Gemini planning is not configured. Set GEMINI_API_KEY and GEMINI_MODEL on the server; no model request will be sent.</p>}
      {context.principalKind === "human" && geminiConfigured && <form className="manager-plan-form" onSubmit={submit}>
        <label className="manager-plan-field">Company or project goal
          <input value={goal} onChange={event => setGoal(event.target.value)} maxLength={4000} required placeholder="What outcome should the manager plan achieve?" />
        </label>
        <label className="manager-plan-field">Constraints and decision boundaries
          <textarea value={constraints} onChange={event => setConstraints(event.target.value)} maxLength={8000} rows={3} placeholder="Deadlines, budget limits, approval gates or work that must not be attempted…" />
        </label>
        <button className="button primary compact" type="submit" disabled={busy || !goal.trim()}>{busy ? "Preparing proposal…" : "Ask AI manager to propose a plan"}</button>
      </form>}
      {notice && <p className="auth-message success" role="status">{notice}</p>}
      {error && <p className="auth-message error" role="alert">{error}</p>}
      <div className="manager-plan-list">
        <div className="manager-plan-list-heading"><h4>Saved proposals</h4><span>{drafts.length}</span></div>
        {loading && <p className="approval-empty">Loading project proposals…</p>}
        {!loading && drafts.length === 0 && <p className="approval-empty">No manager proposals have been saved for this project.</p>}
        {drafts.map(draft => <article className="manager-plan-card" key={draft.id}>
          <div className="manager-plan-card-top"><span className="approval-version">Awaiting CEO review</span><span>{new Date(draft.createdAt).toLocaleString()}</span></div>
          <h4>{draft.plan.goal}</h4>
          <p className="manager-plan-meta">Proposing manager: {profileLabel(draft.managerProfileId)} · {draft.plan.workItems.length} proposed work items</p>
          {draft.highRiskApprovalRequired && <p className="approval-warning">This proposal contains high-risk work and requires a separate CEO approval before execution.</p>}
          <ol className="manager-plan-work-items">
            {draft.plan.workItems.map(item => <li key={item.id}>
              <strong>{item.title}</strong>
              <span>{item.departmentId} · {item.riskLevel} risk · {item.requiresCeoApproval ? "CEO approval required" : "standard review"}</span>
              <p>Accountable: {profileLabel(item.accountableManagerProfileId)}</p>
              <p>Specialist: {profileLabel(item.assignedSpecialistProfileId)} · Capability: {item.requiredCapability}</p>
              <p>Deliverable: {item.deliverable}</p>
              <p>Acceptance: {item.acceptanceCriteria.join("; ")}</p>
              <p>Evidence: {item.evidenceRequirement}</p>
              {item.dependencies.length > 0 && <p>Dependencies: {item.dependencies.join(", ")}</p>}
            </li>)}
          </ol>
          <p className="approval-footnote">Proposal only. CEO approve/reject controls and task execution are not enabled yet; no work was created by saving this plan.</p>
        </article>)}
      </div>
    </>}
  </section>;
}
