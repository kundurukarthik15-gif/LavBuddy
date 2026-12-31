import type { GitHubRepo, GitHubUser } from "./types";

/* ----------------------------------------------------------------------------
 * Totals
 * ------------------------------------------------------------------------- */

export interface RepoTotals {
  stars: number;
  forks: number;
  watchers: number;
  /** Open issues plus open pull requests: GitHub's open_issues_count counts both. */
  openIssuesAndPulls: number;
  sizeKb: number;
  originalRepos: number;
  forkedRepos: number;
}

export function computeTotals(repos: readonly GitHubRepo[]): RepoTotals {
  const totals: RepoTotals = {
    stars: 0,
    forks: 0,
    watchers: 0,
    openIssuesAndPulls: 0,
    sizeKb: 0,
    originalRepos: 0,
    forkedRepos: 0,
  };
  for (const repo of repos) {
    totals.stars += repo.stargazers_count || 0;
    totals.forks += repo.forks_count || 0;
    totals.watchers += repo.watchers_count || 0;
    totals.openIssuesAndPulls += repo.open_issues_count || 0;
    totals.sizeKb += repo.size || 0;
    if (repo.fork) totals.forkedRepos++;
    else totals.originalRepos++;
  }
  return totals;
}

/* ----------------------------------------------------------------------------
 * Developer score
 * ------------------------------------------------------------------------- */

export const SCORE_WEIGHTS = {
  stars: 2,
  forks: 1,
  followers: 1,
  originalRepos: 3,
} as const;

export interface ScoreBreakdown {
  total: number;
  parts: { key: keyof typeof SCORE_WEIGHTS; label: string; raw: number; weight: number; points: number }[];
}

const SCORE_LABELS: Record<keyof typeof SCORE_WEIGHTS, string> = {
  stars: "Stars",
  forks: "Forks",
  followers: "Followers",
  originalRepos: "Original repos",
};

/**
 * Developer score = stars×2 + forks + followers + original repos×3.
 * Used by both the analyzer and the comparison so numbers always agree.
 */
export function scoreBreakdown(
  user: Pick<GitHubUser, "followers">,
  repos: readonly GitHubRepo[],
): ScoreBreakdown {
  const totals = computeTotals(repos);
  const raw: Record<keyof typeof SCORE_WEIGHTS, number> = {
    stars: totals.stars,
    forks: totals.forks,
    followers: user.followers || 0,
    originalRepos: totals.originalRepos,
  };
  const parts = (Object.keys(SCORE_WEIGHTS) as (keyof typeof SCORE_WEIGHTS)[]).map((key) => ({
    key,
    label: SCORE_LABELS[key],
    raw: raw[key],
    weight: SCORE_WEIGHTS[key],
    points: raw[key] * SCORE_WEIGHTS[key],
  }));
  return { total: parts.reduce((sum, p) => sum + p.points, 0), parts };
}

export function calculateDeveloperScore(
  user: Pick<GitHubUser, "followers"> | null | undefined,
  repos: readonly GitHubRepo[] | null | undefined,
): number {
  if (!user || !repos) return 0;
  return scoreBreakdown(user, repos).total;
}

/** Log-scaled 0–100 score: 0 at 0, monotonic, and smoothly approaches 100. */
export function normalizedScore(points: number): number {
  if (!Number.isFinite(points) || points <= 0) return 0;
  return Math.min(100, Math.round(100 * (1 - Math.exp(-Math.log10(1 + points) / 2.2))));
}

/* ----------------------------------------------------------------------------
 * Tier & persona
 * ------------------------------------------------------------------------- */

export type TierId = "legend" | "elite" | "rising" | "active" | "enthusiast";

export interface Tier {
  id: TierId;
  name: string;
  /** Minimum score (exclusive) to reach this tier. */
  above: number;
}

export const TIERS: readonly Tier[] = [
  { id: "legend", name: "OSS Legend", above: 1000 },
  { id: "elite", name: "Elite Developer", above: 500 },
  { id: "rising", name: "Rising Star", above: 200 },
  { id: "active", name: "Active Contributor", above: 50 },
  { id: "enthusiast", name: "GitHub Enthusiast", above: -Infinity },
];

export function getTier(score: number): Tier {
  return TIERS.find((t) => score > t.above) ?? TIERS[TIERS.length - 1];
}

/** Progress (0–1) from the current tier towards the next one, and that next tier. */
export function tierProgress(score: number): { next: Tier | null; progress: number } {
  const index = TIERS.findIndex((t) => score > t.above);
  if (index <= 0) return { next: null, progress: 1 };
  const current = TIERS[index];
  const next = TIERS[index - 1];
  const floor = Number.isFinite(current.above) ? current.above : 0;
  const span = next.above - floor;
  return { next, progress: Math.min(1, Math.max(0, (score - floor) / span)) };
}

