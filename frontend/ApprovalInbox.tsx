import { useEffect, useState } from "react";

interface ApprovalContext { principalId: string; principalKind: string; organizationId: string; }
interface ApprovalItem {
  approval: {
    id: string; requesterPrincipalId: string; state: string; version: number;
    actionType: string | null; target: { resourceType: string; resourceId: string } | null;
    payloadHash: string | null; expiresAt: string | null; createdAt: string;
  };
  snapshot: {
    actionType: string; target: { resourceType: string; resourceId: string };
    payloadHash: string; previewHash: string | null; payloadSnapshot: string;
  } | null;
}
interface ApprovalEvent {
  id: string; fromState: string; toState: string; actorPrincipalId: string | null; actorKind: string;
  previousVersion: number; newVersion: number; reason: string; occurredAt: string;
}
interface InboxResponse { page: { items: ApprovalItem[]; total: number; limit: number; offset: number; }; }
async function readError(response: Response): Promise<string> {
  try { const body = await response.json() as { error?: { message?: string } }; return body.error?.message ?? "The approval request could not be completed."; }
  catch { return "The approval API returned an unreadable response."; }
}

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item)) : [];
}
function WorkspaceImportEvidence({ payloadSnapshot }: { payloadSnapshot: string }) {
  let parsed: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(payloadSnapshot);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid snapshot");
    parsed = value as Record<string, unknown>;
  } catch {
    return <p className="approval-warning">The import snapshot could not be safely rendered. Inspect the original immutable payload before deciding.</p>;
  }
  const source = parsed.sourceRecords && typeof parsed.sourceRecords === "object" ? parsed.sourceRecords as Record<string, unknown> : {};
  const mappings = parsed.principalMappings && typeof parsed.principalMappings === "object" ? parsed.principalMappings as Record<string, unknown> : {};
  const resolved = mappings.resolved && typeof mappings.resolved === "object" ? mappings.resolved as Record<string, unknown> : {};
  const decisions = records(parsed.decisions);
  const projects = records(source.projects);
  const tasks = records(source.tasks);
  const people = records(source.people);
  const projectOwners = resolved.projectOwnerPrincipalIds && typeof resolved.projectOwnerPrincipalIds === "object" ? resolved.projectOwnerPrincipalIds as Record<string, unknown> : {};
  const taskOwners = resolved.taskAccountableOwnerPrincipalIds && typeof resolved.taskAccountableOwnerPrincipalIds === "object" ? resolved.taskAccountableOwnerPrincipalIds as Record<string, unknown> : {};
  const preserved = records(resolved.preservedLocalOnlyReferences);
  const decisionFor = (kind: string, id: unknown) => decisions.find(decision => decision.sourceRecordKind === kind && decision.sourceRecordId === id);
  return <div className="workspace-import-evidence">
    <div className="approval-import-summary">
      <span><strong>{projects.length}</strong> projects</span>
      <span><strong>{tasks.length}</strong> tasks</span>
      <span><strong>{people.length}</strong> people</span>
      <span><strong>{decisions.length}</strong> reviewed decisions</span>
    </div>
    <h4>Project decisions</h4>
    {projects.length ? <ul>{projects.map(project => {
      const id = project.id;
      const decision = decisionFor("project", id);
      return <li key={String(id)}><strong>{String(project.name ?? id)}</strong> <span>{String(decision?.action ?? "No decision")}</span><small>Owner principal: {String(projectOwners[String(id)] ?? "Unresolved")} · Target: {String(decision?.targetRecordId ?? "New target")}</small></li>;
    })}</ul> : <p>No source projects.</p>}
    <h4>Task decisions</h4>
    {tasks.length ? <ul>{tasks.map(task => {
      const id = task.id;
      const decision = decisionFor("task", id);
      return <li key={String(id)}><strong>{String(task.title ?? id)}</strong> <span>{String(decision?.action ?? "No decision")}</span><small>Accountable owner: {String(taskOwners[String(id)] ?? "Not mapped")} · Parent project: {String(task.projectId ?? "Missing")}</small></li>;
    })}</ul> : <p>No source tasks.</p>}
    <h4>Preserved local-only references</h4>
    {preserved.length ? <ul>{preserved.map((item, index) => <li key={index}><strong>{String(item.recordKind)} · {String(item.field)}</strong><small>{String(item.localReference)} — {String(item.reason)}</small></li>)}</ul> : <p>None recorded.</p>}
    <p className="approval-meta">Imported tasks start as drafts. Local-only data is not silently converted into cloud assignments or project-manager roles.</p>
  </div>;
}
function TaskReadinessEvidence({ payloadSnapshot }: { payloadSnapshot: string }) {
  let payload: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(payloadSnapshot);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid snapshot");
    payload = value as Record<string, unknown>;
  } catch {
    return <p className="approval-warning">The task readiness snapshot could not be safely rendered. Do not approve it.</p>;
  }
  const task = payload.task && typeof payload.task === "object" && !Array.isArray(payload.task) ? payload.task as Record<string, unknown> : {};
  const source = payload.source && typeof payload.source === "object" && !Array.isArray(payload.source) ? payload.source as Record<string, unknown> : {};
  const criteria = records(task.acceptanceCriteria);
  return <div className="workspace-import-evidence">
    <div className="approval-import-summary">
      <span><strong>{String(task.riskLevel ?? source.riskLevel ?? "Unknown")}</strong> risk</span>
      <span><strong>v{String(task.version ?? "—")}</strong> task version</span>
      <span><strong>{String(task.state ?? "Unknown")}</strong> state</span>
    </div>
    <h4>Task contract</h4>
    <p><strong>{String(task.title ?? "Untitled task")}</strong></p>
    <p>{String(task.description ?? "No description supplied.")}</p>
    <p className="approval-meta">Task {String(task.id ?? "—")} · Project {String(task.projectId ?? "—")} · Accountable owner {String(task.accountableOwnerPrincipalId ?? "Missing")}</p>
    <p><strong>Accountable manager:</strong> {String(source.accountableManagerTitle ?? "Unknown")} · Profile {String(source.accountableManagerProfileId ?? "—")}</p>
    <h4>Source plan provenance</h4>
    <p>Plan {String(source.planId ?? "—")} · Work item {String(source.workItemId ?? "—")} · Source plan version {String(source.sourcePlanVersion ?? "—")}</p>
    <p>Department {String(source.departmentId ?? "—")} · Required capability {String(source.requiredCapability ?? "—")}</p>
    <p><strong>Deliverable:</strong> {String(source.deliverable ?? "Not supplied")}</p>
    <p><strong>Evidence required:</strong> {String(source.evidenceRequirement ?? "Not supplied")}</p>
    <p><strong>Suggested specialist (not assigned):</strong> {String(source.suggestedSpecialistTitle ?? "Unknown")} · Profile {String(source.suggestedSpecialistProfileId ?? "None")}</p>
    <h4>Acceptance criteria</h4>
    {criteria.length ? <ol>{criteria.map((criterion,index)=><li key={String(criterion.id ?? index)}>{String(criterion.description ?? "Unspecified criterion")}</li>)}</ol> : <p className="approval-warning">No acceptance criteria were captured.</p>}
    <p className="approval-meta">Approving this request moves the task from Draft to Ready in the same database transaction. It does not assign a specialist, admit execution or start work.</p>
  </div>;
}
function isExpiredApproval(approval: ApprovalItem["approval"]) { return approval.state === "requested" && Boolean(approval.expiresAt) && Date.parse(approval.expiresAt!) <= Date.now(); }

