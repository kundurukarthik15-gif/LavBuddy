import {
  accountAgeYears,
  auditRepos,
  computeTotals,
  getPersona,
  getTier,
  languageStats,
  recentlyActiveRepos,
  scoreBreakdown,
  type StreakStats,
} from "./analytics";
import { formatDate, formatNumber } from "./format";
import type { GitHubProfile } from "./types";
import { safeFilenameSegment } from "../utils/exportPdf";

export interface CvProject {
  name: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  url: string;
}

export interface CvSkill {
  name: string;
  percentage: number;
}

export interface CvData {
  name: string;
  login: string;
  handle: string;
  bio: string;
  location: string | null;
  company: string | null;
  blog: string | null;
  twitter: string | null;
  htmlUrl: string;
  persona: string;
  tierName: string;
  score: number;
  yearsOnGitHub: number;
  hireable: boolean;
  summary: string;
  metrics: { label: string; value: string }[];
  skills: CvSkill[];
  projects: CvProject[];
  highlights: string[];
  generatedDate: string;
}

export function buildCvData(
  profile: GitHubProfile,
  options: { streaks?: StreakStats | null; now?: number } = {},
): CvData {
  const { user, repos } = profile;
  const now = options.now ?? Date.now();
  const totals = computeTotals(repos);
  const breakdown = scoreBreakdown(user, repos);
  const tier = getTier(breakdown.total);
  const persona = getPersona(repos);
  const yearsOnGitHub = accountAgeYears(user.created_at, now);
  const active90d = recentlyActiveRepos(repos, 90, now);
  const langs = languageStats(repos).slice(0, 8);
  const audit = auditRepos(repos);

  const topProjects: CvProject[] = repos
    .filter((r) => !r.fork)
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 5)
    .map((r) => ({
      name: r.name,
      description: r.description?.trim() || "Public repository",
      language: r.language || "Mixed",
      stars: r.stargazers_count || 0,
      forks: r.forks_count || 0,
      url: r.html_url,
    }));

  const topLangText =
    langs.length > 0
      ? langs
          .slice(0, 3)
          .map((l) => l.name)
          .join(", ")
      : "open-source tooling";

  const summary =
    `${persona} with ${yearsOnGitHub} ${yearsOnGitHub === 1 ? "year" : "years"} on GitHub, ` +
    `${formatNumber(totals.originalRepos)} original repositories, and ${formatNumber(totals.stars)} stars earned. ` +
    `Focused on ${topLangText}; currently ranked ${tier.name}.`;

  const metrics: { label: string; value: string }[] = [
    { label: "Total Stars", value: formatNumber(totals.stars) },
    { label: "Total Forks", value: formatNumber(totals.forks) },
    { label: "Original Repos", value: formatNumber(totals.originalRepos) },
    { label: "Followers", value: formatNumber(user.followers) },
    { label: "Active (90d)", value: `${active90d} repo${active90d === 1 ? "" : "s"}` },
  ];

  if (options.streaks && options.streaks.longestStreak > 0) {
    metrics.push({
      label: "Longest Streak",
      value: `${options.streaks.longestStreak} days`,
    });
  } else {
    metrics.push({
      label: "Dev Score",
      value: formatNumber(breakdown.total),
    });
  }

  const highlights: string[] = [
    `Ranked ${tier.name} with a developer score of ${formatNumber(breakdown.total)} across ${formatNumber(user.public_repos)} public repositories.`,
  ];

  if (topProjects[0] && topProjects[0].stars > 0) {
    highlights.push(
      `Flagship project ${topProjects[0].name} (${topProjects[0].language}) has earned ${formatNumber(topProjects[0].stars)} stars and ${formatNumber(topProjects[0].forks)} forks.`,
    );
  }

  highlights.push(
    `Repository quality audit: ${Math.round(audit.documentationRate)}% documented, ${Math.round(audit.licenseRate)}% licensed, and ${Math.round(audit.originalityRate)}% original work.`,
  );

  if (options.streaks && options.streaks.currentStreak > 0) {
    highlights.push(
      `Active contribution streak of ${options.streaks.currentStreak} day${options.streaks.currentStreak === 1 ? "" : "s"} (longest: ${options.streaks.longestStreak} days, ${options.streaks.consistencyPercent}% consistency).`,
    );
  } else if (active90d > 0) {
    highlights.push(
      `Maintained ${active90d} active repositor${active90d === 1 ? "y" : "ies"} with commits pushed in the last 90 days.`,
    );
  }

  return {
    name: user.name?.trim() || user.login,
    login: user.login,
    handle: `@${user.login}`,
    bio: user.bio?.trim() || "",
    location: user.location?.trim() || null,
    company: user.company?.trim() || null,
    blog: user.blog?.trim() || null,
    twitter: user.twitter_username?.trim() || null,
    htmlUrl: user.html_url,
    persona,
    tierName: tier.name,
    score: breakdown.total,
    yearsOnGitHub,
    hireable: Boolean(user.hireable),
    summary,
    metrics,
    skills: langs.map((l) => ({ name: l.name, percentage: Math.round(l.percentage) })),
    projects: topProjects,
    highlights,
    generatedDate: formatDate(now, { month: "short", day: "numeric", year: "numeric" }),
  };
}

