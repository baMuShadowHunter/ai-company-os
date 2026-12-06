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
export function ApprovalInbox({ accessToken, context }: { accessToken: string; context: ApprovalContext }) {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [histories, setHistories] = useState<Record<string, ApprovalEvent[]>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const headers = { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, accept: "application/json" };
    fetch("/api/v1/approvals?state=requested&limit=50&offset=" + offset, { headers, cache: "no-store" })
      .then(async response => { if (!response.ok) throw new Error(await readError(response)); return await response.json() as InboxResponse; })
      .then(result => { if (!active) return; setItems(current => offset === 0 ? result.page.items : [...current, ...result.page.items]); setTotal(result.page.total); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "The approval inbox could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, context.organizationId, offset, refresh]);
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
  const decide = async (item: ApprovalItem, outcome: "approved" | "rejected") => {
    const approval = item.approval;
    if (context.principalKind !== "human" || approval.requesterPrincipalId === context.principalId || busyId) return;
    const reason = outcome === "rejected" ? window.prompt("Why are you rejecting this request?") : null;
    if (outcome === "rejected" && (!reason || !reason.trim())) return;
    if (outcome === "approved" && !window.confirm("Approve this exact, immutable action snapshot? This records your decision; it does not execute the action.")) return;
    setBusyId(approval.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/v1/approvals/" + approval.id, {
        method: "PATCH",
        headers: { authorization: "Bearer " + accessToken, "x-organization-id": context.organizationId, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ expectedVersion: approval.version, command: { type: "decide", outcome, reason, findings: [] } }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice(outcome === "approved" ? "Approval recorded. No provider action was executed." : "Rejection recorded.");
      setOffset(0); setItems([]); setRefresh(value => value + 1);
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "The decision could not be saved.");
    } finally { setBusyId(null); }
  };
  return <section className="approval-inbox" aria-labelledby="approval-inbox-title">
    <div className="approval-inbox-heading"><div><span className="eyebrow">FOUNDER REVIEW · AUTHENTICATED CLOUD DATA</span><h3 id="approval-inbox-title">CEO approval inbox</h3><p>Review the exact immutable action snapshot before making a human decision. Approval does not execute the action.</p></div>
      <button className="button secondary compact" type="button" onClick={() => { setOffset(0); setItems([]); setRefresh(value => value + 1); }} disabled={loading || !!busyId}>Refresh</button></div>
    <div className="approval-inbox-count"><strong>{total}</strong><span>requests awaiting a decision</span></div>
    {loading && <p role="status">Loading approval requests…</p>}
    {error && <p className="auth-message error" role="alert">{error}</p>}
    {notice && <p className="auth-message success" role="status">{notice}</p>}
    {!loading && !error && items.length === 0 && <p className="approval-empty">No approval requests are waiting for review.</p>}
    <div className="approval-list">
      {items.map(item => {
        const approval = item.approval;
        const isRequester = approval.requesterPrincipalId === context.principalId;
        const canDecide = context.principalKind === "human" && !isRequester;
        return <article className="approval-card" key={approval.id}>
          <div className="approval-card-top"><div><strong>{approval.actionType ?? "Approval request"}</strong><span>{approval.target ? approval.target.resourceType + " · " + approval.target.resourceId : "Target not recorded"}</span></div><span className="approval-version">v{approval.version}</span></div>
          <p className="approval-meta">Submitted {new Date(approval.createdAt).toLocaleString()} · Expires {approval.expiresAt ? new Date(approval.expiresAt).toLocaleString() : "not set"}</p>
          <p className="approval-digest">Payload digest: <code>{approval.payloadHash ?? "Not available"}</code></p>
          {item.snapshot ? <details className="approval-evidence"><summary>Inspect immutable action payload</summary><p className="approval-meta">Structured import review is shown below the original approval evidence.</p>{approval.actionType === "company.workspace_import.commit" ? <WorkspaceImportEvidence payloadSnapshot={item.snapshot.payloadSnapshot} /> : null}<details className="approval-evidence-raw"><summary>View original immutable JSON</summary><pre>{item.snapshot.payloadSnapshot}</pre></details>{item.snapshot.previewHash && <small>Preview digest: {item.snapshot.previewHash}</small>}</details> : <p className="approval-meta">Immutable payload snapshot is not available; do not approve this request.</p>}
          <div className="approval-history-control"><button className="text-button" type="button" onClick={() => void loadHistory(approval.id)} disabled={historyLoadingId === approval.id}>{historyLoadingId === approval.id ? "Loading history…" : histories[approval.id] ? "History loaded" : "Load decision history"}</button></div>
          {historyError && <p className="auth-message error" role="alert">{historyError}</p>}
          {histories[approval.id] && <ol className="approval-history">{histories[approval.id].length ? histories[approval.id].map(event => <li key={event.id}><div><strong>{event.fromState.replaceAll("_"," ")} → {event.toState.replaceAll("_"," ")}</strong><span>v{event.previousVersion} → v{event.newVersion} · {new Date(event.occurredAt).toLocaleString()}</span></div><p>{event.reason}</p><small>{event.actorKind} · {event.actorPrincipalId ?? "System actor"}</small></li>) : <li className="approval-no-history">No state transitions have been recorded yet.</li>}</ol>}
          {isRequester && <p className="approval-warning">You submitted this request. A different authorized human must decide it.</p>}
          {context.principalKind !== "human" && <p className="approval-warning">Only a verified human principal can make this decision.</p>}
          <div className="approval-actions"><button className="button primary compact" type="button" onClick={() => void decide(item, "approved")} disabled={!canDecide || !item.snapshot || !!busyId}>{busyId === approval.id ? "Saving…" : "Approve"}</button>
            <button className="button secondary compact" type="button" onClick={() => void decide(item, "rejected")} disabled={!canDecide || !item.snapshot || !!busyId}>Reject</button></div>
        </article>;
      })}
    </div>
    {items.length < total && <button className="button secondary compact" type="button" onClick={() => setOffset(value => value + 50)} disabled={loading}>Load more requests</button>}
    <p className="approval-footnote">Decisions are version-checked and recorded in the append-only approval history. The action broker and execution runtime are separate; this screen cannot run an approved action.</p>
  </section>;
}
