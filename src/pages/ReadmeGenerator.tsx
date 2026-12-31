import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, FileText } from "lucide-react";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import SearchBar from "../components/SearchBar";
import Skeleton from "../components/Skeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { computeStreaks } from "../lib/analytics";
import { authClient } from "../lib/authClient";
import {
  buildReadme,
  DEFAULT_README_SECTIONS,
  deriveReadmeAnalytics,
  README_PRESETS,
  type ReadmePreset,
  type ReadmeSections,
} from "../lib/readme";
import { buildPath, navigate } from "../lib/router";

const SECTION_LABELS: { key: keyof ReadmeSections; label: string }[] = [
  { key: "header", label: "Header" },
  { key: "about", label: "About" },
  { key: "languages", label: "Languages" },
  { key: "stats", label: "Stats" },
  { key: "featured", label: "Featured" },
  { key: "streak", label: "Streak" },
  { key: "links", label: "Links" },
];

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

function renderInlineMarkdown(text: string): ReactNode[] {
  return text.split(INLINE_TOKEN_RE).map((part, idx) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (bold) return <strong key={idx}>{bold[1]}</strong>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      const safeHref = /^https?:\/\//i.test(link[2]) ? link[2] : undefined;
      return safeHref ? (
        <a key={idx} href={safeHref} target="_blank" rel="noreferrer">
          {link[1]}
        </a>
      ) : (
        <span key={idx}>{link[1]}</span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function StyledMarkdownPreview({ markdown }: { markdown: string }) {
  const blocks = markdown.split(/\n\n+/).filter(Boolean);
  return (
    <div
      style={{
        display: "grid",
        gap: "0.9rem",
        padding: "1.25rem 1.4rem",
        maxHeight: "30rem",
        overflow: "auto",
        borderRadius: "var(--radius)",
        border: "1px solid var(--border)",
        background: "var(--surface-2)",
        color: "var(--text)",
        lineHeight: 1.6,
      }}
    >
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.length === 1 && block.startsWith("# ")) {
          return (
            <h2 key={i} style={{ margin: 0, fontSize: "1.4rem", fontWeight: 800 }}>
              {renderInlineMarkdown(block.slice(2))}
            </h2>
          );
        }
        if (lines.length === 1 && block.startsWith("## ")) {
          return (
            <h3
              key={i}
              style={{
                margin: "0.25rem 0 0",
                paddingBottom: "0.3rem",
                borderBottom: "1px solid var(--border)",
                fontSize: "1.05rem",
                fontWeight: 700,
              }}
            >
              {renderInlineMarkdown(block.slice(3))}
            </h3>
          );
        }
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={i} style={{ margin: 0, paddingLeft: "1.25rem", display: "grid", gap: "0.25rem", fontSize: "0.92rem" }}>
              {lines.map((line, j) => (
                <li key={j}>{renderInlineMarkdown(line.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} style={{ margin: 0, fontSize: "0.92rem", color: "var(--text-muted)" }}>
            {renderInlineMarkdown(block)}
          </p>
        );
      })}
    </div>
  );
}

export default function ReadmeGenerator({ username }: { username?: string }) {
  const session = authClient.useSession();
  const signedInLogin = (session.data?.user as { login?: string | null } | undefined)?.login ?? undefined;
  const activeUsername = username ?? signedInLogin;

  const [sections, setSections] = useState<ReadmeSections>(DEFAULT_README_SECTIONS);
  const [previewMode, setPreviewMode] = useState<"styled" | "raw">("styled");
  const [copied, setCopied] = useState(false);

  const { data, isPending, error, refetch } = useGithubProfile(activeUsername);
  const resolvedLogin = data?.user.login ?? activeUsername ?? "";

  // Read-only subscription to ContributionGraph's cache entry (no extra fetch).
  const { data: contribData } = useQuery<{ contributions: { date: string; count: number }[] }>({
    queryKey: ["contributions", resolvedLogin.toLowerCase()],
    enabled: false,
  });

  const streaks = useMemo(() => {
    if (!contribData?.contributions?.length) return null;
    return computeStreaks(contribData.contributions);
  }, [contribData]);

  const markdown = useMemo(() => {
    if (!data) return "";
    const analytics = deriveReadmeAnalytics(data, streaks);
    return buildReadme(data, analytics, {
      sections,
      username: data.user.login,
    });
  }, [data, streaks, sections]);

  useDocumentTitle(activeUsername ? `README · @${activeUsername}` : "README Generator");

  const toggleSection = (key: keyof ReadmeSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleDownload = () => {
    if (!markdown) return;
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${resolvedLogin || "profile"}-README.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasOutput = markdown.length > 0;

  return (
    <div className="dashboard">
      <section className={`hero${activeUsername ? " hero--compact" : ""}`}>
        <span className="eyebrow">Profile README</span>
        <h1>README Generator</h1>
        <p>Build a clean, deterministic Markdown README from your GitHub profile and analytics.</p>

        <SearchBar
          key={activeUsername ?? ""}
          initialValue={activeUsername ?? ""}
          autoFocus={!activeUsername}
          onSearch={(u) => navigate({ name: "readme", username: u })}
        />

        {activeUsername && (
          <div className="hero-pdf-row">
            <button
              type="button"
              className="pdf-export-btn"
              onClick={() => void handleCopy()}
              disabled={!hasOutput}
            >
              {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              <span>{copied ? "Copied!" : "Copy Markdown"}</span>
            </button>
            <button
              type="button"
              className="pdf-export-btn"
              onClick={handleDownload}
              disabled={!hasOutput}
            >
              <Download size={16} aria-hidden />
              <span>Download .md</span>
            </button>
          </div>
        )}
      </section>

      {!activeUsername ? (
        <EmptyState
          icon={FileText}
          title="Generate a profile README"
          text="Enter a GitHub username to generate copy-ready Markdown with your stats, languages, and featured repos."
          examples={["octocat", "torvalds", "gaearon"].map((u) => ({
            label: u,
            to: { name: "readme", username: u },
          }))}
          points={[
            "Toggle any section on or off",
            "Deterministic output — no timestamps or randomness",
            "Plain-text GitHub stats summary (no external image needed)",
            "Copy or download as README.md",
          ]}
        />
      ) : isPending ? (
        <div className="card-vignette" aria-busy="true" aria-label="Loading profile">
          <Skeleton height="2rem" width="40%" />
          <Skeleton height="1rem" width="65%" style={{ marginTop: "0.75rem" }} />
          <Skeleton height="16rem" style={{ marginTop: "1.25rem" }} />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="content" style={{ display: "grid", gap: "1.25rem" }}>
          <section className="card-vignette" aria-label="README sections">
            <div className="panel-title-row" style={{ flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0 }}>Sections</h3>
              <div role="group" aria-label="README style presets" style={{ display: "inline-flex", flexWrap: "wrap", gap: "0.35rem" }}>
                {(Object.keys(README_PRESETS) as ReadmePreset[]).map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    className="chip"
                    onClick={() => setSections({ ...README_PRESETS[presetKey].sections })}
                  >
                    {README_PRESETS[presetKey].label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem 1.25rem" }}>
              {SECTION_LABELS.map(({ key, label }) => (
                <label
                  key={key}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    cursor: "pointer",
                    color: "var(--text)",
                    fontSize: "0.9rem",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={sections[key]}
                    onChange={() => toggleSection(key)}
                    style={{ accentColor: "var(--brand)" }}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {sections.streak && !streaks && resolvedLogin && (
              <p style={{ marginTop: "0.75rem", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                Open{" "}
                <a
                  href={buildPath({ name: "analyze", username: resolvedLogin })}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate({ name: "analyze", username: resolvedLogin });
                  }}
                >
                  /analyze/{resolvedLogin}
                </a>{" "}
                once to load streak data.
              </p>
            )}
          </section>

          <section className="card-vignette" aria-label="Markdown preview">
            <div className="panel-title-row" style={{ flexWrap: "wrap", gap: "0.75rem", marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0 }}>Preview</h3>
              <div role="group" aria-label="Preview format" style={{ display: "inline-flex", gap: "0.35rem" }}>
                <button
                  type="button"
                  className={`chip${previewMode === "styled" ? " chip--active" : ""}`}
                  aria-pressed={previewMode === "styled"}
                  onClick={() => setPreviewMode("styled")}
                >
                  Styled
                </button>
                <button
                  type="button"
                  className={`chip${previewMode === "raw" ? " chip--active" : ""}`}
                  aria-pressed={previewMode === "raw"}
                  onClick={() => setPreviewMode("raw")}
                >
                  Raw Markdown
                </button>
              </div>
            </div>
            {!hasOutput ? (
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                Select at least one section.
              </p>
            ) : previewMode === "styled" ? (
              <StyledMarkdownPreview markdown={markdown} />
            ) : (
              <pre
                style={{
                  margin: 0,
                  padding: "1rem 1.25rem",
                  maxHeight: "30rem",
                  overflow: "auto",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--border)",
                  background: "var(--surface-2)",
                  color: "var(--text)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.85rem",
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                <code>{markdown}</code>
              </pre>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
