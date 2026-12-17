import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

type PlannerKind = "task" | "event" | "reminder" | "note";
type PlannerPriority = "urgent" | "high" | "medium" | "low";
type PlannerStatus = "open" | "done";
type PlannerView = "all" | "notes" | "tasks" | "schedule";
type BlockKind = "text" | "check" | "bullet" | "heading";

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
interface LocalBackup {
  format: "company-os-planner";
  version: 1;
  items: PlannerItem[];
}
interface PlannerBlock {
  id: string;
  kind: BlockKind;
  text: string;
  checked?: boolean;
}

const LOCAL_KEY = "company-os.personal-planner.v1";
const emptyDocument: PlannerDocument = { items: [], version: 0, updatedAt: null };
const priorityRank: Record<PlannerPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
const todayKey = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};
const uid = () => globalThis.crypto?.randomUUID?.() ?? "planner-" + Date.now() + "-" + Math.random().toString(16).slice(2);
const newBlock = (kind: BlockKind = "text"): PlannerBlock => ({ id: uid(), kind, text: "", ...(kind === "check" ? { checked: false } : {}) });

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
      typeof row.title === "string" &&
      ["task", "event", "reminder", "note"].includes(String(row.kind)) &&
      typeof row.date === "string" && typeof row.startTime === "string" &&
      typeof row.endTime === "string" && typeof row.details === "string" &&
      ["open", "done"].includes(String(row.status));
  });
}

/** Read the small Markdown-like block format while keeping old plain-text notes readable. */
function parseBlocks(details: string): PlannerBlock[] {
  if (!details) return [];
  return details.split(/\r?\n/).map((line) => {
    const check = line.match(/^\s*-\s+\[([ xX])\]\s?(.*)$/);
    if (check) return { id: uid(), kind: "check" as const, text: check[2], checked: check[1].toLowerCase() === "x" };
    const heading = line.match(/^\s*#{1,3}\s+(.*)$/);
    if (heading) return { id: uid(), kind: "heading" as const, text: heading[1] };
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) return { id: uid(), kind: "bullet" as const, text: bullet[1] };
    return { id: uid(), kind: "text" as const, text: line };
  });
}

function serializeBlocks(blocks: readonly PlannerBlock[]): string {
  return blocks.map((block) => {
    if (block.kind === "check") return "- [" + (block.checked ? "x" : " ") + "] " + block.text;
    if (block.kind === "bullet") return "- " + block.text;
    if (block.kind === "heading") return "## " + block.text;
    return block.text;
  }).join("\n").replace(/\n+$/, "");
}

function itemSort(a: PlannerItem, b: PlannerItem): number {
  return (b.updatedAt ?? b.createdAt ?? "").localeCompare(a.updatedAt ?? a.createdAt ?? "") ||
    priorityRank[a.priority ?? "medium"] - priorityRank[b.priority ?? "medium"] ||
    a.title.localeCompare(b.title);
}

const kindLabel: Record<PlannerKind, string> = {
  note: "Note",
  task: "Task",
  reminder: "Reminder",
  event: "Event",
};

