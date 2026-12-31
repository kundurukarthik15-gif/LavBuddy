import { useMemo, useState, type FormEvent } from "react";
import { useQueries } from "@tanstack/react-query";
import { Download, Save, Trash2, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "../components/EmptyState";
import Skeleton from "../components/Skeleton";
import { chartTooltipStyle } from "../components/chartStyles";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { profileQueryKey } from "../hooks/useGithubProfile";
import { aggregateCohort, buildCohortCsv, MAX_COHORT_SIZE, parseCohortInput, type CohortMemberRow } from "../lib/cohort";
import { formatCompact, formatNumber } from "../lib/format";
import { fetchProfile } from "../lib/github";
import { languageColor } from "../lib/languageColors";
import { navigate } from "../lib/router";
import type { GitHubProfile } from "../lib/types";
import { useGithubToken } from "../stores/auth";
import { useCohorts } from "../stores/cohorts";
import { useRateLimit } from "../stores/settings";

type SortKey = "score" | "stars" | "forks" | "followers" | "originalRepos" | "active90d" | "healthScore";

const SAMPLE_COHORT = ["torvalds", "gaearon", "yyx990803", "sindresorhus"];

export default function Cohort() {
  useDocumentTitle("Team Cohort");
  const token = useGithubToken();
  const setRateLimit = useRateLimit((s) => s.setRateLimit);

  const presets = useCohorts((s) => s.presets);
  const savePreset = useCohorts((s) => s.savePreset);
  const removePreset = useCohorts((s) => s.removePreset);

  const [rawInput, setRawInput] = useState("");
  const [activeLogins, setActiveLogins] = useState<string[]>([]);
  const [presetName, setPresetName] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  const queries = useQueries({
    queries: activeLogins.map((login) => ({
      queryKey: profileQueryKey(login, !!token),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchProfile(login, { signal, token, onRateLimit: setRateLimit }),
      enabled: login.length > 0,
    })),
  });

  const isLoading = activeLogins.length > 0 && queries.some((q) => q.isPending);
  const loadedProfiles = useMemo(
    () =>
      queries
        .map((q) => q.data)
        .filter((d): d is GitHubProfile => Boolean(d)),
    [queries],
  );
  const failedLogins = useMemo(
    () =>
      activeLogins.filter((_, idx) => queries[idx]?.isError),
    [activeLogins, queries],
  );

  const summary = useMemo(() => aggregateCohort(loadedProfiles), [loadedProfiles]);

  const sortedMembers = useMemo(() => {
    const dir = sortDir === "desc" ? -1 : 1;
    return [...summary.members].sort((a, b) => (a[sortKey] - b[sortKey]) * dir || b.score - a.score);
  }, [summary.members, sortKey, sortDir]);

  const handleAnalyze = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseCohortInput(rawInput, MAX_COHORT_SIZE);
    setActiveLogins(parsed);
  };

  const handleLoadPreset = (members: string[]) => {
    setRawInput(members.join(", "));
    setActiveLogins(members);
  };

  const handleSavePreset = () => {
    if (!presetName.trim() || activeLogins.length === 0) return;
    savePreset(presetName, activeLogins);
    setPresetName("");
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const handleExportCsv = () => {
    if (summary.members.length === 0) return;
    const csv = buildCohortCsv(summary);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lavbuddy-cohort-report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: "score", label: "Score" },
    { key: "stars", label: "Stars" },
    { key: "forks", label: "Forks" },
    { key: "followers", label: "Followers" },
    { key: "originalRepos", label: "Repos" },
    { key: "active90d", label: "Active (90d)" },
    { key: "healthScore", label: "Health" },
  ];

  return (
    <div className="dashboard">
      <section className={`hero${activeLogins.length > 0 ? " hero--compact" : ""}`}>
        <span className="eyebrow">Workspace</span>
        <h1>Team &amp; Cohort Dashboard</h1>
        <p>Aggregate up to {MAX_COHORT_SIZE} GitHub profiles side by side — ideal for hackathon teams, study groups, or OSS cohorts.</p>

        <form
          onSubmit={handleAnalyze}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
            width: "100%",
            maxWidth: "46rem",
            marginTop: "0.75rem",
          }}
        >
          <textarea
            rows={2}
            aria-label="GitHub usernames for cohort"
            placeholder="Paste usernames separated by commas or spaces (e.g. torvalds, gaearon, yyx990803)"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            style={{
              width: "100%",
              resize: "vertical",
              borderRadius: "var(--radius)",
              border: "1px solid var(--border)",
              background: "var(--surface-2)",
              color: "var(--text)",
              padding: "0.65rem 0.85rem",
              fontSize: "0.9rem",
              fontFamily: "inherit",
            }}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", justifyContent: "center" }}>
            <button
              type="submit"
              className="pdf-export-btn"
              disabled={parseCohortInput(rawInput).length === 0}
              style={{
                background: "var(--brand)",
                color: "var(--brand-contrast)",
                borderColor: "var(--brand)",
              }}
            >
              Analyze cohort
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => handleLoadPreset(SAMPLE_COHORT)}
            >
              Try sample cohort
            </button>
            {loadedProfiles.length > 0 && (
              <button
                type="button"
                className="pdf-export-btn"
                onClick={handleExportCsv}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              >
                <Download size={14} aria-hidden /> Export CSV
              </button>
            )}
          </div>
        </form>

        {presets.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", justifyContent: "center", marginTop: "0.75rem" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--text-muted)", alignSelf: "center" }}>Saved:</span>
            {presets.map((preset) => (
              <span
                key={preset.id}
                className="chip"
                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", paddingRight: "0.35rem" }}
              >
                <button
                  type="button"
                  onClick={() => handleLoadPreset(preset.members)}
                  style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer", padding: 0, font: "inherit" }}
                >
                  {preset.name} ({preset.members.length})
                </button>
                <button
                  type="button"
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => removePreset(preset.id)}
                  style={{ background: "transparent", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 0, display: "inline-flex" }}
                >
                  <Trash2 size={12} aria-hidden />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="content" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
        {activeLogins.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Compare a team or batch"
            text="Enter up to 12 GitHub usernames above (or try the sample cohort) to view combined stats, shared language strengths, and a sortable table."
          />
        ) : (
          <>
            {failedLogins.length > 0 && (
              <div
                role="status"
                className="card-vignette"
                style={{
                  padding: "0.75rem 1rem",
                  borderColor: "var(--amber)",
                  fontSize: "0.85rem",
                  color: "var(--text-muted)",
                }}
              >
                Could not load: <strong style={{ color: "var(--text)" }}>{failedLogins.join(", ")}</strong>. Showing available members below.
              </div>
            )}

            {isLoading && loadedProfiles.length === 0 ? (
              <div style={{ display: "grid", gap: "0.9rem" }}>
                <Skeleton height="5.5rem" style={{ borderRadius: "var(--radius-lg)" }} />
                <Skeleton height="16rem" style={{ borderRadius: "var(--radius-lg)" }} />
              </div>
            ) : loadedProfiles.length > 0 ? (
              <>
                <div
                  className="card-vignette"
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.65rem",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.9rem 1.15rem",
                  }}
                >
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", alignItems: "center" }}>
                    <input
                      aria-label="Cohort preset name"
                      placeholder="Name this cohort to save…"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      style={{
                        padding: "0.4rem 0.65rem",
                        borderRadius: "var(--radius)",
                        border: "1px solid var(--border)",
                        background: "var(--surface-2)",
                        color: "var(--text)",
                        fontSize: "0.84rem",
                      }}
                    />
                    <button
                      type="button"
                      className="chip"
                      disabled={!presetName.trim()}
                      onClick={handleSavePreset}
                      style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                    >
                      <Save size={13} aria-hidden /> Save preset
                    </button>
                  </div>
                  {isLoading && (
                    <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                      Loading remaining profiles…
                    </span>
                  )}
                </div>

                <div className="analysis-stat-grid">
                  {[
                    { label: "Members", value: formatNumber(summary.totals.memberCount) },
                    { label: "Total Stars", value: formatCompact(summary.totals.stars) },
                    { label: "Total Forks", value: formatCompact(summary.totals.forks) },
                    { label: "Original Repos", value: formatNumber(summary.totals.originalRepos) },
                    { label: "Avg Score", value: formatNumber(summary.totals.avgScore) },
                    { label: "Active (90d)", value: `${formatNumber(summary.totals.activeRepos90d)} repos` },
                  ].map((stat) => (
                    <div key={stat.label} className="analysis-stat">
                      <span>{stat.label}</span>
                      <strong>{stat.value}</strong>
                    </div>
                  ))}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 22rem), 1fr))", gap: "1rem" }}>
                  <div className="card-vignette">
                    <h3 style={{ marginTop: 0 }}>Score Comparison</h3>
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={summary.members} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
                        <XAxis dataKey="login" tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                        <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "color-mix(in srgb, var(--brand) 10%, transparent)" }} />
                        <Bar dataKey="score" name="Dev Score" fill="var(--brand)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="card-vignette">
                    <h3 style={{ marginTop: 0 }}>Shared Languages</h3>
                    {summary.languages.length === 0 ? (
                      <p className="empty-panel-message">No language data across cohort.</p>
                    ) : (
                      <ul className="repo-lang-list" style={{ marginTop: "0.75rem", display: "grid", gap: "0.55rem" }}>
                        {summary.languages.map((lang) => (
                          <li key={lang.name} style={{ display: "grid", gap: "0.25rem" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem" }}>
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                                <span className="lang-dot" style={{ backgroundColor: languageColor(lang.name) }} />
                                {lang.name}
                              </span>
                              <small style={{ color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
                                {lang.repoCount} repos · {lang.percentage}%
                              </small>
                            </div>
                            <div style={{ height: "0.4rem", borderRadius: "999px", background: "var(--surface-3)", overflow: "hidden" }}>
                              <div
                                style={{
                                  width: `${lang.percentage}%`,
                                  height: "100%",
                                  background: languageColor(lang.name),
                                  borderRadius: "999px",
                                }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="card-vignette" style={{ overflowX: "auto" }}>
                  <h3 style={{ marginTop: 0 }}>Member Breakdown</h3>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem", minWidth: "46rem" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)", textAlign: "left", color: "var(--text-muted)" }}>
                        <th style={{ padding: "0.6rem 0.5rem" }}>Developer</th>
                        <th style={{ padding: "0.6rem 0.5rem" }}>Top Language</th>
                        {columns.map((c) => (
                          <th key={c.key} style={{ padding: "0.6rem 0.5rem", textAlign: "right" }}>
                            <button
                              type="button"
                              onClick={() => handleSort(c.key)}
                              style={{
                                background: "transparent",
                                border: "none",
                                color: sortKey === c.key ? "var(--brand)" : "var(--text-muted)",
                                fontWeight: sortKey === c.key ? 700 : 600,
                                cursor: "pointer",
                                font: "inherit",
                                padding: 0,
                              }}
                            >
                              {c.label} {sortKey === c.key ? (sortDir === "desc" ? "↓" : "↑") : ""}
                            </button>
                          </th>
                        ))}
                        <th style={{ padding: "0.6rem 0.5rem", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedMembers.map((m: CohortMemberRow) => (
                        <tr key={m.login} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: "0.65rem 0.5rem" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
                              <img
                                src={m.avatarUrl}
                                alt=""
                                width={28}
                                height={28}
                                referrerPolicy="no-referrer"
                                style={{ borderRadius: "8px", background: "var(--surface-3)" }}
                              />
                              <div>
                                <strong style={{ display: "block", color: "var(--text)" }}>{m.name}</strong>
                                <span style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>@{m.login} · {m.tierName}</span>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", color: "var(--text-muted)" }}>{m.topLanguage}</td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.score)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.stars)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.forks)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.followers)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.originalRepos)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {formatNumber(m.active90d)}
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                            {m.healthScore}%
                          </td>
                          <td style={{ padding: "0.65rem 0.5rem", textAlign: "right", whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              className="chip"
                              style={{ marginRight: "0.3rem", fontSize: "0.74rem" }}
                              onClick={() => navigate({ name: "analyze", username: m.login })}
                            >
                              Analyze
                            </button>
                            <button
                              type="button"
                              className="chip"
                              style={{ fontSize: "0.74rem" }}
                              onClick={() => navigate({ name: "devcard", username: m.login })}
                            >
                              Card
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
