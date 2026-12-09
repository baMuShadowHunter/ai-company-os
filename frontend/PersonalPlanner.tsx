import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type PlannerKind = "task" | "event" | "reminder" | "note";
type PlannerPriority = "urgent" | "high" | "medium" | "low";
type PlannerStatus = "open" | "done";
interface PlannerItem {
  id: string;
  title: string;
  kind: PlannerKind;
  priority: PlannerPriority;
  date: string;
  startTime: string;
  endTime: string;
  details: string;
  status: PlannerStatus;
  createdAt?: string;
  updatedAt?: string;
}
interface PlannerDocument {
  items: PlannerItem[];
  version: number;
  updatedAt: string | null;
}
interface Props {
  accessToken: string;
  organizationId: string;
}
interface LocalBackup {
  format: "company-os-planner";
  version: 1;
  items: PlannerItem[];
}
const LOCAL_KEY = "company-os.personal-planner.v1";
const emptyDocument: PlannerDocument = { items: [], version: 0, updatedAt: null };
const todayKey = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};
const uid = () => globalThis.crypto?.randomUUID?.() ?? "planner-" + Date.now() + "-" + Math.random().toString(16).slice(2);
const priorityRank: Record<PlannerPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

async function readError(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: { message?: string } };
    return body.error?.message ?? "The Planner request failed.";
  } catch {
    return "The Planner API returned an unreadable response.";
  }
}

function validLocalBackup(value: unknown): value is LocalBackup {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const backup = value as Partial<LocalBackup>;
  if (backup.format !== "company-os-planner" || backup.version !== 1 || !Array.isArray(backup.items)) return false;
  return backup.items.every((item) => {
    if (!item || typeof item !== "object") return false;
    const row = item as Partial<PlannerItem>;
    return typeof row.id === "string" && row.id.length > 0 &&
      typeof row.title === "string" && row.title.length > 0 &&
      ["task", "event", "reminder", "note"].includes(String(row.kind)) &&
      typeof row.date === "string" && typeof row.startTime === "string" &&
      typeof row.endTime === "string" && typeof row.details === "string" &&
      ["open", "done"].includes(String(row.status));
  });
}

function sortBySchedule(items: PlannerItem[]): PlannerItem[] {
  return [...items].sort((a, b) =>
    (a.startTime || "99:99").localeCompare(b.startTime || "99:99") ||
    priorityRank[a.priority] - priorityRank[b.priority] ||
    a.title.localeCompare(b.title));
}