export function PersonalPlanner() {
  const [document, setDocument] = useState<PlannerDocument>(emptyDocument);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<PlannerView>("all");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [localItems, setLocalItems] = useState<PlannerItem[] | null>(null);

  // The composer starts as a note. Everything except the text is optional.
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<PlannerKind>("note");
  const [blocks, setBlocks] = useState<PlannerBlock[]>([newBlock()]);
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [priority, setPriority] = useState<PlannerPriority>("medium");
  const [status, setStatus] = useState<PlannerStatus>("open");
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const blockRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const headers = useMemo(() => ({
    accept: "application/json",
    "content-type": "application/json",
  }), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/personal-planner", { headers, cache: "no-store", credentials: "same-origin" });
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

  useEffect(() => {
    if (!focusBlockId) return;
    blockRefs.current[focusBlockId]?.focus();
    setFocusBlockId(null);
  }, [focusBlockId, blocks]);

  const resetComposer = () => {
    setEditingId(null);
    setTitle("");
    setKind("note");
    setBlocks([newBlock()]);
    setDate("");
    setStartTime("");
    setEndTime("");
    setPriority("medium");
    setStatus("open");
    setPropertiesOpen(false);
    setError("");
  };

  const persist = async (nextItems: PlannerItem[], successMessage: string): Promise<boolean> => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/personal-planner", {
        method: "PUT",
        headers,
        credentials: "same-origin",
        body: JSON.stringify({ expectedVersion: document.version, items: nextItems }),
      });
      if (response.status === 409) {
        await load();
        setNotice("Another device saved a newer version. The latest cloud copy has been reloaded; review it before trying again.");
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
    const cleanTitle = title.trim();
    const details = serializeBlocks(blocks);
    if (!cleanTitle && !blocks.some((block) => block.text.trim())) {
      setError("Start typing a note or add a title before saving.");
      return;
    }
    if (endTime && !startTime) {
      setError("Add a start time before an end time.");
      return;
    }
    if (startTime && endTime && endTime <= startTime) {
      setError("End time must be later than start time.");
      return;
    }
    if (details.length > 12000) {
      setError("This entry is too long. Split it into a second note to keep it manageable.");
      return;
    }

    const existing = document.items.find((item) => item.id === editingId);
    const item: PlannerItem = {
      id: editingId ?? uid(),
      title: cleanTitle,
      kind,
      date,
      startTime,
      endTime,
      priority,
      status: kind === "note" ? "open" : status,
      details,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = editingId
      ? document.items.map((row) => row.id === editingId ? item : row)
      : [item, ...document.items];

    if (await persist(next, editingId ? "Changes saved to your private workspace." : kindLabel[kind] + " added to your private workspace.")) {
      if (item.date) setSelectedDate(item.date);
      resetComposer();
    }
  };

  const edit = (item: PlannerItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setKind(item.kind);
    const existingBlocks = parseBlocks(item.details);
    setBlocks(existingBlocks.length ? existingBlocks : [newBlock()]);
    setDate(item.date);
    setStartTime(item.startTime);
    setEndTime(item.endTime);
    setPriority(item.priority ?? "medium");
    setStatus(item.status);
    setPropertiesOpen(Boolean(item.date || item.startTime || item.endTime || item.priority !== "medium" || (item.kind !== "note" && item.status !== "open")));
    setError("");
    setNotice("");
    globalThis.document.getElementById("planner-title")?.focus();
  };

  const addBlock = (blockKind: BlockKind) => {
    const block = newBlock(blockKind);
    setBlocks((current) => [...current, block]);
    setFocusBlockId(block.id);
  };

  const insertBlockAfter = (index: number) => {
    const kindForNext = blocks[index]?.kind ?? "text";
    const block = newBlock(kindForNext);
    setBlocks((current) => [...current.slice(0, index + 1), block, ...current.slice(index + 1)]);
    setFocusBlockId(block.id);
  };

  const removeBlock = (index: number) => {
    if (blocks.length <= 1) return;
    const previous = blocks[index - 1] ?? blocks[index + 1];
    setBlocks((current) => current.filter((_, blockIndex) => blockIndex !== index));
    if (previous) setFocusBlockId(previous.id);
  };

  const removeEmptyBlock = (index: number) => {
    if (blocks[index]?.text) return;
    removeBlock(index);
  };

  const handleBlockKeyDown = (index: number, event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      insertBlockAfter(index);
    } else if (event.key === "Backspace" && !event.currentTarget.value && blocks.length > 1) {
      event.preventDefault();
      removeEmptyBlock(index);
    }
  };

  const changeStatus = async (item: PlannerItem) => {
    const nextStatus: PlannerStatus = item.status === "done" ? "open" : "done";
    const next = document.items.map((row) => row.id === item.id
      ? { ...row, status: nextStatus, updatedAt: new Date().toISOString() }
      : row);
    await persist(next, nextStatus === "done" ? "Marked complete." : "Moved back to open.");
  };

  const toggleChecklistBlock = async (item: PlannerItem, index: number) => {
    const parsed = parseBlocks(item.details);
    if (parsed[index]?.kind !== "check") return;
    const nextBlocks = parsed.map((block, blockIndex) =>
      blockIndex === index ? { ...block, checked: !block.checked } : block);
    const next = document.items.map((row) => row.id === item.id
      ? { ...row, details: serializeBlocks(nextBlocks), updatedAt: new Date().toISOString() }
      : row);
    await persist(next, "Checklist updated.");
  };

  const remove = async (item: PlannerItem) => {
    if (!window.confirm("Delete “" + (item.title || "Untitled entry") + "” from your private Planner?")) return;
    if (await persist(document.items.filter((row) => row.id !== item.id), "Entry deleted.")) {
      if (editingId === item.id) resetComposer();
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
      setNotice("Local entries inspected. Nothing has been uploaded.");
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
      "Import " + newLocalItems.length + " new local Planner entries into the private workspace? " +
      existingCount + " entries with IDs already present in the cloud will be left unchanged. " +
      "Your browser-local backup will not be deleted."
    )) return;
    await persist([...document.items, ...newLocalItems], "Local entries imported. The original browser copy remains available.");
  };

  const counts = useMemo(() => ({
    all: document.items.length,
    notes: document.items.filter((item) => item.kind === "note").length,
    tasks: document.items.filter((item) => item.kind === "task" || item.kind === "reminder").length,
    today: document.items.filter((item) => item.date === todayKey() && item.status === "open").length,
  }), [document.items]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...document.items]
      .filter((item) => {
        if (view === "notes" && item.kind !== "note") return false;
        if (view === "tasks" && item.kind !== "task" && item.kind !== "reminder") return false;
        if (view === "schedule" && item.date !== selectedDate) return false;
        if (query && !(item.title + "\n" + item.details + "\n" + kindLabel[item.kind]).toLowerCase().includes(query)) return false;
        return true;
      })
      .sort(itemSort);
  }, [document.items, view, selectedDate, search]);

  const renderBlocks = (item: PlannerItem) => parseBlocks(item.details).map((block, index) => {
    if (block.kind === "check") {
      return (
        <label className={"planner-card-check" + (block.checked ? " is-checked" : "")} key={block.id}>
          <input
            type="checkbox"
            checked={Boolean(block.checked)}
            onChange={() => void toggleChecklistBlock(item, index)}
            disabled={saving}
            aria-label={"Complete checklist item " + (block.text || String(index + 1))}
          />
          <span>{block.text || "Untitled checklist item"}</span>
        </label>
      );
    }
    if (!block.text) return <div className="planner-card-spacer" key={block.id}/>;
    if (block.kind === "heading") return <h4 className="planner-card-heading" key={block.id}>{block.text}</h4>;
    if (block.kind === "bullet") return <p className="planner-card-bullet" key={block.id}>{block.text}</p>;
    return <p className="planner-card-text" key={block.id}>{block.text}</p>;
  });

  const entryCard = (item: PlannerItem) => (
    <article className={"planner-card" + (item.status === "done" ? " is-done" : "")} key={item.id}>
      <div className="planner-card-topline">
        <span className={"planner-kind-chip kind-" + item.kind}>{kindLabel[item.kind]}</span>
        {item.priority !== "medium" && <span className={"planner-priority-chip priority-" + item.priority}>{item.priority}</span>}
        {item.date && <span className="planner-date-chip">{item.date}</span>}
      </div>
      {item.title && <h3 className="planner-card-title">{item.title}</h3>}
      <div className="planner-card-content">{renderBlocks(item)}</div>
      {(item.startTime || item.endTime) && <p className="planner-card-time">{item.startTime}{item.endTime ? "–" + item.endTime : ""}</p>}
      <div className="planner-card-actions">
        {item.kind !== "note" && (
          <button className="planner-action-button" type="button" onClick={() => void changeStatus(item)} disabled={saving}>
            {item.status === "done" ? "Reopen" : "Complete"}
          </button>
        )}
        <button className="planner-action-button" type="button" onClick={() => edit(item)} disabled={saving}>Edit</button>
        <button className="planner-action-button danger" type="button" onClick={() => void remove(item)} disabled={saving}>Delete</button>
      </div>
    </article>
  );

  return (
    <section className="panel planner-workspace" aria-labelledby="personal-planner-title">
      <header className="planner-heading">
        <div>
          <span className="eyebrow">YOUR PRIVATE WORKSPACE</span>
          <h2 id="personal-planner-title">Personal Planner</h2>
          <p>Capture first. Organise when you need to. Your changes are saved to your shared workspace.</p>
        </div>
        <div className="planner-heading-actions">
          <span className={"planner-save-state" + (saving ? " is-saving" : "")} role="status">
            <span className="planner-save-dot"/>
            {saving ? "Saving…" : loading ? "Connecting…" : "Private workspace"}
          </span>
          <button className="button secondary compact" type="button" onClick={() => void load()} disabled={loading || saving}>Refresh</button>
        </div>
      </header>

      <div className="planner-summary">
        <div><strong>{counts.all}</strong><span>Everything</span></div>
        <div><strong>{counts.notes}</strong><span>Notes</span></div>
        <div><strong>{counts.tasks}</strong><span>Tasks & reminders</span></div>
        <div><strong>{counts.today}</strong><span>Due today</span></div>
      </div>

      {error && <p className="auth-message error" role="alert">{error}</p>}
      {notice && <p className="auth-message success" role="status">{notice}</p>}

      <form className="planner-composer" onSubmit={(event) => void submit(event)}>
        <div className="planner-composer-top">
          <input
            id="planner-title"
            aria-label="Note title (optional)"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={180}
            placeholder="Title (optional)"
          />
          {editingId && <button className="text-button" type="button" onClick={resetComposer}>Cancel</button>}
        </div>

        <div className="planner-block-editor" aria-label="Note content">
          {blocks.map((block, index) => (
            <div className={"planner-editor-block block-" + block.kind} key={block.id}>
              {block.kind === "check" && (
                <input
                  className="planner-editor-checkbox"
                  type="checkbox"
                  checked={Boolean(block.checked)}
                  onChange={() => setBlocks((current) => current.map((row) => row.id === block.id ? { ...row, checked: !row.checked } : row))}
                  aria-label={"Toggle completion for checklist row " + (index + 1)}
                />
              )}
              {block.kind === "bullet" && <span className="planner-editor-bullet" aria-hidden="true">•</span>}
              {block.kind === "heading" && <span className="planner-editor-heading-mark" aria-hidden="true">H</span>}
              <textarea
                ref={(element) => { blockRefs.current[block.id] = element; }}
                aria-label={(block.kind === "check" ? "Checklist item " : block.kind === "bullet" ? "Bullet item " : block.kind === "heading" ? "Heading block " : "Text block ") + (index + 1)}
                value={block.text}
                rows={1}
                placeholder={block.kind === "check" ? "List item…" : block.kind === "bullet" ? "List item…" : block.kind === "heading" ? "Heading…" : "Start typing…"}
                onChange={(event) => {
                  const target = event.currentTarget;
                  target.style.height = "auto";
                  target.style.height = Math.min(target.scrollHeight, 320) + "px";
                  setBlocks((current) => current.map((row) => row.id === block.id ? { ...row, text: target.value } : row));
                }}
                onKeyDown={(event) => handleBlockKeyDown(index, event)}
              />
              {blocks.length > 1 && (
                <button className="planner-remove-block" type="button" onClick={() => removeBlock(index)} aria-label={"Remove block " + (index + 1)} disabled={blocks.length <= 1}>
                  ×
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="planner-composer-toolbar">
          <div className="planner-kind-picker" aria-label="Entry type">
            {(["note", "task", "reminder", "event"] as PlannerKind[]).map((option) => (
              <button
                className={"planner-kind-button" + (kind === option ? " active" : "")}
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
              >
                {kindLabel[option]}
              </button>
            ))}
          </div>
          <div className="planner-block-tools" aria-label="Add content block">
            <button type="button" onClick={() => addBlock("check")} title="Add checklist" aria-label="Add checklist item">☑</button>
            <button type="button" onClick={() => addBlock("bullet")} title="Add bullet list" aria-label="Add bullet item">•</button>
            <button type="button" onClick={() => addBlock("heading")} title="Add heading" aria-label="Add heading block">H</button>
            <button type="button" onClick={() => addBlock("text")} title="Add text" aria-label="Add text block">＋</button>
          </div>
        </div>

        <details className="planner-properties" open={propertiesOpen} onToggle={(event) => setPropertiesOpen(event.currentTarget.open)}>
          <summary>Add date, time or priority <span>Optional</span></summary>
          <div className="planner-property-grid">
            <label>Date<input aria-label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)}/></label>
            <label>Start time<input aria-label="Start time" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)}/></label>
            <label>End time<input aria-label="End time" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)}/></label>
            <label>Priority
              <select aria-label="Priority" value={priority} onChange={(event) => setPriority(event.target.value as PlannerPriority)}>
                <option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
              </select>
            </label>
            {kind !== "note" && (
              <label>Status
                <select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value as PlannerStatus)}>
                  <option value="open">Open</option><option value="done">Completed</option>
                </select>
              </label>
            )}
          </div>
        </details>

        <footer className="planner-composer-footer">
          <span>Enter adds a new block · Shift + Enter makes a new line</span>
          <button className="button primary" type="submit" disabled={saving || loading}>
            {saving ? "Saving…" : editingId ? "Save changes" : "Add to Planner"}
          </button>
        </footer>
      </form>

      <div className="planner-library-toolbar">
        <nav className="planner-view-tabs" aria-label="Planner views">
          {([
            ["all", "All", counts.all],
            ["notes", "Notes", counts.notes],
            ["tasks", "Tasks", counts.tasks],
            ["schedule", "Schedule", counts.today],
          ] as [PlannerView, string, number][]).map(([value, label, count]) => (
            <button key={value} type="button" className={view === value ? "active" : ""} aria-pressed={view === value} onClick={() => setView(value)}>
              {label}<span>{count}</span>
            </button>
          ))}
        </nav>
        <label className="planner-search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Search Planner" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes and tasks…"/>
        </label>
      </div>

      {view === "schedule" && (
        <div className="planner-schedule-filter">
          <label>Show date<input aria-label="Planner date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)}/></label>
          <button type="button" className="planner-action-button" onClick={() => setSelectedDate(todayKey())}>Today</button>
        </div>
      )}

      {loading ? (
        <p className="planner-empty-state" role="status">Loading your notes and tasks…</p>
      ) : visibleItems.length ? (
        <div className="planner-card-grid">{visibleItems.map(entryCard)}</div>
      ) : (
        <div className="planner-empty-state">
          <span className="planner-empty-icon">✎</span>
          <strong>{search ? "Nothing found" : view === "notes" ? "Your notes will live here" : view === "tasks" ? "No open tasks yet" : view === "schedule" ? "Nothing planned for this date" : "A clear space to start"}</strong>
          <p>{search ? "Try another word or clear the search." : "Use the capture box above. You can start with a single sentence and add structure later."}</p>
        </div>
      )}

      <details className="planner-import-panel">
        <summary>Import an older browser Planner <span>Only needed for previous local entries</span></summary>
        <div className="planner-import-content">
          <p>Your existing browser copy is never removed automatically. Inspect it first, then explicitly import new entries into the shared database.</p>
          <div className="planner-import-actions">
            <button className="button secondary compact" type="button" onClick={inspectLocal}>Inspect local entries</button>
            {localItems && <span>{localItems.length} local · {newLocalItems.length} new · {localItems.length - newLocalItems.length} already in cloud</span>}
            {localItems && newLocalItems.length > 0 && <button className="button primary compact" type="button" onClick={() => void importLocal()} disabled={saving}>Import {newLocalItems.length} entries</button>}
          </div>
        </div>
      </details>

      <p className="planner-footnote">Saved to the shared PostgreSQL workspace. Checklist updates use the same version checks as other changes, so one device cannot silently overwrite newer work from another.</p>
    </section>
  );
}
