import { useEffect, useMemo, useState, type FormEvent } from "react";

interface ProjectOption { id: string; key: string; name: string; status: string; }
interface PlanningContext { principalKind: string; organizationId: string; }
interface ManagerProfileView { id: string; title: string; level: string; departmentId: string; status: string; capabilities: string[]; }
type DecisionOutcome = "approved" | "rejected" | "changes_requested";
interface PlanDecision {
  outcome: DecisionOutcome; decidedByPrincipalId: string; decidedAt: string;
  reason: string; findings: string[];
}
interface WorkItem {
  id: string; title: string; departmentId: string; accountableManagerProfileId: string;
  assignedSpecialistProfileId: string; requiredCapability: string; deliverable: string;
  acceptanceCriteria: string[]; evidenceRequirement: string; dependencies: string[];
  riskLevel: "low" | "medium" | "high"; requiresCeoApproval: boolean;
}
interface PlanDraft {
  id: string; state: "awaiting_ceo_review" | DecisionOutcome; version: number;
  proposedByPrincipalId: string; managerProfileId: string; highRiskApprovalRequired: boolean;
  decision: PlanDecision | null; draftTasksCreatedAt: string | null; draftTasksCreatedByPrincipalId: string | null; draftTasksCreatedCount: number | null; createdAt: string;
  plan: { id: string; goal: string; workItems: WorkItem[] };
}
interface PlanListResponse { ok: true; items: PlanDraft[]; profiles: ManagerProfileView[]; canDecide: boolean; canCreateDraftTasks: boolean; }
async function errorMessage(response: Response): Promise<string> {
  try { const body = await response.json() as { error?: { message?: string } }; return body.error?.message ?? "The manager planning request failed."; }
  catch { return "The manager planning API returned an unreadable response."; }
}
const decisionLabel: Record<DecisionOutcome | "awaiting_ceo_review", string> = {
  awaiting_ceo_review: "Awaiting CEO review", approved: "Approved", rejected: "Rejected", changes_requested: "Changes requested",
};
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
  const [canDecide, setCanDecide] = useState(false);
  const [canCreateDraftTasks, setCanCreateDraftTasks] = useState(false);
  const [draftTaskBusyId, setDraftTaskBusyId] = useState("");
  const [confirmDraftTaskPlanId, setConfirmDraftTaskPlanId] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [decisionBusyId, setDecisionBusyId] = useState("");
  const [activeDecisionPlanId, setActiveDecisionPlanId] = useState("");
  const [decisionOutcome, setDecisionOutcome] = useState<DecisionOutcome>("approved");
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionFindings, setDecisionFindings] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!activeProjects.some(project => project.id === projectId)) setProjectId(activeProjects[0]?.id ?? "");
  }, [activeProjects, projectId]);

  useEffect(() => {
    if (!planningAvailable || !projectId) { setDrafts([]); setProfiles([]); setCanDecide(false); setCanCreateDraftTasks(false); return; }
    let active = true;
    setLoading(true);
    fetch(`/api/v1/projects/${encodeURIComponent(projectId)}/manager-plans`, {
      headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, accept: "application/json" },
      cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw new Error(await errorMessage(response));
      return await response.json() as PlanListResponse;
    }).then(result => {
      if (!active) return;
      setDrafts(result.items); setProfiles(result.profiles ?? []); setCanDecide(result.canDecide === true); setCanCreateDraftTasks(result.canCreateDraftTasks === true);
    }).catch(reason => {
      if (active) { setDrafts([]); setProfiles([]); setCanDecide(false); setCanCreateDraftTasks(false); setError(reason instanceof Error ? reason.message : "Manager proposals could not be loaded."); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, context.organizationId, planningAvailable, projectId, refreshKey]);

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

  const submitDecision = async (event: FormEvent<HTMLFormElement>, draft: PlanDraft) => {
    event.preventDefault();
    if (!canDecide || draft.state !== "awaiting_ceo_review" || decisionBusyId) return;
    const findings = decisionFindings.split("\n").map(item => item.trim()).filter(Boolean);
    if (!decisionReason.trim()) { setError("Add a reason so the CEO decision has an auditable explanation."); return; }
    if (decisionOutcome === "changes_requested" && findings.length === 0) {
      setError("Add at least one actionable finding when requesting changes."); return;
    }
    setDecisionBusyId(draft.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/v1/manager-plans/${encodeURIComponent(draft.id)}/decision`, {
        method: "PATCH",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ expectedVersion: draft.version, outcome: decisionOutcome, reason: decisionReason.trim(), findings }),
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      const result = await response.json() as { ok: true; plan: PlanDraft };
      setDrafts(current => current.map(item => item.id === draft.id ? result.plan : item));
      setActiveDecisionPlanId(""); setDecisionReason(""); setDecisionFindings("");
      setNotice(`CEO decision recorded: ${decisionLabel[result.plan.state]}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The CEO decision could not be recorded.");
      setRefreshKey(value => value + 1);
    } finally { setDecisionBusyId(""); }
  };

  const createDraftTasks = async (draft: PlanDraft) => {
    if (!canCreateDraftTasks || draft.state !== "approved" || draft.draftTasksCreatedAt || draftTaskBusyId || confirmDraftTaskPlanId !== draft.id) return;
    setDraftTaskBusyId(draft.id); setConfirmDraftTaskPlanId(""); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/v1/manager-plans/${encodeURIComponent(draft.id)}/draft-tasks`, {
        method: "POST",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ expectedVersion: draft.version }),
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      const result = await response.json() as { ok: true; conversion: { plan: PlanDraft; tasks: { id: string; title: string; state: string; assigneePrincipalId: string | null }[]; alreadyCreated: boolean } };
      setDrafts(current => current.map(item => item.id === draft.id ? result.conversion.plan : item));
      setNotice(result.conversion.alreadyCreated
        ? "This plan was already converted. Existing draft tasks were returned; no duplicates were created."
        : `Created ${result.conversion.tasks.length} unassigned draft ${result.conversion.tasks.length === 1 ? "task" : "tasks"}. They remain in Draft; no specialist was assigned and no work was executed.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Draft tasks could not be created atomically.");
      setRefreshKey(value => value + 1);
    } finally { setDraftTaskBusyId(""); }
  };

  const profileLabel = (id: string) => {
    const profile = profiles.find(item => item.id === id);
    return profile ? `${profile.title} · ${profile.level}` : `Unresolved profile · ${id}`;
  };

  return <section className="manager-plan-panel" aria-labelledby="manager-plan-title">
    <div className="manager-plan-heading">
      <div><span className="eyebrow">AI MANAGER WORK PLANNING</span><h3 id="manager-plan-title">Manager proposals</h3>
        <p>Review the proposed outcome, accountable manager, specialist capability, dependencies, acceptance criteria and evidence before making a decision.</p></div>
    </div>
    {!planningAvailable && <p className="approval-warning">Manager planning is not available in this server configuration. The authenticated project/workforce database service is not connected.</p>}
    {planningAvailable && activeProjects.length === 0 && <p className="approval-empty">No active cloud projects are available for planning.</p>}
    {planningAvailable && activeProjects.length > 0 && <>
      <label className="manager-plan-field">Project
        <select value={projectId} onChange={event => { setProjectId(event.target.value); setNotice(""); setError(""); setActiveDecisionPlanId(""); }}>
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
          <div className="manager-plan-card-top">
            <span className={`manager-plan-state manager-plan-state-${draft.state}`}>{decisionLabel[draft.state]}</span>
            <span>Version {draft.version} · {new Date(draft.createdAt).toLocaleString()}</span>
          </div>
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
          {draft.draftTasksCreatedAt && <section className="manager-plan-decision" aria-label="Draft task conversion status">
            <h5>{draft.draftTasksCreatedCount} draft {draft.draftTasksCreatedCount === 1 ? "task" : "tasks"} created</h5>
            <p><strong>Created:</strong> {new Date(draft.draftTasksCreatedAt).toLocaleString()}</p>
            <p><strong>Created by principal:</strong> <code>{draft.draftTasksCreatedByPrincipalId}</code></p>
            <p className="manager-plan-boundary">Tasks were created unassigned in Draft state. No specialist dispatch or execution was started.</p>
          </section>}
          {draft.decision && <section className="manager-plan-decision" aria-label="Recorded CEO decision">
            <h5>{decisionLabel[draft.decision.outcome]}</h5>
            <p><strong>Reason:</strong> {draft.decision.reason}</p>
            <p><strong>Recorded:</strong> {new Date(draft.decision.decidedAt).toLocaleString()}</p>
            <p><strong>Reviewer principal:</strong> <code>{draft.decision.decidedByPrincipalId}</code></p>
            {draft.decision.findings.length > 0 && <><strong>Required changes</strong><ul>{draft.decision.findings.map((finding, index) => <li key={index}>{finding}</li>)}</ul></>}
            {draft.state === "approved" && <p className="manager-plan-boundary">Approval records the decision only. Draft-task creation is a separate explicit action; specialist assignment and execution remain separate gated steps.</p>}
            {draft.state !== "approved" && <p className="manager-plan-boundary">This proposal is closed. Submit a new manager proposal after addressing the decision.</p>}
          </section>}
          {draft.state === "awaiting_ceo_review" && canDecide && <div className="manager-plan-decision-actions">
            {activeDecisionPlanId !== draft.id ? <button className="button primary compact" type="button" onClick={() => { setActiveDecisionPlanId(draft.id); setDecisionOutcome("approved"); setDecisionReason(""); setDecisionFindings(""); setError(""); }}>Review decision</button> :
              <form className="manager-plan-decision-form" onSubmit={event => void submitDecision(event, draft)}>
                <h5>CEO decision</h5>
                <p>Record the decision and rationale. Approval does not start work or create tasks.</p>
                <label className="manager-plan-field">CEO decision outcome
                  <select value={decisionOutcome} onChange={event => setDecisionOutcome(event.target.value as DecisionOutcome)}>
                    <option value="approved">Approve proposal</option>
                    <option value="rejected">Reject proposal</option>
                    <option value="changes_requested">Request changes</option>
                  </select>
                </label>
                <label className="manager-plan-field">Reason *
                  <textarea value={decisionReason} onChange={event => setDecisionReason(event.target.value)} maxLength={4000} rows={3} required placeholder="Explain the decision so the manager and future reviewers understand why…" />
                </label>
                {decisionOutcome === "changes_requested" && <label className="manager-plan-field">Actionable findings * (one per line)
                  <textarea value={decisionFindings} onChange={event => setDecisionFindings(event.target.value)} maxLength={6000} rows={4} required placeholder="What must change before a new proposal can be considered?" />
                </label>}
                <div className="manager-plan-decision-buttons">
                  <button className="button primary compact" type="submit" disabled={decisionBusyId === draft.id || !decisionReason.trim()}>{decisionBusyId === draft.id ? "Recording…" : "Submit CEO decision"}</button>
                  <button className="button secondary compact" type="button" disabled={decisionBusyId === draft.id} onClick={() => setActiveDecisionPlanId("")}>Cancel</button>
                </div>
              </form>}
          </div>}
          {draft.state === "approved" && !draft.draftTasksCreatedAt && canCreateDraftTasks && <div className="manager-plan-decision-actions">
            {confirmDraftTaskPlanId !== draft.id ? <button className="button primary compact" type="button" disabled={Boolean(draftTaskBusyId)} onClick={() => setConfirmDraftTaskPlanId(draft.id)}>Create unassigned draft tasks</button> :
              <div className="manager-plan-decision-form" role="group" aria-label="Confirm draft task creation">
                <h5>Confirm draft task creation</h5>
                <p>This will create {draft.plan.workItems.length} unassigned draft tasks with accountable managers, acceptance criteria and dependency links. No specialist will be assigned and no work will be executed.</p>
                <div className="manager-plan-decision-buttons">
                  <button className="button primary compact" type="button" disabled={Boolean(draftTaskBusyId)} onClick={() => void createDraftTasks(draft)}>Confirm and create draft tasks</button>
                  <button className="button secondary compact" type="button" disabled={Boolean(draftTaskBusyId)} onClick={() => setConfirmDraftTaskPlanId("")}>Cancel</button>
                </div>
              </div>}
            <p className="manager-plan-boundary">The suggested specialist remains a suggestion. Tasks stay in Draft until separately progressed through the task workflow.</p>
          </div>}
          {draft.state === "approved" && !draft.draftTasksCreatedAt && !canCreateDraftTasks && <p className="manager-plan-boundary">Approved plan is read-only. Draft-task creation requires the separate Founder & CEO task-creation permission.</p>}
          {draft.state === "awaiting_ceo_review" && !canDecide && <p className="manager-plan-boundary">Read-only proposal. CEO decision controls appear only for a human principal with the explicit Founder & CEO decision permission.</p>}
        </article>)}
      </div>
    </>}
  </section>;
}
