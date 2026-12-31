import { useState, type FormEvent } from "react";
import { ExternalLink, KanbanSquare, Plus, Trash2 } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { navigate } from "../lib/router";
import { PLANNER_COLUMNS, usePlanner, type PlannerColumn, type PlannerItem } from "../stores/planner";

function PlannerCard({
  item,
  onDragStart,
}: {
  item: PlannerItem;
  onDragStart: (id: string) => void;
}) {
  const moveItem = usePlanner((s) => s.moveItem);
  const updateNote = usePlanner((s) => s.updateNote);
  const removeItem = usePlanner((s) => s.removeItem);
  const [editingNote, setEditingNote] = useState(false);

  const [owner, repo] = item.repo.split("/");

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", item.id);
        onDragStart(item.id);
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.55rem",
        padding: "0.8rem",
        borderRadius: "var(--radius)",
        border: "1px solid var(--border)",
        background: "var(--surface-2)",
        cursor: "grab",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.4rem" }}>
        <strong style={{ fontSize: "0.86rem", lineHeight: 1.35, color: "var(--text)" }}>
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              style={{ color: "inherit", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
            >
              {item.title}
              <ExternalLink size={12} aria-hidden style={{ color: "var(--text-muted)", flexShrink: 0 }} />
            </a>
          ) : (
            item.title
          )}
        </strong>
        <button
          type="button"
          aria-label={`Remove ${item.title}`}
          title="Remove"
          onClick={() => removeItem(item.id)}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--text-muted)",
            cursor: "pointer",
            padding: "0.15rem",
            flexShrink: 0,
          }}
        >
          <Trash2 size={13} aria-hidden />
        </button>
      </div>

      {item.repo && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
          {owner && repo ? (
            <button
              type="button"
              className="program-issue__repo"
              onClick={() => navigate({ name: "repo", owner, repo })}
              title="Open in Repo Buddy"
              style={{ fontSize: "0.75rem" }}
            >
              {item.repo}
            </button>
          ) : (
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{item.repo}</span>
          )}
        </div>
      )}

      {editingNote ? (
        <textarea
          rows={2}
          autoFocus
          value={item.note}
          onChange={(e) => updateNote(item.id, e.target.value)}
          onBlur={() => setEditingNote(false)}
          placeholder="Notes, blockers, PR link…"
          aria-label={`Note for ${item.title}`}
          style={{
            width: "100%",
            resize: "vertical",
            borderRadius: "var(--radius)",
            border: "1px solid var(--brand)",
            background: "var(--surface)",
            color: "var(--text)",
            padding: "0.4rem 0.5rem",
            fontSize: "0.78rem",
            fontFamily: "inherit",
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditingNote(true)}
          style={{
            background: "transparent",
            border: "none",
            padding: 0,
            textAlign: "left",
            fontSize: "0.78rem",
            color: item.note ? "var(--text-muted)" : "color-mix(in srgb, var(--text-muted) 70%, transparent)",
            cursor: "text",
            fontStyle: item.note ? "normal" : "italic",
          }}
        >
          {item.note || "+ Add note"}
        </button>
      )}

      <select
        aria-label={`Move ${item.title} to column`}
        value={item.column}
        onChange={(e) => moveItem(item.id, e.target.value as PlannerColumn)}
        style={{
          width: "100%",
          borderRadius: "var(--radius)",
          border: "1px solid var(--border)",
          background: "var(--surface)",
          color: "var(--text-muted)",
          padding: "0.3rem 0.45rem",
          fontSize: "0.76rem",
          fontFamily: "inherit",
        }}
      >
        {PLANNER_COLUMNS.map((c) => (
          <option key={c.id} value={c.id}>
            Move to: {c.label}
          </option>
        ))}
      </select>
    </article>
  );
}