const PERSONA_GROUPS: { persona: string; languages: string[] }[] = [
  { persona: "Frontend Architect", languages: ["JavaScript", "TypeScript", "HTML", "CSS", "Vue", "Svelte", "SCSS"] },
  { persona: "Systems Architect", languages: ["Go", "Rust", "C++", "C", "Java", "Zig", "C#"] },
  { persona: "Data Scientist / AI Dev", languages: ["Python", "R", "Julia", "Jupyter Notebook"] },
  { persona: "Backend Specialist", languages: ["PHP", "Ruby", "Elixir", "Scala"] },
  { persona: "Mobile Developer", languages: ["Swift", "Kotlin", "Dart", "Objective-C"] },
  { persona: "DevOps Engineer", languages: ["Shell", "PowerShell", "Dockerfile", "HCL", "Nix"] },
];

export function getPersona(repos: readonly GitHubRepo[]): string {
  if (repos.length === 0) return "Explorer";
  const [top] = languageStats(repos);
  if (!top) return "Developer";
  const group = PERSONA_GROUPS.find((g) => g.languages.includes(top.name));
  return group ? group.persona : `${top.name} Developer`;
}

/* ----------------------------------------------------------------------------
 * Languages
 * ------------------------------------------------------------------------- */

export interface LanguageStat {
  name: string;
  /** Number of repositories whose primary language this is. */
  value: number;
  /** Share of repositories with a detected language, 0–100. */
  percentage: number;
}

