import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Download, FileText, Link2 } from "lucide-react";
import { useGithubProfile } from "../hooks/useGithubProfile";
import { useExportableAvatarSrc } from "../hooks/useExportableAvatarSrc";
import {
  calculateDeveloperScore,
  computeStreaks,
  getPersona,
  getTier,
  languageStats,
} from "../lib/analytics";
import { buildDevCardContent, DEVCARD_THEMES, type DevCardTheme } from "../lib/devcard";
import { formatNumber } from "../lib/format";
import { absoluteUrl } from "../lib/router";
import { safeFilenameSegment } from "../utils/exportPdf";
import ErrorState from "./ErrorState";
import Skeleton from "./Skeleton";

const THEME_OPTIONS: { id: DevCardTheme; label: string }[] = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
  { id: "neon", label: "Neon" },
];

/** Mirrors html2canvas clone sanitization in src/utils/exportPdf.ts. */
function applyCloneFixes(clonedDoc: Document, clonedEl: HTMLElement) {
  clonedEl.style.overflow = "visible";
  clonedDoc.querySelectorAll("*").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    if (node.closest("svg")) return;
    node.style.setProperty("backdrop-filter", "none", "important");
    node.style.setProperty("-webkit-backdrop-filter", "none", "important");
    node.style.setProperty("transform", "none", "important");
    node.style.setProperty("filter", "none", "important");
    node.style.setProperty("opacity", "1", "important");
    node.style.setProperty("mix-blend-mode", "normal", "important");
    node.style.setProperty("overflow", "visible", "important");
  });
}

async function captureDevCardCanvas(element: HTMLElement, backgroundColor: string): Promise<HTMLCanvasElement> {
  const { default: html2canvas } = await import("html2canvas");
  const baseOptions = {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor,
    imageTimeout: 25000,
    onclone(clonedDoc: Document, clonedEl: HTMLElement) {
      applyCloneFixes(clonedDoc, clonedEl);
    },
  };
  try {
    return await html2canvas(element, { ...baseOptions, foreignObjectRendering: true });
  } catch {
    return await html2canvas(element, { ...baseOptions, foreignObjectRendering: false });
  }
}