export default function Planner() {
  useDocumentTitle("Contribution Planner");
  const items = usePlanner((s) => s.items);
  const addItem = usePlanner((s) => s.addItem);
  const moveItem = usePlanner((s) => s.moveItem);
  const clearColumn = usePlanner((s) => s.clearColumn);

  const [title, setTitle] = useState("");
  const [repo, setRepo] = useState("");
  const [url, setUrl] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<PlannerColumn | null>(null);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const ok = addItem({ title, repo, url, column: "saved" });
    if (!ok) {
      setFeedback("Enter a task title (or avoid duplicating an existing URL).");
      return;
    }
    setTitle("");
    setRepo("");
    setUrl("");
    setFeedback(null);
  };

  const countFor = (col: PlannerColumn) => items.filter((i) => i.column === col).length;

  return (
    <div className="dashboard">
      <section className="hero hero--compact">
        <span className="eyebrow">Workspace</span>
        <h1>Contribution Planner</h1>
        <p>Track open-source issues from discovery to merged PR. Drag cards across columns or save issues directly from Matchmaker and Repo Buddy.</p>

        <form
          onSubmit={handleAdd}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))",
            gap: "0.55rem",
            width: "100%",
            maxWidth: "56rem",
            marginTop: "0.75rem",
          }}
        >
          <input
            aria-label="Task or issue title"
            placeholder="Issue title (required)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: "var(--radius)",
              border: "1px solid var(--border)",
              background: "var(--surface-2)",
              color: "var(--text)",
              fontSize: "0.86rem",
            }}
          />
          <input
            aria-label="Repository name"
            placeholder="owner/repo (optional)"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: "var(--radius)",
              border: "1px solid var(--border)",
              background: "var(--surface-2)",
              color: "var(--text)",
              fontSize: "0.86rem",
            }}
          />
          <input
            aria-label="Issue or PR URL"
            placeholder="GitHub URL (optional)"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            style={{
              padding: "0.55rem 0.75rem",
              borderRadius: "var(--radius)",
              border: "1px solid var(--border)",
              background: "var(--surface-2)",
              color: "var(--text)",
              fontSize: "0.86rem",
            }}
          />
          <button
            type="submit"
            className="pdf-export-btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.35rem",
              background: "var(--brand)",
              color: "var(--brand-contrast)",
              borderColor: "var(--brand)",
            }}
          >
            <Plus size={15} aria-hidden /> Add task
          </button>
        </form>
        {feedback && (
          <p role="alert" style={{ margin: "0.4rem 0 0", fontSize: "0.82rem", color: "var(--amber)" }}>
            {feedback}
          </p>
        )}
      </section>

      <section className="content" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.6rem",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <span className="badge" style={{ fontVariantNumeric: "tabular-nums" }}>
              Total: {items.length}
            </span>
            <span className="badge" style={{ fontVariantNumeric: "tabular-nums", color: "var(--amber)" }}>
              In Progress: {countFor("in_progress")}
            </span>
            <span className="badge" style={{ fontVariantNumeric: "tabular-nums", color: "var(--brand)" }}>
              PR Opened: {countFor("pr_open")}
            </span>
            <span className="badge" style={{ fontVariantNumeric: "tabular-nums", color: "var(--green)" }}>
              Merged: {countFor("merged")}
            </span>
          </div>
          {countFor("merged") > 0 && (
            <button type="button" className="chip" onClick={() => clearColumn("merged")}>
              Clear merged
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon={KanbanSquare}
            title="No planned contributions yet"
            text="Add an issue above, or click + Plan on any Matchmaker match or Repo Buddy beginner issue."
          />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(15rem, 1fr))",
              gap: "0.85rem",
              alignItems: "start",
            }}
          >
            {PLANNER_COLUMNS.map((col) => {
              const colItems = items.filter((i) => i.column === col.id);
              const isOver = hoverCol === col.id;
              return (
                <section
                  key={col.id}
                  aria-label={`${col.label} column`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setHoverCol(col.id);
                  }}
                  onDragLeave={() => setHoverCol((prev) => (prev === col.id ? null : prev))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData("text/plain") || dragId;
                    if (droppedId) moveItem(droppedId, col.id);
                    setHoverCol(null);
                    setDragId(null);
                  }}
                  className="card-vignette"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.65rem",
                    padding: "0.85rem",
                    minHeight: "10rem",
                    borderColor: isOver ? "var(--brand)" : "var(--border)",
                    background: isOver ? "color-mix(in srgb, var(--brand) 8%, var(--surface))" : "var(--surface)",
                    transition: "border-color 0.15s ease, background 0.15s ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      paddingBottom: "0.4rem",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.4rem",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        color: "var(--text)",
                      }}
                    >
                      <span
                        aria-hidden
                        style={{
                          width: "0.55rem",
                          height: "0.55rem",
                          borderRadius: "999px",
                          background: col.tone,
                        }}
                      />
                      {col.label}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                      {colItems.length}
                    </span>
                  </div>

                  {colItems.length === 0 ? (
                    <p style={{ margin: "0.5rem 0", fontSize: "0.78rem", color: "var(--text-muted)", textAlign: "center" }}>
                      Drop cards here
                    </p>
                  ) : (
                    colItems.map((item) => (
                      <PlannerCard key={item.id} item={item} onDragStart={setDragId} />
                    ))
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
