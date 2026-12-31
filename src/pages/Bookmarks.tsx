import { useMemo, useState } from "react";
import { Bookmark, ExternalLink, Search, Trash2 } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { languageColor } from "../lib/languageColors";
import { navigate } from "../lib/router";
import { useBookmarks } from "../stores/bookmarks";
import { RelativeTime } from "../components/RelativeTime";

export default function Bookmarks() {
  useDocumentTitle("Watchlist");
  const profiles = useBookmarks((s) => s.profiles);
  const repos = useBookmarks((s) => s.repos);
  const removeProfile = useBookmarks((s) => s.removeProfile);
  const removeRepo = useBookmarks((s) => s.removeRepo);
  const updateProfileNote = useBookmarks((s) => s.updateProfileNote);
  const updateRepoNote = useBookmarks((s) => s.updateRepoNote);
  const clear = useBookmarks((s) => s.clear);

  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"all" | "profiles" | "repos">("all");

  const q = query.trim().toLowerCase();

  const filteredProfiles = useMemo(
    () =>
      profiles.filter(
        (p) =>
          !q ||
          p.login.toLowerCase().includes(q) ||
          (p.name ?? "").toLowerCase().includes(q) ||
          p.note.toLowerCase().includes(q),
      ),
    [profiles, q],
  );

  const filteredRepos = useMemo(
    () =>
      repos.filter(
        (r) =>
          !q ||
          r.fullName.toLowerCase().includes(q) ||
          (r.language ?? "").toLowerCase().includes(q) ||
          r.note.toLowerCase().includes(q),
      ),
    [repos, q],
  );

  const totalSaved = profiles.length + repos.length;
  const showProfiles = tab === "all" || tab === "profiles";
  const showRepos = tab === "all" || tab === "repos";

  return (
    <div className="dashboard">
      <section className={`hero${totalSaved > 0 ? " hero--compact" : ""}`}>
        <span className="eyebrow">Workspace</span>
        <h1>Watchlist</h1>
        <p>Saved GitHub profiles and repositories with private notes, stored locally in your browser.</p>

        {totalSaved > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "0.75rem",
            }}
          >
            <div className="search-field" style={{ maxWidth: "24rem", flex: "1 1 16rem" }}>
              <Search className="search-field__icon" size={16} aria-hidden />
              <input
                aria-label="Filter watchlist"
                placeholder="Search saved profiles, repos, or notes…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div role="group" aria-label="Watchlist filter" style={{ display: "inline-flex", gap: "0.35rem" }}>
              <button
                type="button"
                className={`chip${tab === "all" ? " chip--active" : ""}`}
                aria-pressed={tab === "all"}
                onClick={() => setTab("all")}
              >
                All ({totalSaved})
              </button>
              <button
                type="button"
                className={`chip${tab === "profiles" ? " chip--active" : ""}`}
                aria-pressed={tab === "profiles"}
                onClick={() => setTab("profiles")}
              >
                Profiles ({profiles.length})
              </button>
              <button
                type="button"
                className={`chip${tab === "repos" ? " chip--active" : ""}`}
                aria-pressed={tab === "repos"}
                onClick={() => setTab("repos")}
              >
                Repos ({repos.length})
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="content" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {totalSaved === 0 ? (
          <EmptyState
            icon={Bookmark}
            title="Your watchlist is empty"
            text="Click Save on any developer profile or Repo Buddy report to bookmark it here with private notes."
          />
        ) : (
          <>
            {showProfiles && (
              <section aria-labelledby="saved-profiles-title" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div className="section-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 id="saved-profiles-title">Saved profiles ({filteredProfiles.length})</h2>
                </div>
                {filteredProfiles.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.9rem" }}>
                    No saved profiles match your filter.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 20rem), 1fr))",
                      gap: "0.9rem",
                    }}
                  >
                    {filteredProfiles.map((p) => (
                      <article
                        key={p.login}
                        className="card-vignette"
                        style={{ display: "flex", flexDirection: "column", gap: "0.75rem", padding: "1rem 1.1rem" }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <img
                            src={p.avatarUrl}
                            alt=""
                            width={42}
                            height={42}
                            referrerPolicy="no-referrer"
                            style={{ borderRadius: "10px", flexShrink: 0, background: "var(--surface-3)" }}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <strong style={{ display: "block", color: "var(--text)", fontSize: "0.95rem" }}>
                              {p.name || p.login}
                            </strong>
                            <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                              @{p.login} · saved <RelativeTime date={new Date(p.savedAt).toISOString()} />
                            </span>
                          </div>
                          <button
                            type="button"
                            className="chip"
                            aria-label={`Remove ${p.login} from watchlist`}
                            title="Remove"
                            onClick={() => removeProfile(p.login)}
                            style={{ padding: "0.35rem" }}
                          >
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          value={p.note}
                          onChange={(e) => updateProfileNote(p.login, e.target.value)}
                          placeholder="Add a private note…"
                          aria-label={`Note for ${p.login}`}
                          style={{
                            width: "100%",
                            resize: "vertical",
                            borderRadius: "var(--radius)",
                            border: "1px solid var(--border)",
                            background: "var(--surface-2)",
                            color: "var(--text)",
                            padding: "0.45rem 0.6rem",
                            fontSize: "0.82rem",
                            fontFamily: "inherit",
                          }}
                        />

                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                          <button
                            type="button"
                            className="chip"
                            onClick={() => navigate({ name: "analyze", username: p.login })}
                          >
                            Analyze
                          </button>
                          <button
                            type="button"
                            className="chip"
                            onClick={() => navigate({ name: "devcard", username: p.login })}
                          >
                            Card Buddy
                          </button>
                          <a
                            className="chip"
                            href={`https://github.com/${encodeURIComponent(p.login)}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                          >
                            GitHub <ExternalLink size={12} aria-hidden />
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {showRepos && (
              <section aria-labelledby="saved-repos-title" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                <div className="section-head">
                  <h2 id="saved-repos-title">Saved repositories ({filteredRepos.length})</h2>
                </div>
                {filteredRepos.length === 0 ? (
                  <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.9rem" }}>
                    No saved repositories match your filter.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 20rem), 1fr))",
                      gap: "0.9rem",
                    }}
                  >
                    {filteredRepos.map((r) => {
                      const [owner, repo] = r.fullName.split("/");
                      return (
                        <article
                          key={r.fullName}
                          className="card-vignette"
                          style={{ display: "flex", flexDirection: "column", gap: "0.75rem", padding: "1rem 1.1rem" }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            <img
                              src={r.avatarUrl}
                              alt=""
                              width={42}
                              height={42}
                              referrerPolicy="no-referrer"
                              style={{ borderRadius: "10px", flexShrink: 0, background: "var(--surface-3)" }}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <strong
                                style={{
                                  display: "block",
                                  color: "var(--text)",
                                  fontSize: "0.95rem",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {r.fullName}
                              </strong>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.35rem",
                                  fontSize: "0.8rem",
                                  color: "var(--text-muted)",
                                }}
                              >
                                {r.language && (
                                  <>
                                    <span className="lang-dot" style={{ backgroundColor: languageColor(r.language) }} />
                                    {r.language} ·
                                  </>
                                )}{" "}
                                saved <RelativeTime date={new Date(r.savedAt).toISOString()} />
                              </span>
                            </div>
                            <button
                              type="button"
                              className="chip"
                              aria-label={`Remove ${r.fullName} from watchlist`}
                              title="Remove"
                              onClick={() => removeRepo(r.fullName)}
                              style={{ padding: "0.35rem" }}
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            value={r.note}
                            onChange={(e) => updateRepoNote(r.fullName, e.target.value)}
                            placeholder="Add a private note…"
                            aria-label={`Note for ${r.fullName}`}
                            style={{
                              width: "100%",
                              resize: "vertical",
                              borderRadius: "var(--radius)",
                              border: "1px solid var(--border)",
                              background: "var(--surface-2)",
                              color: "var(--text)",
                              padding: "0.45rem 0.6rem",
                              fontSize: "0.82rem",
                              fontFamily: "inherit",
                            }}
                          />

                          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                            {owner && repo && (
                              <button
                                type="button"
                                className="chip"
                                onClick={() => navigate({ name: "repo", owner, repo })}
                              >
                                Repo Buddy
                              </button>
                            )}
                            <a
                              className="chip"
                              href={`https://github.com/${r.fullName}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                            >
                              GitHub <ExternalLink size={12} aria-hidden />
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                className="chip"
                onClick={clear}
                style={{ color: "var(--red)" }}
              >
                Clear entire watchlist
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
