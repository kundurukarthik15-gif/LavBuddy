import { Check, Plus } from "lucide-react";
import { navigate } from "../lib/router";
import type { RankedMatch } from "../lib/matchmaker";
import { usePlanner } from "../stores/planner";
import { RelativeTime } from "./RelativeTime";

export default function MatchCard({ match }: { match: RankedMatch }) {
  const { issue, score, reasons } = match;
  const [owner, repo] = issue.repo.split("/");
  const barColor = score >= 70 ? "var(--green)" : "var(--brand)";
  const addItem = usePlanner((s) => s.addItem);
  const isPlanned = usePlanner((s) =>
    s.items.some((item) => item.url && item.url.replace(/\/+$/, "").toLowerCase() === issue.html_url.replace(/\/+$/, "").toLowerCase()),
  );

  return (
    <article
      className="card-vignette"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        padding: "1.15rem 1.25rem",
        borderRadius: "var(--radius-lg)",
        border: "1px solid var(--border)",
        background: "var(--surface-2)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
          <span
            style={{
              fontSize: "1.5rem",
              fontWeight: 800,
              fontVariantNumeric: "tabular-nums",
              color: barColor,
              lineHeight: 1,
            }}
          >
            {score}%
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem", minWidth: "7rem" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600 }}>
              Match score
            </span>
            <div
              aria-hidden
              style={{
                width: "7.5rem",
                height: "0.4rem",
                borderRadius: "999px",
                background: "var(--surface-3)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${score}%`,
                  height: "100%",
                  borderRadius: "999px",
                  background: barColor,
                }}
              />
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          {issue.language && <span className="repo-label">{issue.language}</span>}
          <button
            type="button"
            className={`chip${isPlanned ? " chip--active" : ""}`}
            disabled={isPlanned}
            onClick={() =>
              addItem({
                title: `#${issue.number} ${issue.title}`,
                repo: issue.repo,
                url: issue.html_url,
                column: "saved",
              })
            }
            style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.78rem" }}
            title={isPlanned ? "Already in Contribution Planner" : "Add to Contribution Planner"}
          >
            {isPlanned ? <Check size={12} aria-hidden /> : <Plus size={12} aria-hidden />}
            {isPlanned ? "Planned" : "Plan"}
          </button>
          <a
            className="pdf-export-btn"
            href={issue.html_url}
            target="_blank"
            rel="noreferrer"
          >
            View issue →
          </a>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <a
            href={`https://github.com/${issue.repo}`}
            target="_blank"
            rel="noreferrer"
            style={{ fontSize: "0.85rem", fontWeight: 600, color: "var(--brand)" }}
          >
            {issue.repo} #{issue.number}
          </a>
          {owner && repo && (
            <button
              type="button"
              className="program-issue__repo"
              onClick={() => navigate({ name: "repo", owner, repo })}
              title="Inspect repository health with Repo Buddy"
            >
              Repo Buddy
            </button>
          )}
          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            opened <RelativeTime date={issue.created_at} /> · {issue.comments} replies
          </span>
        </div>

        <a
          href={issue.html_url}
          target="_blank"
          rel="noreferrer"
          className="repo-issues__title"
          style={{ fontSize: "1.02rem", fontWeight: 700, color: "var(--text)" }}
        >
          {issue.title}
        </a>
      </div>

      {reasons.length > 0 && (
        <ul
          style={{
            margin: 0,
            paddingLeft: "1.15rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.25rem",
            fontSize: "0.85rem",
            color: "var(--text-muted)",
          }}
        >
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
