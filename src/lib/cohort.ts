import {
  auditRepos,
  computeTotals,
  getPersona,
  getTier,
  languageStats,
  recentlyActiveRepos,
  scoreBreakdown,
} from "./analytics";
import { normalizeUsername } from "./github";
import type { GitHubProfile } from "./types";

export const MAX_COHORT_SIZE = 12;

export interface CohortMemberRow {
  login: string;
  name: string;
  avatarUrl: string;
  score: number;
  tierName: string;
  tierId: string;
  persona: string;
  stars: number;
  forks: number;
  followers: number;
  originalRepos: number;
  active90d: number;
  topLanguage: string;
  healthScore: number;
}

export interface CohortLanguageStat {
  name: string;
  repoCount: number;
  percentage: number;
}

export interface CohortSummary {
  members: CohortMemberRow[];
  totals: {
    memberCount: number;
    stars: number;
    forks: number;
    followers: number;
    originalRepos: number;
    activeRepos90d: number;
    totalScore: number;
    avgScore: number;
  };
  languages: CohortLanguageStat[];
}

/**
 * Parses comma, newline, or whitespace-separated usernames / @handles / profile URLs,
 * deduplicates case-insensitively, and caps at MAX_COHORT_SIZE.
 */
export function parseCohortInput(input: string, max = MAX_COHORT_SIZE): string[] {
  const tokens = input
    .split(/[\s,;]+/)
    .map((t) => normalizeUsername(t))
    .filter((u): u is string => Boolean(u));

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const login of tokens) {
    const key = login.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(login);
    if (unique.length >= max) break;
  }
  return unique;
}

export function aggregateCohort(
  profiles: readonly GitHubProfile[],
  now = Date.now(),
): CohortSummary {
  const langCounts = new Map<string, number>();
  let totalLangRepos = 0;

  let stars = 0;
  let forks = 0;
  let followers = 0;
  let originalRepos = 0;
  let activeRepos90d = 0;
  let totalScore = 0;

  const members: CohortMemberRow[] = profiles.map(({ user, repos }) => {
    const t = computeTotals(repos);
    const s = scoreBreakdown(user, repos).total;
    const tier = getTier(s);
    const langs = languageStats(repos);
    const active = recentlyActiveRepos(repos, 90, now);
    const audit = auditRepos(repos);

    stars += t.stars;
    forks += t.forks;
    followers += user.followers || 0;
    originalRepos += t.originalRepos;
    activeRepos90d += active;
    totalScore += s;

    for (const r of repos) {
      if (!r.language) continue;
      langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
      totalLangRepos++;
    }

    return {
      login: user.login,
      name: user.name?.trim() || user.login,
      avatarUrl: user.avatar_url,
      score: s,
      tierName: tier.name,
      tierId: tier.id,
      persona: getPersona(repos),
      stars: t.stars,
      forks: t.forks,
      followers: user.followers || 0,
      originalRepos: t.originalRepos,
      active90d: active,
      topLanguage: langs[0]?.name ?? "—",
      healthScore: Math.round(audit.healthScore),
    };
  });

  members.sort((a, b) => b.score - a.score || b.stars - a.stars);

  const languages: CohortLanguageStat[] = [...langCounts.entries()]
    .map(([name, repoCount]) => ({
      name,
      repoCount,
      percentage: totalLangRepos ? Math.round((repoCount / totalLangRepos) * 100) : 0,
    }))
    .sort((a, b) => b.repoCount - a.repoCount || a.name.localeCompare(b.name))
    .slice(0, 8);

  const memberCount = members.length;

  return {
    members,
    totals: {
      memberCount,
      stars,
      forks,
      followers,
      originalRepos,
      activeRepos90d,
      totalScore,
      avgScore: memberCount ? Math.round(totalScore / memberCount) : 0,
    },
    languages,
  };
}

function csvCell(value: string | number): string {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCohortCsv(summary: CohortSummary): string {
  const header = [
    "login",
    "name",
    "score",
    "tier",
    "persona",
    "stars",
    "forks",
    "followers",
    "original_repos",
    "active_90d",
    "top_language",
    "health_score",
  ].join(",");

  const rows = summary.members.map((m) =>
    [
      csvCell(m.login),
      csvCell(m.name),
      m.score,
      csvCell(m.tierName),
      csvCell(m.persona),
      m.stars,
      m.forks,
      m.followers,
      m.originalRepos,
      m.active90d,
      csvCell(m.topLanguage),
      m.healthScore,
    ].join(","),
  );

  return [header, ...rows].join("\n");
}