export function languageStats(repos: readonly GitHubRepo[]): LanguageStat[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
    total++;
  }
  return [...counts.entries()]
    .map(([name, value]) => ({ name, value, percentage: total ? (value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

/* ----------------------------------------------------------------------------
 * Timeline & activity
 * ------------------------------------------------------------------------- */

export interface YearCount {
  year: number;
  count: number;
}

/** Repositories created per year, with empty years between first and last filled in with 0. */
export function creationTimeline(repos: readonly GitHubRepo[]): YearCount[] {
  const counts = new Map<number, number>();
  for (const repo of repos) {
    const year = new Date(repo.created_at).getFullYear();
    if (Number.isNaN(year)) continue;
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  if (counts.size === 0) return [];
  const years = [...counts.keys()];
  const min = Math.min(...years);
  const max = Math.max(...years);
  const out: YearCount[] = [];
  for (let y = min; y <= max; y++) out.push({ year: y, count: counts.get(y) ?? 0 });
  return out;
}

/** Number of repositories pushed to within the last `days` days. */
export function recentlyActiveRepos(
  repos: readonly GitHubRepo[],
  days = 90,
  now: number = Date.now(),
): number {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return repos.filter((r) => {
    const t = new Date(r.pushed_at ?? r.updated_at).getTime();
    return !Number.isNaN(t) && t >= cutoff;
  }).length;
}

/** Most recent push/update across all repositories, or null. */
export function lastActivity(repos: readonly GitHubRepo[]): Date | null {
  let latest = -Infinity;
  for (const r of repos) {
    const t = new Date(r.pushed_at ?? r.updated_at).getTime();
    if (!Number.isNaN(t) && t > latest) latest = t;
  }
  return Number.isFinite(latest) ? new Date(latest) : null;
}

/* ----------------------------------------------------------------------------
 * Repository quality audit
 * ------------------------------------------------------------------------- */

export interface RepoAudit {
  total: number;
  originalityRate: number;
  documentationRate: number;
  licenseRate: number;
  homepageRate: number;
  avgStars: number;
  avgForks: number;
  /** Overall 0–100 health grade: average of the four rates. */
  healthScore: number;
}

export function auditRepos(repos: readonly GitHubRepo[]): RepoAudit {
  const total = repos.length;
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const totals = computeTotals(repos);
  const originalityRate = pct(totals.originalRepos);
  const documentationRate = pct(repos.filter((r) => r.description?.trim()).length);
  const licenseRate = pct(repos.filter((r) => r.license).length);
  const homepageRate = pct(repos.filter((r) => r.homepage?.trim()).length);
  return {
    total,
    originalityRate,
    documentationRate,
    licenseRate,
    homepageRate,
    avgStars: total ? totals.stars / total : 0,
    avgForks: total ? totals.forks / total : 0,
    healthScore: (originalityRate + documentationRate + licenseRate + homepageRate) / 4,
  };
}

/* ----------------------------------------------------------------------------
 * Misc
 * ------------------------------------------------------------------------- */

export function topRepositories(repos: readonly GitHubRepo[], limit = 5): GitHubRepo[] {
  return [...repos]
    .sort(
      (a, b) =>
        b.stargazers_count + b.forks_count - (a.stargazers_count + a.forks_count) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, limit);
}

/** Whole years since `iso`, at least 1 for any valid date in the past. */
export function accountAgeYears(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(1, Math.floor((now - t) / (365.25 * 24 * 60 * 60 * 1000)));
}

/* ----------------------------------------------------------------------------
 * Contribution streaks
 * ------------------------------------------------------------------------- */

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  consistencyPercent: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtcDayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const utcDayNumber = (dateKey: string) => Math.round(Date.parse(`${dateKey}T00:00:00Z`) / DAY_MS);

/**
 * Computes current streak, longest streak, and consistency % from daily
 * contribution entries (UTC "YYYY-MM-DD"). A quiet today does not break the
 * current streak until the day ends (walks back from yesterday instead).
 */
export function computeStreaks(
  days: readonly { date: string; count: number }[],
  now: number = Date.now(),
): StreakStats {
  if (days.length === 0) {
    return { currentStreak: 0, longestStreak: 0, consistencyPercent: 0 };
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const countsByDate = new Map<string, number>();
  let activeDays = 0;

  for (const day of sorted) {
    if (day.count > 0) activeDays++;
    countsByDate.set(day.date, (countsByDate.get(day.date) ?? 0) + day.count);
  }

  let longestStreak = 0;
  let run = 0;
  let prevDay: number | null = null;
  const activeDates = [...countsByDate.entries()]
    .filter(([, count]) => count > 0)
    .map(([date]) => utcDayNumber(date))
    .sort((a, b) => a - b);

  for (const dayNum of activeDates) {
    run = prevDay !== null && dayNum - prevDay === 1 ? run + 1 : 1;
    if (run > longestStreak) longestStreak = run;
    prevDay = dayNum;
  }

  const todayKey = toUtcDayKey(now);
  const yesterdayKey = toUtcDayKey(now - DAY_MS);
  let cursorMs: number | null = null;
  if ((countsByDate.get(todayKey) ?? 0) > 0) {
    cursorMs = Date.parse(`${todayKey}T00:00:00Z`);
  } else if ((countsByDate.get(yesterdayKey) ?? 0) > 0) {
    cursorMs = Date.parse(`${yesterdayKey}T00:00:00Z`);
  }

  let currentStreak = 0;
  while (cursorMs !== null && (countsByDate.get(toUtcDayKey(cursorMs)) ?? 0) > 0) {
    currentStreak++;
    cursorMs -= DAY_MS;
  }

  return {
    currentStreak,
    longestStreak,
    consistencyPercent: Math.round((activeDays / days.length) * 100),
  };
}

/* ----------------------------------------------------------------------------
 * Weekly contribution goal progress
 * ------------------------------------------------------------------------- */

export interface WeeklyProgress {
  thisWeek: number;
  goal: number;
  percent: number;
  onTrack: boolean;
}

/**
 * Computes commit progress across the 7 UTC days ending today inclusive
 * ([today - 6, today]). Returns zeros and onTrack: false when goal <= 0.
 */
export function computeWeeklyProgress(
  days: readonly { date: string; count: number }[],
  goal: number,
  now: number = Date.now(),
): WeeklyProgress {
  if (!Number.isFinite(goal) || goal <= 0) {
    return { thisWeek: 0, goal: 0, percent: 0, onTrack: false };
  }

  const endKey = toUtcDayKey(now);
  const startKey = toUtcDayKey(now - 6 * DAY_MS);
  let thisWeek = 0;

  for (const day of days) {
    if (day.date >= startKey && day.date <= endKey && day.count > 0) {
      thisWeek += day.count;
    }
  }

  return {
    thisWeek,
    goal,
    percent: Math.min(100, Math.max(0, Math.round((thisWeek / goal) * 100))),
    onTrack: thisWeek >= goal,
  };
}

/* ----------------------------------------------------------------------------
 * Commit intensity (weekday & monthly breakdown from contribution calendar)
 * ------------------------------------------------------------------------- */

export interface CommitIntensity {
  byWeekday: { day: string; count: number }[];
  byMonth: { month: string; count: number }[];
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/**
 * Aggregates daily contribution entries into UTC weekday totals (Mon–Sun)
 * and chronological month buckets (YYYY-MM).
 */
export function computeCommitIntensity(days: readonly { date: string; count: number }[]): CommitIntensity {
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const monthTotals = new Map<string, number>();

  for (const day of days) {
    const count = day.count > 0 ? day.count : 0;
    const ms = Date.parse(`${day.date}T00:00:00Z`);
    if (Number.isNaN(ms)) continue;
    const d = new Date(ms);
    weekdayTotals[d.getUTCDay()] += count;
    const monthKey = day.date.slice(0, 7);
    monthTotals.set(monthKey, (monthTotals.get(monthKey) ?? 0) + count);
  }

  // Order weekdays Mon → Sun for developer reading convention.
  const order = [1, 2, 3, 4, 5, 6, 0];
  const byWeekday = order.map((idx) => ({ day: WEEKDAY_LABELS[idx], count: weekdayTotals[idx] }));
  const byMonth = [...monthTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => {
      const monthIdx = Number(key.slice(5, 7)) - 1;
      const year = key.slice(2, 4);
      return { month: `${MONTH_LABELS[monthIdx] ?? key} '${year}`, count };
    });

  return { byWeekday, byMonth };
}
