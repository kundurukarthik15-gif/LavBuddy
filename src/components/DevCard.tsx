import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, FileText, Link2, RotateCcw, Sparkles } from "lucide-react";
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

type DevCardLayout = "card" | "banner";

const LAYOUT_OPTIONS: { id: DevCardLayout; label: string }[] = [
  { id: "card", label: "Card" },
  { id: "banner", label: "Banner 1200×630" },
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
  const [layout, setLayout] = useState<DevCardLayout>("card");
  const [busy, setBusy] = useState<"png" | "pdf" | "copy-img" | "ai" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [aiOverride, setAiOverride] = useState<{ login: string; bio: string; vibe: string; funFact: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const copyImgTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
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

  const activeAi = aiOverride && aiOverride.login.toLowerCase() === user.login.toLowerCase() ? aiOverride : null;
  const displayedBio = activeAi?.bio ?? content.bio;
  const displayedVibe = activeAi?.vibe ?? content.vibe;
  const displayedFunFact = activeAi?.funFact ?? content.funFact;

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

  const isBanner = layout === "banner";
  const fileBase = `${safeFilenameSegment(user.login)}-devcard${isBanner ? "-banner" : ""}-${theme}`;
  const initials = content.name.slice(0, 1).toUpperCase() || "?";

  const handleCopyImage = async () => {
    if (!cardRef.current) return;
    setBusy("copy-img");
    setExportError(null);
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("Image clipboard not supported");
      }
      const canvas = await captureDevCardCanvas(cardRef.current, palette.bg);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not create PNG image.");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopiedImage(true);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
      copyImgTimerRef.current = window.setTimeout(() => setCopiedImage(false), 1800);
    } catch {
      setExportError("Could not copy image to clipboard. Try Download PNG instead.");
    } finally {
      setBusy(null);
    }
  };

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

  const handleAiEnhance = async () => {
    setBusy("ai");
    setExportError(null);
    try {
      const res = await fetch("/api/devcard-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: content.name,
          login: user.login,
          bio: content.bio,
          persona: getPersona(repos),
          tier: getTier(calculateDeveloperScore(user, repos)).name,
          skills: content.topSkills,
          repos: content.stats.repos,
          followers: content.stats.followers,
          topRepos: content.topRepos,
          streak: streaks?.currentStreak ?? 0,
        }),
      });
      const payload = (await res.json()) as { bio?: string; vibe?: string; funFact?: string; message?: string };
      if (!res.ok || !payload.bio || !payload.vibe || !payload.funFact) {
        setExportError(payload.message || "Could not enhance card with Gemini AI.");
        return;
      }
      setAiOverride({
        login: user.login,
        bio: payload.bio,
        vibe: payload.vibe,
        funFact: payload.funFact,
      });
    } catch {
      setExportError("Could not reach /api/devcard-ai. Please try again.");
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
          <div role="group" aria-label="Dev Card layout" style={{ display: "inline-flex", gap: "0.35rem" }}>
            {LAYOUT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip${layout === opt.id ? " chip--active" : ""}`}
                aria-pressed={layout === opt.id}
                onClick={() => setLayout(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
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
            disabled={busy !== null}
            onClick={() => void handleAiEnhance()}
            title="Rewrite bio, vibe, and fun fact using Gemini AI"
          >
            <Sparkles size={14} aria-hidden />
            {busy === "ai" ? "Enhancing…" : activeAi ? "Re-run AI" : "AI Enhance"}
          </button>
          {activeAi && (
            <button
              type="button"
              className="btn btn--sm"
              disabled={busy !== null}
              onClick={() => setAiOverride(null)}
              title="Reset to default copy"
            >
              <RotateCcw size={14} aria-hidden />
              Reset
            </button>
          )}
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
            onClick={() => void handleCopyImage()}
            aria-live="polite"
          >
            {copiedImage ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {busy === "copy-img" ? "Copying…" : copiedImage ? "Image copied!" : "Copy image"}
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

      <div style={{ display: "flex", justifyContent: "center", padding: "0.5rem 0", overflowX: "auto" }}>
        {/* Capture target: ONLY the card element itself (420px vertical or 600x315px banner -> 1200x630 at scale 2). */}
        <div
          ref={cardRef}
          className="dev-card"
          style={{
            ...cardVars,
            position: "relative",
            width: isBanner ? "600px" : "100%",
            minWidth: isBanner ? "600px" : undefined,
            maxWidth: isBanner ? "600px" : "420px",
            height: isBanner ? "315px" : undefined,
            padding: isBanner ? "24px 28px" : "28px",
            borderRadius: "24px",
            background: "var(--dc-panel)",
            border: "1px solid var(--dc-border)",
            color: "var(--dc-text)",
            overflow: "hidden",
            fontFamily: "var(--font)",
            boxShadow: "0 18px 48px rgba(0, 0, 0, 0.35)",
            display: isBanner ? "grid" : "block",
            gridTemplateColumns: isBanner ? "minmax(0, 1.05fr) minmax(0, 0.95fr)" : undefined,
            gap: isBanner ? "20px" : undefined,
            alignItems: isBanner ? "center" : undefined,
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

          <div style={{ position: "relative", minWidth: 0 }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center", gap: isBanner ? "12px" : "16px", marginBottom: isBanner ? "12px" : "16px" }}>
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={`${content.name}'s avatar`}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  {...(/^https?:\/\//.test(avatarSrc) ? { crossOrigin: "anonymous" as const } : {})}
                  style={{
                    width: isBanner ? "60px" : "72px",
                    height: isBanner ? "60px" : "72px",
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
                    width: isBanner ? "60px" : "72px",
                    height: isBanner ? "60px" : "72px",
                    borderRadius: "50%",
                    border: "2px solid var(--dc-border)",
                    background: "var(--dc-bg)",
                    color: "var(--dc-accent)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: isBanner ? "1.35rem" : "1.6rem",
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {initials}
                </div>
              )}

              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: isBanner ? "1.12rem" : "1.2rem", fontWeight: 800, lineHeight: 1.2, wordBreak: "break-word" }}>
                  {content.name}
                </div>
                <div style={{ fontSize: "0.86rem", color: "var(--dc-muted)", marginTop: "2px" }}>
                  {content.handle}
                </div>
                {content.location && (
                  <div style={{ fontSize: "0.76rem", color: "var(--dc-muted)", marginTop: "3px" }}>
                    {content.location}
                  </div>
                )}
              </div>
            </div>

            <p style={{ position: "relative", fontSize: isBanner ? "0.84rem" : "0.9rem", lineHeight: 1.45, color: "var(--dc-text)", marginBottom: isBanner ? "8px" : "10px", opacity: displayedBio ? 0.9 : 0.65 }}>
              {displayedBio || "Open-source developer on GitHub."}
            </p>

            <p style={{ position: "relative", fontSize: isBanner ? "0.8rem" : "0.86rem", fontStyle: "italic", lineHeight: 1.45, color: "var(--dc-accent)", marginBottom: isBanner ? "10px" : "16px" }}>
              &ldquo;{displayedVibe}&rdquo;
            </p>

            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: isBanner ? "0" : "16px" }}>
              {content.topSkills.map((skill) => (
                <span
                  key={skill}
                  style={{
                    padding: "4px 11px",
                    borderRadius: "999px",
                    fontSize: "0.74rem",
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
          </div>

          <div style={{ position: "relative", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", height: isBanner ? "100%" : undefined }}>
            <div
              style={{
                position: "relative",
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "8px",
                padding: isBanner ? "10px" : "12px",
                borderRadius: "14px",
                background: "var(--dc-bg)",
                border: "1px solid var(--dc-border)",
                textAlign: "center",
                marginBottom: content.topRepos.length > 0 ? (isBanner ? "10px" : "16px") : "12px",
              }}
            >
              <div>
                <div style={{ fontSize: isBanner ? "1rem" : "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {formatNumber(content.stats.repos)}
                </div>
                <div style={{ fontSize: "0.68rem", color: "var(--dc-muted)" }}>Repos</div>
              </div>
              <div>
                <div style={{ fontSize: isBanner ? "1rem" : "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {formatNumber(content.stats.followers)}
                </div>
                <div style={{ fontSize: "0.68rem", color: "var(--dc-muted)" }}>Followers</div>
              </div>
              <div>
                <div style={{ fontSize: isBanner ? "1rem" : "1.1rem", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {formatNumber(content.stats.languages)}
                </div>
                <div style={{ fontSize: "0.68rem", color: "var(--dc-muted)" }}>Languages</div>
              </div>
            </div>

            {content.topRepos.length > 0 && (
              <div style={{ position: "relative", marginBottom: isBanner ? "8px" : "14px" }}>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, marginBottom: isBanner ? "6px" : "8px", color: "var(--dc-text)" }}>
                  Top Projects
                </div>
                <ul style={{ listStyle: "none", display: "grid", gap: isBanner ? "5px" : "8px", margin: 0, padding: 0 }}>
                  {content.topRepos.slice(0, isBanner ? 2 : 3).map((repo) => (
                    <li
                      key={repo.url}
                      style={{
                        padding: isBanner ? "6px 9px" : "8px 10px",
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
                          style={{ color: "var(--dc-brand)", fontWeight: 700, fontSize: isBanner ? "0.8rem" : "0.84rem", textDecoration: "none", wordBreak: "break-word" }}
                        >
                          {repo.name}
                        </a>
                        <span style={{ fontSize: "0.72rem", color: "var(--dc-muted)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                          {formatNumber(repo.stars)} ★
                        </span>
                      </div>
                      {!isBanner && (
                        <div style={{ fontSize: "0.75rem", color: "var(--dc-muted)", marginTop: "2px", lineHeight: 1.4 }}>
                          {repo.description}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div
              style={{
                position: "relative",
                paddingTop: isBanner ? "8px" : "12px",
                borderTop: "1px solid var(--dc-border)",
                fontSize: isBanner ? "0.75rem" : "0.8rem",
                color: "var(--dc-muted)",
                lineHeight: 1.4,
              }}
            >
              <strong style={{ color: "var(--dc-text)" }}>Fun fact:</strong> {displayedFunFact}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
