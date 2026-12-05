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
interface InboxResponse { page: { items: ApprovalItem[]; total: number; limit: number; offset: number; }; }
async function readError(response: Response): Promise<string> {
  try { const body = await response.json() as { error?: { message?: string } }; return body.error?.message ?? "The approval request could not be completed."; }
  catch { return "The approval API returned an unreadable response."; }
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
          {item.snapshot ? <details className="approval-evidence"><summary>Inspect immutable action payload</summary><pre>{item.snapshot.payloadSnapshot}</pre>{item.snapshot.previewHash && <small>Preview digest: {item.snapshot.previewHash}</small>}</details> : <p className="approval-meta">Immutable payload snapshot is not available; do not approve this request.</p>}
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