export function ApprovalInbox({ accessToken, context, executionConfigured }: { accessToken: string; context: ApprovalContext; executionConfigured: boolean }) {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [total, setTotal] = useState(0);
  const [approvedImports, setApprovedImports] = useState<ApprovalItem[]>([]);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const [executionError, setExecutionError] = useState("");
  const [executionNotice, setExecutionNotice] = useState("");
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [decisionDraft, setDecisionDraft] = useState<{ approvalId: string; outcome: "approved" | "rejected" | "changes_requested" } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [decisionFindings, setDecisionFindings] = useState("");
  const [histories, setHistories] = useState<Record<string, ApprovalEvent[]>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const headers = { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, accept: "application/json" };
    const requested = fetch("/api/v1/approvals?state=requested&limit=50&offset=" + offset, { headers, cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error(await readError(response)); return await response.json() as InboxResponse; });
    const approved = executionConfigured
      ? fetch("/api/v1/approvals?state=approved&limit=100&offset=0", { headers, cache: "no-store" })
          .then(async response => { if (!response.ok) throw new Error(await readError(response)); return await response.json() as InboxResponse; })
      : Promise.resolve({ page: { items: [], total: 0, limit: 100, offset: 0 } } as InboxResponse);
    Promise.all([requested, approved])
      .then(([requestedResult, approvedResult]) => {
        if (!active) return;
        setItems(current => offset === 0 ? requestedResult.page.items : [...current, ...requestedResult.page.items]);
        setTotal(requestedResult.page.total);
        setApprovedImports(approvedResult.page.items.filter(item =>
          item.approval.state === "approved" && item.approval.actionType === "company.workspace_import.commit"));
      })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "The approval inbox could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, context.organizationId, offset, refresh, executionConfigured]);
  const loadHistory = async (approvalRequestId: string) => {
    if (Object.prototype.hasOwnProperty.call(histories, approvalRequestId) || historyLoadingId) return;
    setHistoryLoadingId(approvalRequestId); setHistoryError("");
    try {
      const response = await fetch("/api/v1/approvals/" + approvalRequestId + "/events", {
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { events: ApprovalEvent[] };
      setHistories(current => ({ ...current, [approvalRequestId]: result.events }));
    } catch (reason) {
      setHistoryError(reason instanceof Error ? reason.message : "Approval history could not be loaded.");
    } finally { setHistoryLoadingId(null); }
  };
  const beginDecision = (item: ApprovalItem, outcome: "approved" | "rejected" | "changes_requested") => {
    const approval = item.approval;
    if (context.principalKind !== "human" || approval.requesterPrincipalId === context.principalId || busyId || isExpiredApproval(approval) || !item.snapshot) return;
    setDecisionDraft({ approvalId: approval.id, outcome });
    setDecisionReason("");
    setDecisionFindings("");
    setError("");
    setNotice("");
  };
  const submitDecision = async (item: ApprovalItem) => {
    const approval = item.approval;
    const draft = decisionDraft;
    if (!draft || draft.approvalId !== approval.id || busyId || isExpiredApproval(approval)) return;
    const reason = draft.outcome === "approved" ? null : decisionReason.trim();
    const findings = draft.outcome === "changes_requested" ? decisionFindings.split("\n").map(value => value.trim()).filter(Boolean) : [];
    if (draft.outcome !== "approved" && !reason) { setError("Add a reason so the requester understands the decision."); return; }
    if (draft.outcome === "changes_requested" && findings.length === 0) { setError("List at least one specific change required before sending this request back."); return; }
    setBusyId(approval.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/v1/approvals/" + approval.id, {
        method: "PATCH",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ expectedVersion: approval.version, command: { type: "decide", outcome: draft.outcome, reason, findings } }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice(draft.outcome === "approved" ? (approval.actionType === "task.ready" ? "CEO approved readiness. The task moved to Ready; no specialist was assigned and no work was executed." : "Approval recorded. No provider action was executed.") : draft.outcome === "changes_requested" ? (approval.actionType === "task.ready" ? "Changes requested. The task remains Draft; revise its contract before resubmitting." : "Changes requested.") : "Rejection recorded.");
      setDecisionDraft(null); setDecisionReason(""); setDecisionFindings("");
      setOffset(0); setItems([]); setRefresh(value => value + 1);
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "The decision could not be saved.");
    } finally { setBusyId(null); }
  };
  const executeImport = async (item: ApprovalItem) => {
    const approval = item.approval;
    if (!executionConfigured || context.principalKind !== "human" || !item.snapshot || executingId || busyId) return;
    if (!window.confirm("Execute this already-approved workspace import? The server will revalidate the approval, tenant memberships and target versions, then create or reuse the reviewed projects and tasks in one database transaction. Unsupported local-only fields will remain in the immutable ledger evidence.")) return;
    setExecutingId(approval.id); setExecutionError(""); setExecutionNotice("");
    try {
      const response = await fetch("/api/v1/workspace-imports/approval-requests/" + approval.id + "/execute", {
        method: "POST",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ expectedVersion: approval.version }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { execution?: { status?: string; records?: Array<{ outcome: string }> } };
      const records = result.execution?.records ?? [];
      const counts = records.reduce((total, record) => {
        if (record.outcome === "created") total.created += 1;
        else if (record.outcome === "reused") total.reused += 1;
        else if (record.outcome === "skipped") total.skipped += 1;
        return total;
      }, { created: 0, reused: 0, skipped: 0 });
      setExecutionNotice((["replayed", "reconciled"].includes(result.execution?.status ?? "") ? "Previously committed import reconciled" : "Import transaction committed") +
        `: ${counts.created} created, ${counts.reused} reused, ${counts.skipped} skipped. The approval is consumed.`);
      setOffset(0); setItems([]); setRefresh(value => value + 1);
    } catch (reason) {
      setExecutionError(reason instanceof Error ? reason.message : "The approved import could not be executed.");
    } finally { setExecutingId(null); }
  };
  return <section className="approval-inbox" aria-labelledby="approval-inbox-title">
    <div className="approval-inbox-heading"><div><span className="eyebrow">FOUNDER REVIEW · AUTHENTICATED CLOUD DATA</span><h3 id="approval-inbox-title">CEO approval inbox</h3><p>Review the exact immutable action snapshot before making a human decision. Task readiness approvals atomically move a task to Ready; they never assign a specialist or start work.</p></div>
      <button className="button secondary compact" type="button" onClick={() => { setDecisionDraft(null); setOffset(0); setItems([]); setRefresh(value => value + 1); }} disabled={loading || !!busyId || !!executingId}>Refresh</button></div>
    <div className="approval-inbox-count"><strong>{total}</strong><span>requests awaiting a decision</span></div>
    {loading && <p role="status">Loading approval requests…</p>}
    {error && <p className="auth-message error" role="alert">{error}</p>}
    {notice && <p className="auth-message success" role="status">{notice}</p>}
    {!loading && !error && items.length === 0 && <p className="approval-empty">No approval requests are waiting for review.</p>}
    <div className="approval-list">
      {items.map(item => {
        const approval = item.approval;
        const isRequester = approval.requesterPrincipalId === context.principalId;
        const expired = isExpiredApproval(approval);
        const canDecide = context.principalKind === "human" && !isRequester && !expired;
        return <article className="approval-card" key={approval.id}>
          <div className="approval-card-top"><div><strong>{approval.actionType ?? "Approval request"}</strong><span>{approval.target ? approval.target.resourceType + " · " + approval.target.resourceId : "Target not recorded"}</span></div><span className="approval-version">v{approval.version}</span></div>
          <p className="approval-meta">Submitted {new Date(approval.createdAt).toLocaleString()} · Expires {approval.expiresAt ? new Date(approval.expiresAt).toLocaleString() : "not set"}</p>
          {expired && <p className="approval-warning">This request has expired. It cannot be approved; the requester may submit a fresh task snapshot.</p>}
          <p className="approval-digest">Payload digest: <code>{approval.payloadHash ?? "Not available"}</code></p>
          {item.snapshot ? <details className="approval-evidence"><summary>Inspect immutable action payload</summary><p className="approval-meta">Structured import review is shown below the original approval evidence.</p>{approval.actionType === "company.workspace_import.commit" ? <WorkspaceImportEvidence payloadSnapshot={item.snapshot.payloadSnapshot} /> : approval.actionType === "task.ready" ? <TaskReadinessEvidence payloadSnapshot={item.snapshot.payloadSnapshot} /> : null}<details className="approval-evidence-raw"><summary>View original immutable JSON</summary><pre>{item.snapshot.payloadSnapshot}</pre></details>{item.snapshot.previewHash && <small>Preview digest: {item.snapshot.previewHash}</small>}</details> : <p className="approval-meta">Immutable payload snapshot is not available; do not approve this request.</p>}
          <div className="approval-history-control"><button className="text-button" type="button" onClick={() => void loadHistory(approval.id)} disabled={historyLoadingId === approval.id}>{historyLoadingId === approval.id ? "Loading history…" : histories[approval.id] ? "History loaded" : "Load decision history"}</button></div>
          {historyError && <p className="auth-message error" role="alert">{historyError}</p>}
          {histories[approval.id] && <ol className="approval-history">{histories[approval.id].length ? histories[approval.id].map(event => <li key={event.id}><div><strong>{event.fromState.replaceAll("_"," ")} → {event.toState.replaceAll("_"," ")}</strong><span>v{event.previousVersion} → v{event.newVersion} · {new Date(event.occurredAt).toLocaleString()}</span></div><p>{event.reason}</p><small>{event.actorKind} · {event.actorPrincipalId ?? "System actor"}</small></li>) : <li className="approval-no-history">No state transitions have been recorded yet.</li>}</ol>}
          {isRequester && <p className="approval-warning">You submitted this request. A different authorized human must decide it.</p>}
          {context.principalKind !== "human" && <p className="approval-warning">Only a verified human principal can make this decision.</p>}
          {decisionDraft?.approvalId === approval.id && <div className="approval-decision-panel" role="group" aria-label="Confirm CEO decision">
            <strong>{decisionDraft.outcome === "approved" ? (approval.actionType === "task.ready" ? "Approve readiness and move task to Ready" : "Approve this request") : decisionDraft.outcome === "changes_requested" ? "Request changes from the owner" : "Reject this request"}</strong>
            {decisionDraft.outcome === "approved" ? <p>{approval.actionType === "task.ready" ? "This atomically moves the task from Draft to Ready. It does not assign a specialist or start execution." : "This records the approval decision. Any external action remains separately gated."}</p> : <>
              <label>Decision reason<textarea rows={2} value={decisionReason} onChange={event => setDecisionReason(event.target.value)} placeholder="Explain why this decision is being made" /></label>
              {decisionDraft.outcome === "changes_requested" && <label>Specific changes required<textarea rows={4} value={decisionFindings} onChange={event => setDecisionFindings(event.target.value)} placeholder="List each required change on a separate line" /></label>}
            </>}
            <div className="approval-actions">
              <button className="button primary compact" type="button" onClick={() => void submitDecision(item)} disabled={!!busyId}>{busyId === approval.id ? "Saving…" : decisionDraft.outcome === "approved" ? (approval.actionType === "task.ready" ? "Confirm & mark Ready" : "Confirm approval") : decisionDraft.outcome === "changes_requested" ? "Send changes request" : "Confirm rejection"}</button>
              <button className="button secondary compact" type="button" onClick={() => setDecisionDraft(null)} disabled={!!busyId}>Cancel</button>
            </div>
          </div>}
          <div className="approval-actions"><button className="button primary compact" type="button" onClick={() => beginDecision(item, "approved")} disabled={!canDecide || !item.snapshot || !!busyId || decisionDraft?.approvalId === approval.id}>{busyId === approval.id ? "Saving…" : approval.actionType === "task.ready" ? "Approve & mark Ready" : "Approve"}</button>
            <button className="button secondary compact" type="button" onClick={() => beginDecision(item, "changes_requested")} disabled={!canDecide || !item.snapshot || !!busyId || decisionDraft?.approvalId === approval.id}>Request changes</button><button className="button secondary compact" type="button" onClick={() => beginDecision(item, "rejected")} disabled={!canDecide || !item.snapshot || !!busyId || decisionDraft?.approvalId === approval.id}>Reject</button></div>
        </article>;
      })}
    </div>
    {items.length < total && <button className="button secondary compact" type="button" onClick={() => setOffset(value => value + 50)} disabled={loading}>Load more requests</button>}
    <section className="approved-imports" aria-labelledby="approved-imports-title">
      <div className="approval-inbox-heading"><div><span className="eyebrow">HUMAN-AUTHORIZED EXECUTION</span><h3 id="approved-imports-title">Approved imports ready to execute</h3><p>Only approved workspace imports appear here. Execution is a separate, explicit action and is revalidated by the server.</p></div></div>
      {executionNotice && <p className="auth-message success" role="status">{executionNotice}</p>}
      {executionError && <p className="auth-message error" role="alert">{executionError}</p>}
      {!executionConfigured && <p className="approval-warning">Execution is not configured on this server. No import writes can be started from this screen.</p>}
      {executionConfigured && context.principalKind !== "human" && <p className="approval-warning">Only a verified human principal can request import execution.</p>}
      {executionConfigured && approvedImports.length === 0 && <p className="approval-empty">No approved workspace imports are waiting for execution.</p>}
      {approvedImports.map(item => {
        const approval = item.approval;
        const canExecute = executionConfigured && context.principalKind === "human" && !!item.snapshot && !executingId && !busyId;
        return <article className="approval-card" key={approval.id}>
          <div className="approval-card-top"><div><strong>{approval.actionType ?? "Workspace import"}</strong><span>{approval.target ? approval.target.resourceType + " · " + approval.target.resourceId : "Target not recorded"}</span></div><span className="approval-version">v{approval.version}</span></div>
          <p className="approval-meta">Approved request · Expires {approval.expiresAt ? new Date(approval.expiresAt).toLocaleString() : "not set"}</p>
          <p className="approval-digest">Payload digest: <code>{approval.payloadHash ?? "Not available"}</code></p>
          {item.snapshot ? <details className="approval-evidence"><summary>Inspect approved import evidence</summary><WorkspaceImportEvidence payloadSnapshot={item.snapshot.payloadSnapshot} /><details className="approval-evidence-raw"><summary>View original immutable JSON</summary><pre>{item.snapshot.payloadSnapshot}</pre></details></details> : <p className="approval-warning">The immutable snapshot is missing. Execution is disabled.</p>}
          <div className="approval-actions"><button className="button primary compact" type="button" onClick={() => void executeImport(item)} disabled={!canExecute}>{executingId === approval.id ? "Executing…" : "Execute approved import"}</button></div>
        </article>;
      })}
    </section>
    <p className="approval-footnote">Human decisions and execution are separate. Execution uses one tenant transaction, rechecks the approval and target versions, records immutable ledger evidence, and never retries an unknown COMMIT blindly.</p>
  </section>;
}