export function PersonalPlanner({ accessToken, organizationId }: Props) {
  const [document, setDocument] = useState<PlannerDocument>(emptyDocument);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [localItems, setLocalItems] = useState<PlannerItem[] | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<PlannerKind>("task");
  const [date, setDate] = useState(todayKey);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [priority, setPriority] = useState<PlannerPriority>("medium");
  const [status, setStatus] = useState<PlannerStatus>("open");
  const [details, setDetails] = useState("");

  const headers = useMemo(() => ({
    authorization: "Bearer " + accessToken,
    "x-organization-id": organizationId,
    accept: "application/json",
    "content-type": "application/json",
  }), [accessToken, organizationId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/personal-planner", { headers, cache: "no-store" });
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { document: PlannerDocument };
      setDocument(result.document);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the cloud Planner.");
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => { void load(); }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setKind("task");
    setDate(selectedDate);
    setStartTime("");
    setEndTime("");
    setPriority("medium");
    setStatus("open");
    setDetails("");
  };

  const persist = async (nextItems: PlannerItem[], successMessage: string): Promise<boolean> => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/personal-planner", {
        method: "PUT",
        headers,
        body: JSON.stringify({ expectedVersion: document.version, items: nextItems }),
      });
      if (response.status === 409) {
        await load();
        setNotice("Another device saved a newer Planner version. The latest cloud copy has been reloaded; your change was not applied. Review it and try again.");
        return false;
      }
      if (!response.ok) throw new Error(await readError(response));
      const result = await response.json() as { document: PlannerDocument };
      setDocument(result.document);
      setLocalItems(null);
      setNotice(successMessage);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The Planner change could not be saved.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    if (startTime && endTime && endTime <= startTime) {
      setError("End time must be later than start time.");
      return;
    }
    const existing = document.items.find((item) => item.id === editingId);
    const item: PlannerItem = {
      id: editingId ?? uid(),
      title: trimmedTitle,
      kind,
      date: kind === "note" ? date : date,
      startTime,
      endTime,
      priority,
      status: kind === "note" ? "open" : status,
      details: details.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = editingId
      ? document.items.map((row) => row.id === editingId ? item : row)
      : [item, ...document.items];
    if (await persist(next, editingId ? "Planner entry updated and synced." : "Planner entry saved to your cloud account.")) {
      setSelectedDate(item.date || selectedDate);
      resetForm();
    }
  };

  const edit = (item: PlannerItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setKind(item.kind);
    setDate(item.date);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setPriority(item.priority ?? "medium");
    setStatus(item.status);
    setDetails(item.details);
    setError("");
    setNotice("");
    globalThis.document.getElementById("personal-planner-title")?.focus();
  };

  const changeStatus = async (item: PlannerItem) => {
    const nextStatus: PlannerStatus = item.status === "done" ? "open" : "done";
    const next = document.items.map((row) => row.id === item.id
      ? { ...row, status: nextStatus, updatedAt: new Date().toISOString() }
      : row);
    await persist(next, nextStatus === "done" ? "Entry marked complete." : "Entry reopened.");
  };

  const remove = async (item: PlannerItem) => {
    if (!window.confirm("Delete “" + item.title + "” from your cloud Planner?")) return;
    const next = document.items.filter((row) => row.id !== item.id);
    if (await persist(next, "Planner entry deleted.")) {
      if (editingId === item.id) resetForm();
    }
  };

  const inspectLocal = () => {
    try {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (raw === null) {
        setLocalItems([]);
        setNotice("No browser-local Planner backup was found on this device.");
        return;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!validLocalBackup(parsed)) throw new Error("The browser-local Planner backup is malformed or uses an unsupported format.");
      setLocalItems(parsed.items.map((item) => ({ ...item, priority: item.priority ?? "medium" })));
      setNotice("Local Planner entries inspected. Nothing has been uploaded.");
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not inspect the local Planner data.");
      setLocalItems(null);
    }
  };

  const newLocalItems = useMemo(() => {
    if (!localItems) return [];
    const cloudIds = new Set(document.items.map((item) => item.id));
    return localItems.filter((item) => !cloudIds.has(item.id));
  }, [localItems, document.items]);

  const importLocal = async () => {
    if (!localItems || newLocalItems.length === 0) return;
    const existingCount = localItems.length - newLocalItems.length;
    if (!window.confirm(
      "Import " + newLocalItems.length + " new local Planner entries into the cloud? " +
      existingCount + " entries with IDs already present in the cloud will be left unchanged. " +
      "Your browser-local backup will not be deleted."
    )) return;
    await persist([...document.items, ...newLocalItems], "Local Planner entries imported. The original browser copy remains available.");
  };

  const datedItems = sortBySchedule(document.items.filter((item) => item.kind !== "note" && item.date === selectedDate));
  const unscheduled = sortBySchedule(document.items.filter((item) => item.kind !== "note" && !item.date && item.status === "open"));
  const notes = [...document.items].filter((item) => item.kind === "note")
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] ||
      (b.updatedAt ?? b.createdAt ?? "").localeCompare(a.updatedAt ?? a.createdAt ?? "") ||
      a.title.localeCompare(b.title));
  const openCount = document.items.filter((item) => item.status === "open" && item.kind !== "note").length;

  const entryCard = (item: PlannerItem) => (
    <article className="personal-planner-entry" key={item.id}>
      <div className="personal-planner-entry-main">
        <strong>{item.title}</strong>
        <div className="personal-planner-entry-meta">
          <span>{item.kind}</span><span>{item.priority}</span>
          {item.startTime && <span>{item.startTime}{item.endTime ? "–" + item.endTime : ""}</span>}
        </div>
        {item.details && <p>{item.details}</p>}
      </div>
      <div className="personal-planner-entry-actions">
        {item.kind !== "note" && <button className="button secondary compact" type="button" onClick={() => void changeStatus(item)} disabled={saving}>{item.status === "done" ? "Reopen" : "Complete"}</button>}
        <button className="button secondary compact" type="button" onClick={() => edit(item)} disabled={saving}>Edit</button>
        <button className="button danger compact" type="button" onClick={() => void remove(item)} disabled={saving}>Delete</button>
      </div>
    </article>
  );

  return (
    <section className="panel personal-planner-panel" aria-labelledby="personal-planner-title">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">CLOUD-SYNCED · YOUR PRIVATE PLANNER</span>
          <h2 id="personal-planner-title">Personal Planner</h2>
          <p>Tasks, events, reminders and notes saved to your account and available on your other signed-in devices.</p>
        </div>
        <button className="button secondary compact" type="button" onClick={() => void load()} disabled={loading || saving}>Refresh</button>
      </div>
      <div className="personal-planner-summary">
        <div><strong>{document.items.length}</strong><span>Total entries</span></div>
        <div><strong>{openCount}</strong><span>Open items</span></div>
        <div><strong>{document.version}</strong><span>Cloud version</span></div>
      </div>
      {loading && <p role="status">Loading your cloud Planner…</p>}
      {error && <p className="auth-message error" role="alert">{error}</p>}
      {notice && <p className="auth-message success" role="status">{notice}</p>}

      <form className="personal-planner-form" onSubmit={(event) => void submit(event)}>
        <div className="personal-planner-form-heading">
          <h3>{editingId ? "Edit entry" : "Quick capture"}</h3>
          {editingId && <button className="text-button" type="button" onClick={resetForm}>Cancel edit</button>}
        </div>
        <label className="wide">Title<input id="personal-planner-title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={180} placeholder="What do you need to remember or do?" /></label>
        <label>Type<select value={kind} onChange={(event) => setKind(event.target.value as PlannerKind)}><option value="task">Task</option><option value="event">Event / meeting</option><option value="reminder">Reminder</option><option value="note">Note / idea</option></select></label>
        <label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label>Start time<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label>
        <label>End time<input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></label>
        <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value as PlannerPriority)}><option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value as PlannerStatus)} disabled={kind === "note"}><option value="open">Open</option><option value="done">Completed</option></select></label>
        <label className="wide">Details / notes<textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={12000} rows={3} placeholder="Context, checklist or meeting notes…" /></label>
        <div className="personal-planner-form-actions">
          <button className="button primary" type="submit" disabled={saving || loading}>{saving ? "Saving…" : editingId ? "Save changes" : "Add to Planner"}</button>
        </div>
      </form>

      <div className="personal-planner-schedule">
        <div className="personal-planner-schedule-heading">
          <div><h3>Daily schedule</h3><p>Choose a date to check or update your commitments from any device.</p></div>
          <div className="personal-planner-date">
            <input aria-label="Planner date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
            <button className="button secondary compact" type="button" onClick={() => setSelectedDate(todayKey())}>Today</button>
          </div>
        </div>
        {datedItems.length ? datedItems.map(entryCard) : <p className="personal-planner-empty">No tasks, events or reminders on this date.</p>}
        {unscheduled.length > 0 && <><h4>Unscheduled open work</h4>{unscheduled.map(entryCard)}</>}
      </div>

      <div className="personal-planner-schedule">
        <div className="personal-planner-schedule-heading"><div><h3>Notes & ideas</h3><p>Notes stay available regardless of the selected date.</p></div></div>
        {notes.length ? notes.map(entryCard) : <p className="personal-planner-empty">No notes yet.</p>}
      </div>

      <div className="personal-planner-import">
        <div><h3>Bring over this browser’s Planner</h3><p>Review local entries and explicitly merge new IDs into the cloud. Existing cloud entries are never replaced by this import.</p></div>
        <div className="personal-planner-import-actions">
          <button className="button secondary" type="button" onClick={inspectLocal}>Inspect local entries</button>
          {localItems && <span>{localItems.length} local · {newLocalItems.length} new · {localItems.length - newLocalItems.length} already in cloud</span>}
          {localItems && newLocalItems.length > 0 && <button className="button primary" type="button" onClick={() => void importLocal()} disabled={saving}>Import {newLocalItems.length} entries</button>}
        </div>
      </div>
      <p className="personal-planner-footnote">Saved to the AICompany database for your verified principal. Changes use a version check so an older phone or browser cannot silently replace newer work. The browser-local source is kept until you choose to manage it separately.</p>
    </section>
  );
}