function pdfSafe(text: string): string {
  // jsPDF built-in Helvetica supports Latin-1; replace smart glyphs cleanly.
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\xFF]/g, "");
}

/**
 * Generates and downloads a crisp, single-page A4 white + lavender Developer CV
 * using vector text (selectable/searchable PDF, no rasterization blur).
 */
export async function downloadDeveloperCvPdf(
  cv: CvData,
  filename = `${safeFilenameSegment(cv.login)}-developer-cv.pdf`,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageW = pdf.internal.pageSize.getWidth(); // 210
  const pageH = pdf.internal.pageSize.getHeight(); // 297
  const margin = 16;
  const contentW = pageW - margin * 2;

  // Clean white sheet + lavender top bar
  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, pageW, pageH, "F");
  pdf.setFillColor(139, 92, 246);
  pdf.rect(0, 0, pageW, 5, "F");

  let y = 18;

  // Name & role header
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(22);
  pdf.setTextColor(31, 26, 46);
  pdf.text(pdfSafe(cv.name), margin, y);

  // Badge on right
  const badgeText = pdfSafe(cv.tierName.toUpperCase());
  pdf.setFontSize(7.5);
  const badgeW = pdf.getTextWidth(badgeText) + 8;
  pdf.setFillColor(237, 233, 254);
  pdf.roundedRect(pageW - margin - badgeW, y - 5.5, badgeW, 7, 2, 2, "F");
  pdf.setTextColor(124, 58, 237);
  pdf.text(badgeText, pageW - margin - badgeW / 2, y - 0.8, { align: "center" });

  y += 6.5;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10.5);
  pdf.setTextColor(124, 58, 237);
  pdf.text(pdfSafe(`${cv.persona}  ·  ${cv.handle}`), margin, y);

  y += 6;
  const metaParts = [
    cv.location,
    cv.company,
    cv.blog ? cv.blog.replace(/^https?:\/\//, "") : null,
    cv.twitter ? `X @${cv.twitter}` : null,
    cv.htmlUrl.replace(/^https?:\/\//, ""),
  ].filter((x): x is string => Boolean(x));

  pdf.setFontSize(8.5);
  pdf.setTextColor(107, 100, 127);
  const metaLines = pdf.splitTextToSize(pdfSafe(metaParts.join("   |   ")), contentW);
  pdf.text(metaLines, margin, y);
  y += metaLines.length * 4 + 3;

  // Divider
  pdf.setDrawColor(230, 221, 247);
  pdf.setLineWidth(0.4);
  pdf.line(margin, y, pageW - margin, y);
  y += 7;

  const drawSectionTitle = (title: string) => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.setTextColor(124, 58, 237);
    pdf.text(title.toUpperCase(), margin, y);
    y += 1.8;
    pdf.setDrawColor(230, 221, 247);
    pdf.setLineWidth(0.25);
    pdf.line(margin, y, pageW - margin, y);
    y += 5;
  };

  // Summary
  drawSectionTitle("Profile Summary");
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(31, 26, 46);
  const summaryText = cv.bio ? `${cv.bio} ${cv.summary}` : cv.summary;
  const summaryLines = pdf.splitTextToSize(pdfSafe(summaryText), contentW);
  pdf.text(summaryLines, margin, y);
  y += summaryLines.length * 4.5 + 5;

  // Key metrics grid (3x2)
  const cols = 3;
  const gap = 4;
  const boxW = (contentW - gap * (cols - 1)) / cols;
  const boxH = 14;
  cv.metrics.slice(0, 6).forEach((m, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const bx = margin + col * (boxW + gap);
    const by = y + row * (boxH + gap);

    pdf.setFillColor(250, 248, 255);
    pdf.setDrawColor(230, 221, 247);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(bx, by, boxW, boxH, 2, 2, "FD");

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11.5);
    pdf.setTextColor(31, 26, 46);
    pdf.text(pdfSafe(m.value), bx + 4, by + 6.5);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.2);
    pdf.setTextColor(107, 100, 127);
    pdf.text(pdfSafe(m.label.toUpperCase()), bx + 4, by + 11.2);
  });
  y += Math.ceil(Math.min(6, cv.metrics.length) / cols) * (boxH + gap) + 5;

  // Technical skills
  if (cv.skills.length > 0) {
    drawSectionTitle("Technical Skills & Languages");
    const skillCols = 2;
    const sGap = 8;
    const sColW = (contentW - sGap) / skillCols;
    const skillRows = Math.ceil(cv.skills.length / skillCols);

    cv.skills.forEach((s, idx) => {
      const col = idx % skillCols;
      const row = Math.floor(idx / skillCols);
      const sx = margin + col * (sColW + sGap);
      const sy = y + row * 7.5;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      pdf.setTextColor(31, 26, 46);
      pdf.text(pdfSafe(s.name), sx, sy);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(107, 100, 127);
      pdf.text(`${s.percentage}%`, sx + sColW, sy, { align: "right" });

      // Progress bar
      pdf.setFillColor(237, 233, 254);
      pdf.roundedRect(sx, sy + 1.5, sColW, 2, 1, 1, "F");
      pdf.setFillColor(139, 92, 246);
      const fillW = Math.max(2, (sColW * Math.min(100, Math.max(0, s.percentage))) / 100);
      pdf.roundedRect(sx, sy + 1.5, fillW, 2, 1, 1, "F");
    });
    y += skillRows * 7.5 + 5;
  }

  // Selected Open-Source Projects
  if (cv.projects.length > 0) {
    drawSectionTitle("Selected Open-Source Projects");
    for (const p of cv.projects) {
      if (y > pageH - 58) break;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.setTextColor(31, 26, 46);
      pdf.textWithLink(pdfSafe(p.name), margin, y, { url: p.url });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(124, 58, 237);
      const meta = pdfSafe(`${p.language}  ·  ${formatNumber(p.stars)} stars  ·  ${formatNumber(p.forks)} forks`);
      pdf.text(meta, pageW - margin, y, { align: "right" });
      y += 4.3;

      pdf.setFontSize(8.6);
      pdf.setTextColor(75, 70, 92);
      const descLines = pdf.splitTextToSize(pdfSafe(p.description), contentW).slice(0, 2);
      pdf.text(descLines, margin, y);
      y += descLines.length * 4 + 4;
    }
    y += 2;
  }

  // Highlights
  if (cv.highlights.length > 0 && y < pageH - 42) {
    drawSectionTitle("Engineering Highlights");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.8);
    pdf.setTextColor(31, 26, 46);
    for (const h of cv.highlights) {
      if (y > pageH - 22) break;
      const lines = pdf.splitTextToSize(pdfSafe(`-  ${h}`), contentW - 2);
      pdf.text(lines, margin + 1, y);
      y += lines.length * 4.3 + 1.5;
    }
  }

  // Footer
  pdf.setDrawColor(230, 221, 247);
  pdf.setLineWidth(0.25);
  pdf.line(margin, pageH - 13, pageW - margin, pageH - 13);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(107, 100, 127);
  pdf.text(pdfSafe(`Generated by LavBuddy  ·  ${cv.generatedDate}`), margin, pageH - 8);
  pdf.text(pdfSafe(cv.htmlUrl), pageW - margin, pageH - 8, { align: "right" });

  pdf.save(filename);
}
