import { useCallback, useEffect, useState } from "react";

type ApprovalState = "draft" | "requested" | "approved" | "rejected" | "changes_requested" | "expired" | "revoked" | "consumed";
interface ApprovalItem {
  approval: {
    id: string;
    requesterActorId: string;
    state: ApprovalState;
    version: number;
    actionType: string | null;
    target: { resourceType: string; resourceId: string } | null;
    payloadHash: string | null;
    policyVersion: string | null;
    expiresAt: string | null;
    createdAt: string;
    decision: {
      outcome: "approved" | "rejected" | "changes_requested";
      decidedByActorId: string;
      decidedAt: string;
      reason: string | null;
      findings: string[];
    } | null;
  };
  snapshot: {
    actionType: string;
    target: { resourceType: string; resourceId: string };
    payloadHash: string;
    previewHash: string | null;
    payloadSnapshot: string;
  } | null;
}
interface ApprovalEvent {
  id: string;
  fromState: ApprovalState;
  toState: ApprovalState;
  actorId: string;
  actorKind: "founder" | "ai_employee" | "system";
  previousVersion: number;
  newVersion: number;
  reason: string;
  occurredAt: string;
}
interface InboxState {
  actorId: string | null;
  items: ApprovalItem[];
  total: number;
  unavailable: string;
}
interface ApiError { error?: { code?: string; message?: string }; currentVersion?: number; }

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json() as ApiError;
    return body.error?.message ?? body.error?.code ?? ("Approval API returned HTTP " + response.status + ".");
  } catch {
    return "The approval API returned an unreadable response.";
  }
}

function dateLabel(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "Not set";
}