export default function DevCard({ username }: { username: string }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<DevCardTheme>("dark");
  const [busy, setBusy] = useState<"png" | "pdf" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const { data, isPending, error, refetch } = useGithubProfile(username);
  const user = data?.user;
  const repos = useMemo(() => data?.repos ?? [], [data]);
  const { src: avatarSrc } = useExportableAvatarSrc(user?.avatar_url ?? "");

  // Read-only subscription to ContributionGraph's cache entry (zero extra fetch).
  const { data: contribData, isError: contribError } = useQuery<{ contributions: { date: string; count: number }[] }>({
    queryKey: ["contributions", user?.login.toLowerCase() ?? ""],
    enabled: false,
  });

  const streaks = useMemo(() => {
    if (contribError || !contribData?.contributions?.length) return null;
    return computeStreaks(contribData.contributions);
  }, [contribData, contribError]);

  const content = useMemo(() => {
    if (!user) return null;
    const score = calculateDeveloperScore(user, repos);
    return buildDevCardContent(
      user,
      repos,
      {
        tier: getTier(score),
        persona: getPersona(repos),
        languages: languageStats(repos),
      },
      { streaks },
    );
  }, [user, repos, streaks]);

  if (isPending) {
    return (
      <section className="card-vignette" aria-busy="true" aria-label="Loading dev card">
        <div className="panel-title-row">
          <h3>Dev Card</h3>
        </div>
        <Skeleton width="420px" height="320px" style={{ margin: "0 auto", maxWidth: "100%", borderRadius: "24px" }} />
      </section>
    );
  }

  if (error) {
    return (
      <section className="card-vignette">
        <div className="panel-title-row">
          <h3>Dev Card</h3>
        </div>
        <ErrorState error={error} onRetry={() => refetch()} />
      </section>
    );
  }

  if (!user || !content) return null;

  const palette = DEVCARD_THEMES[theme];
  const cardVars = {
    "--dc-bg": palette.bg,
    "--dc-panel": palette.panel,
    "--dc-border": palette.border,
    "--dc-text": palette.text,
    "--dc-muted": palette.muted,
    "--dc-brand": palette.brand,
    "--dc-accent": palette.accent,
    "--dc-glow": palette.glow,
  } as CSSProperties;

  const fileBase = `${safeFilenameSegment(user.login)}-devcard-${theme}`;
  const initials = content.name.slice(0, 1).toUpperCase() || "?";

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setBusy("png");
    setExportError(null);
    try {
      const canvas = await captureDevCardCanvas(cardRef.current, palette.bg);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not create PNG image.");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileBase}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Could not export PNG. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const handleExportPdf = async () => {
    if (!cardRef.current) return;
    setBusy("pdf");
    setExportError(null);
    try {
      const canvas = await captureDevCardCanvas(cardRef.current, palette.bg);
      const imgData = canvas.toDataURL("image/png");
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({
        orientation: canvas.width > canvas.height ? "landscape" : "portrait",
        unit: "px",
        format: [canvas.width, canvas.height],
      });
      pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
      pdf.save(`${fileBase}.pdf`);
    } catch {
      setExportError("Could not export PDF. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(absoluteUrl({ name: "devcard", username: user.login }));
      setCopiedLink(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setExportError("Could not copy link. Please copy the URL from your browser bar.");
    }
  };

  return (
    <section className="card-vignette" aria-label="Shareable Dev Card">
      <div
        className="panel-title-row"
        style={{ flexWrap: "wrap", gap: "0.75rem", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}
      >
        <h3 style={{ margin: 0 }}>Dev Card</h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
          <div role="group" aria-label="Dev Card theme" style={{ display: "inline-flex", gap: "0.35rem" }}>
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip${theme === opt.id ? " chip--active" : ""}`}
                aria-pressed={theme === opt.id}
                onClick={() => setTheme(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => void handleCopyLink()}
            aria-live="polite"
          >
            {copiedLink ? <Check size={14} aria-hidden /> : <Link2 size={14} aria-hidden />}
            {copiedLink ? "Copied!" : "Copy link"}
          </button>
          <button
            type="button"
            className="btn btn--sm"
            disabled={busy !== null}
            onClick={() => void handleDownloadPng()}
          >
            <Download size={14} aria-hidden />
            {busy === "png" ? "Capturing…" : "Download PNG"}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy !== null}
            onClick={() => void handleExportPdf()}
          >
            <FileText size={14} aria-hidden />
            {busy === "pdf" ? "Exporting…" : "Export PDF"}
          </button>
        </div>
      </div>

      {exportError && (
        <p role="alert" style={{ color: "var(--red)", fontSize: "0.85rem", marginBottom: "1rem" }}>
          {exportError}
        </p>
      )}

      <div style={{ display: "flex", justifyContent: "center", padding: "0.5rem 0" }}>
        {/* Capture target: ONLY the 420px card element itself, never the outer section or controls. */}
        <div
          ref={cardRef}
          className="dev-card"
          style={{
            ...cardVars,
            position: "relative",
            width: "100%",
            maxWidth: "420px",
            padding: "28px",
            borderRadius: "24px",
            background: "var(--dc-panel)",
            border: "1px solid var(--dc-border)",
            color: "var(--dc-text)",
            overflow: "hidden",
            fontFamily: "var(--font)",
            boxShadow: "0 18px 48px rgba(0, 0, 0, 0.35)",
          }}
        >
          {/* Ambient radial glow behind avatar */}
          <div
            aria-hidden
            style={{
              position: "absolute",
              top: "-70px",
              left: "-50px",
              width: "220px",
              height: "220px",
              borderRadius: "50%",
              background: "radial-gradient(circle, var(--dc-glow), transparent 70%)",
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px" }}>
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={`${content.name}'s avatar`}
                loading="eager"
                decoding="async"
                referrerPolicy="no-referrer"
                {...(/^https?:\/\//.test(avatarSrc) ? { crossOrigin: "anonymous" as const } : {})}
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "50%",
                  border: "2px solid var(--dc-border)",
                  objectFit: "cover",
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                aria-hidden
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "50%",
                  border: "2px solid var(--dc-border)",
                  background: "var(--dc-bg)",
                  color: "var(--dc-accent)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "1.6rem",
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {initials}
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "1.2rem", fontWeight: 800, lineHeight: 1.2, wordBreak: "break-word" }}>
                {content.name}
              </div>
              <div style={{ fontSize: "0.88rem", color: "var(--dc-muted)", marginTop: "2px" }}>
                {content.handle}
              </div>
              {content.location && (
                <div style={{ fontSize: "0.78rem", color: "var(--dc-muted)", marginTop: "4px" }}>
                  {content.location}
                </div>
              )}
            </div>
          </div>

          <p style={{ position: "relative", fontSize: "0.9rem", lineHeight: 1.5, color: "var(--dc-text)", marginBottom: "10px", opacity: content.bio ? 0.9 : 0.65 }}>
            {content.bio || "Open-source developer on GitHub."}
          </p>

          <p style={{ position: "relative", fontSize: "0.86rem", fontStyle: "italic", lineHeight: 1.5, color: "var(--dc-accent)", marginBottom: "16px" }}>
            &ldquo;{content.vibe}&rdquo;
          </p>

          <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
            {content.topSkills.map((skill) => (
              <span
                key={skill}
                style={{
                  padding: "4px 11px",
                  borderRadius: "999px",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  color: "var(--dc-accent)",
                  background: "var(--dc-bg)",
                  border: "1px solid var(--dc-border)",
                }}
              >
                {skill}
              </span>
            ))}
          </div>

          <div
            style={{
              position: "relative",
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "8px",
              padding: "12px",
              borderRadius: "14px",
              background: "var(--dc-bg)",
              border: "1px solid var(--dc-border)",
              textAlign: "center",
              marginBottom: content.topRepos.length > 0 ? "16px" : "12px",
            }}
          >
            <div>
              <div style={{ fontSize: "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                {formatNumber(content.stats.repos)}
              </div>
              <div style={{ fontSize: "0.7rem", color: "var(--dc-muted)" }}>Repos</div>
            </div>
            <div>
              <div style={{ fontSize: "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                {formatNumber(content.stats.followers)}
              </div>
              <div style={{ fontSize: "0.7rem", color: "var(--dc-muted)" }}>Followers</div>
            </div>
            <div>
              <div style={{ fontSize: "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                {formatNumber(content.stats.languages)}
              </div>
              <div style={{ fontSize: "0.7rem", color: "var(--dc-muted)" }}>Languages</div>
            </div>
          </div>

          {content.topRepos.length > 0 && (
            <div style={{ position: "relative", marginBottom: "14px" }}>
              <div style={{ fontSize: "0.8rem", fontWeight: 700, marginBottom: "8px", color: "var(--dc-text)" }}>
                Top Projects
              </div>
              <ul style={{ listStyle: "none", display: "grid", gap: "8px", margin: 0, padding: 0 }}>
                {content.topRepos.map((repo) => (
                  <li
                    key={repo.url}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "10px",
                      background: "var(--dc-bg)",
                      border: "1px solid var(--dc-border)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "baseline" }}>
                      <a
                        href={repo.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "var(--dc-brand)", fontWeight: 700, fontSize: "0.84rem", textDecoration: "none", wordBreak: "break-word" }}
                      >
                        {repo.name}
                      </a>
                      <span style={{ fontSize: "0.74rem", color: "var(--dc-muted)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                        {formatNumber(repo.stars)} ★
                      </span>
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--dc-muted)", marginTop: "2px", lineHeight: 1.4 }}>
                      {repo.description}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div
            style={{
              position: "relative",
              paddingTop: "12px",
              borderTop: "1px solid var(--dc-border)",
              fontSize: "0.8rem",
              color: "var(--dc-muted)",
              lineHeight: 1.45,
            }}
          >
            <strong style={{ color: "var(--dc-text)" }}>Fun fact:</strong> {content.funFact}
          </div>
        </div>
      </div>
    </section>
  );
}