export function FounderApprovalInbox() {
  const [inbox, setInbox] = useState<InboxState>({ actorId: null, items: [], total: 0, unavailable: "" });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [histories, setHistories] = useState<Record<string, ApprovalEvent[]>>({});
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setInbox(current => ({ ...current, unavailable: "" }));
    try {
      const response = await fetch("/api/v1/approvals?state=requested&limit=50&offset=0", {
        headers: { accept: "application/json" },
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { actorId: string; page: { items: ApprovalItem[]; total: number } };
      setInbox({
        actorId: result.actorId,
        items: result.page.items,
        total: result.page.total,
        unavailable: "",
      });
    } catch (error) {
      setInbox(current => ({
        ...current,
        unavailable: error instanceof Error ? error.message : "The Founder approval inbox is unavailable.",
      }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const loadHistory = async (approvalId: string) => {
    if (histories[approvalId] || historyLoadingId) return;
    setHistoryLoadingId(approvalId);
    try {
      const response = await fetch(
        "/api/v1/approvals?approvalId=" + encodeURIComponent(approvalId) + "&events=1",
        { headers: { accept: "application/json" }, cache: "no-store", credentials: "same-origin" },
      );
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { events: ApprovalEvent[] };
      setHistories(current => ({ ...current, [approvalId]: result.events }));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Approval history could not be loaded.");
    } finally {
      setHistoryLoadingId(null);
    }
  };

  const submitDecision = async (item: ApprovalItem, outcome: "approved" | "rejected" | "changes_requested" | "revoke") => {
    const approval = item.approval;
    if (busyId || approval.requesterActorId === inbox.actorId) return;

    let command: Record<string, unknown>;
    if (outcome === "revoke") {
      const reason = window.prompt("Why are you revoking this approval?");
      if (!reason?.trim()) return;
      command = { type: "revoke", reason: reason.trim() };
    } else {
      let reason: string | null = null;
      let findings: string[] = [];
      if (outcome === "rejected" || outcome === "changes_requested") {
        const enteredReason = window.prompt(outcome === "rejected" ? "Why are you rejecting this request?" : "What must change before this can be approved?");
        if (!enteredReason?.trim()) return;
        reason = enteredReason.trim();
      }
      if (outcome === "changes_requested") {
        const enteredFindings = window.prompt("List the required changes (separate each finding with a semicolon).");
        if (!enteredFindings?.trim()) return;
        findings = enteredFindings.split(";").map(value => value.trim()).filter(Boolean);
        if (!findings.length) return;
      }
      if (outcome === "approved" && !window.confirm("Approve this exact immutable action snapshot? This records your decision; it does not execute the action.")) return;
      command = { type: "decide", outcome, reason, findings };
    }

    setBusyId(approval.id);
    setNotice("");
    try {
      const response = await fetch("/api/v1/approvals", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ approvalId: approval.id, expectedVersion: approval.version, command }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setNotice(outcome === "approved"
        ? "Founder approval recorded. No provider action was executed."
        : outcome === "revoke"
          ? "Approval revoked. No provider action was executed."
          : outcome === "rejected" ? "Request rejected." : "Changes requested. The requester must revise and resubmit.");
      setHistories(current => {
        const next = { ...current };
        delete next[approval.id];
        return next;
      });
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The approval decision could not be saved.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="approval-inbox" aria-labelledby="founder-approval-inbox-title">
      <div className="approval-inbox-heading">
        <div>
          <span className="eyebrow">FOUNDER-ONLY ACTOR APPROVAL</span>
          <h3 id="founder-approval-inbox-title">CEO approval inbox</h3>
          <p>Review the exact action snapshot. An approval is a decision record, not permission to skip the action broker or execute work from this screen.</p>
        </div>
        <button className="button secondary compact" type="button" onClick={() => void load()} disabled={loading || !!busyId}>Refresh</button>
      </div>
      <div className="approval-inbox-count"><strong>{inbox.total}</strong><span>requests awaiting Founder review</span></div>
      {loading && <p role="status">Loading the private approval inbox…</p>}
      {notice && <p className="auth-message" role="status">{notice}</p>}
      {inbox.unavailable && <div className="notice neutral" role="status">
        <span>Durable Founder approval service is unavailable: {inbox.unavailable}. AI or external actions requiring approval must remain blocked.</span>
      </div>}
      {!loading && !inbox.unavailable && inbox.items.length === 0 && <p className="approval-empty">No AI or system approval requests are waiting for review. AI execution is not connected yet.</p>}
      <div className="approval-list">
        {inbox.items.map(item => {
          const approval = item.approval;
          const isRequester = approval.requesterActorId === inbox.actorId;
          const canDecide = !isRequester && approval.state === "requested" && !!item.snapshot;
          return (
            <article className="approval-card" key={approval.id}>
              <div className="approval-card-top">
                <div>
                  <strong>{approval.actionType ?? "Approval request"}</strong>
                  <span>{approval.target ? approval.target.resourceType + " · " + approval.target.resourceId : "Target missing"}</span>
                </div>
                <span className="approval-version">v{approval.version}</span>
              </div>
              <p className="approval-meta">Requested {dateLabel(approval.createdAt)} · Expires {dateLabel(approval.expiresAt)} · Policy {approval.policyVersion ?? "not recorded"}</p>
              <p className="approval-digest">Payload SHA-256: <code>{approval.payloadHash ?? "Not available"}</code></p>
              {item.snapshot
                ? <details className="approval-evidence"><summary>Inspect immutable action snapshot</summary><pre>{item.snapshot.payloadSnapshot}</pre>{item.snapshot.previewHash && <small>Preview SHA-256: {item.snapshot.previewHash}</small>}</details>
                : <p className="approval-warning">Immutable payload snapshot missing. This request cannot be approved.</p>}
              <div className="approval-history-control">
                <button className="text-button" type="button" onClick={() => void loadHistory(approval.id)} disabled={historyLoadingId === approval.id}>
                  {historyLoadingId === approval.id ? "Loading history…" : histories[approval.id] ? "History loaded" : "Load decision history"}
                </button>
              </div>
              {histories[approval.id] && <ol className="approval-history">
                {histories[approval.id].length
                  ? histories[approval.id].map(event => <li key={event.id}>
                      <div><strong>{event.fromState.replaceAll("_"," ")} → {event.toState.replaceAll("_"," ")}</strong><span>v{event.previousVersion} → v{event.newVersion} · {dateLabel(event.occurredAt)}</span></div>
                      <p>{event.reason}</p><small>{event.actorKind} · {event.actorId}</small>
                    </li>)
                  : <li className="approval-no-history">No state transitions recorded.</li>}
              </ol>}
              {isRequester && <p className="approval-warning">The requester cannot decide its own request.</p>}
              <div className="approval-actions">
                <button className="button primary compact" type="button" onClick={() => void submitDecision(item,"approved")} disabled={!canDecide || !!busyId}>
                  {busyId === approval.id ? "Saving…" : "Approve"}
                </button>
                <button className="button secondary compact" type="button" onClick={() => void submitDecision(item,"rejected")} disabled={!canDecide || !!busyId}>Reject</button>
                <button className="button secondary compact" type="button" onClick={() => void submitDecision(item,"changes_requested")} disabled={!canDecide || !!busyId}>Request changes</button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="approval-footnote">Decisions are version-checked, immutable and recorded in an append-only event history. The provider broker is separate and must verify the exact approved action before it can run.</p>
    </section>
  );
}
