import { accountAgeYears, languageStats, recentlyActiveRepos, type LanguageStat } from "./analytics";
import type { DiscoverIssue, GitHubProfile } from "./types";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export interface SkillProfile {
  /** Top 3 primary languages, sorted descending by share. */
  topLanguages: LanguageStat[];
  /** Optional full language breakdown used to award flat credit for non-top-3 languages. */
  allLanguages?: LanguageStat[];
  experienceLevel: ExperienceLevel;
  accountAgeYears: number;
  /** Number of non-fork public repositories. */
  repoCount: number;
  /** Number of repositories pushed to within the last 90 days. */
  activeRepoCount: number;
}

/** Slim issue shape returned by searchIssues() with the queried language attached. */
export type MatchIssue = DiscoverIssue & { language?: string };

export interface MatchResult {
  score: number;
  reasons: string[];
}

export interface RankedMatch {
  issue: MatchIssue;
  score: number;
  reasons: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANKED_MATCHES = 20;

/**
 * Extracts a deterministic contribution skill profile from a GitHub profile.
 *
 * Experience level thresholds:
 * - beginner:     accountAgeYears < 2  OR  repoCount < 10
 * - advanced:     accountAgeYears >= 5 AND repoCount >= 30 AND activeRepoCount >= 10
 * - intermediate: everyone else
 */
export function extractSkillProfile(
  profile: Pick<GitHubProfile, "user" | "repos">,
  languages: readonly LanguageStat[] = languageStats(profile.repos),
  now: number = Date.now(),
): SkillProfile {
  const age = accountAgeYears(profile.user.created_at, now);
  const nonForks = profile.repos.filter((r) => !r.fork);
  const repoCount = nonForks.length;
  const activeRepoCount = recentlyActiveRepos(profile.repos, 90, now);

  let experienceLevel: ExperienceLevel = "intermediate";
  if (age < 2 || repoCount < 10) {
    experienceLevel = "beginner";
  } else if (age >= 5 && repoCount >= 30 && activeRepoCount >= 10) {
    experienceLevel = "advanced";
  }

  const allLanguages = [...languages];
  const topLanguages = allLanguages.slice(0, 3);

  return {
    topLanguages,
    allLanguages,
    experienceLevel,
    accountAgeYears: age,
    repoCount,
    activeRepoCount,
  };
}

/** Quotes a language qualifier only when it contains whitespace (e.g. `language:"Jupyter Notebook"`). */
function formatLanguageQualifier(language: string): string {
  const trimmed = language.trim();
  return /\s/.test(trimmed) ? `"${trimmed}"` : trimmed;
}

/**
 * Builds the GitHub `/search/issues` query for one language.
 * - Includes `is:issue` because `searchIssues()` in `src/lib/github.ts` does NOT filter out PRs.
 * - Skips `OR label:"help wanted"` for MVP because mixing `OR` with multiple qualifiers in GitHub's
 *   issue search syntax can produce inconsistent results.
 */
export function buildSearchQuery(language: string): string {
  const quoted = formatLanguageQualifier(language);
  return `is:issue language:${quoted} label:"good first issue" state:open`;
}

/**
 * Scores one candidate issue against a developer's skill profile (0–100, capped at 100).
 * Every positive scoring dimension emits a human-readable reason string.
 */
export function matchIssue(
  skill: SkillProfile,
  issue: MatchIssue,
  now: number = Date.now(),
): MatchResult {
  let score = 0;
  const reasons: string[] = [];

  // 1. Language match (up to 40 pts)
  const issueLang = issue.language?.trim();
  if (issueLang) {
    const lowerLang = issueLang.toLowerCase();
    const topMatch = skill.topLanguages.find((l) => l.name.toLowerCase() === lowerLang);
    if (topMatch) {
      const pts = Math.round((topMatch.percentage / 100) * 40);
      if (pts > 0) {
        score += pts;
        reasons.push(
          `Matches your top language: ${topMatch.name} (${Math.round(topMatch.percentage)}% of your code)`,
        );
      }
    } else if (skill.allLanguages?.some((l) => l.name.toLowerCase() === lowerLang)) {
      const fullMatch = skill.allLanguages.find((l) => l.name.toLowerCase() === lowerLang)!;
      score += 10;
      reasons.push(`Uses ${fullMatch.name} — a language you've worked in`);
    }
  }

  // 2. Difficulty fit (up to 30 pts) — case-insensitive label matching
  const lowerLabels = issue.labels.map((l) => l.toLowerCase());
  const hasGoodFirst = lowerLabels.some((l) => l === "good first issue");
  const hasHelpWanted = lowerLabels.some((l) => l === "help wanted");
  if (hasGoodFirst && skill.experienceLevel === "beginner") {
    score += 30;
    reasons.push("Labeled 'good first issue' — ideal for your experience level");
  } else if (hasGoodFirst) {
    score += 20;
    reasons.push("Labeled 'good first issue' — approachable even for experienced devs");
  } else if (hasHelpWanted) {
    score += 15;
    reasons.push("Labeled 'help wanted' — maintainers are asking for help");
  }

  // 3. Issue freshness (up to 20 pts)
  const createdMs = Date.parse(issue.created_at);
  if (!Number.isNaN(createdMs)) {
    const ageDays = Math.max(0, Math.floor((now - createdMs) / DAY_MS));
    if (ageDays <= 7) {
      score += 20;
      const ageLabel =
        ageDays === 0 ? "Opened today" : ageDays === 1 ? "Opened 1 day ago" : `Opened ${ageDays} days ago`;
      reasons.push(`${ageLabel} — fresh issue`);
    } else if (ageDays <= 30) {
      score += 14;
      reasons.push(`Opened ${ageDays} days ago — recent issue`);
    } else if (ageDays <= 90) {
      score += 7;
      reasons.push(`Opened ${ageDays} days ago`);
    }
  }

  // 4. Low competition (up to 10 pts)
  const comments = Number.isFinite(issue.comments) ? Math.max(0, issue.comments) : 0;
  if (comments === 0) {
    score += 10;
    reasons.push("No comments yet — high chance of being first");
  } else if (comments <= 2) {
    score += 6;
    const replyWord = comments === 1 ? "comment" : "comments";
    reasons.push(`Only ${comments} ${replyWord} — still open to new contributors`);
  } else if (comments <= 5) {
    score += 3;
    reasons.push(`${comments} comments — moderate activity`);
  }

  return {
    score: Math.min(100, Math.round(score)),
    reasons,
  };
}

/**
 * Deduplicates by `issue.id` (keeping the first occurrence so higher-priority language queries win),
 * scores each issue, sorts by score desc then created_at desc, and returns the top 20 matches.
 */
export function rankMatches(
  skill: SkillProfile,
  issues: readonly MatchIssue[],
  now: number = Date.now(),
): RankedMatch[] {
  const seen = new Set<number>();
  const unique: MatchIssue[] = [];
  for (const issue of issues) {
    if (seen.has(issue.id)) continue;
    seen.add(issue.id);
    unique.push(issue);
  }

  return unique
    .map((issue) => {
      const { score, reasons } = matchIssue(skill, issue, now);
      return { issue, score, reasons };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aMs = Date.parse(a.issue.created_at);
      const bMs = Date.parse(b.issue.created_at);
      const safeA = Number.isNaN(aMs) ? 0 : aMs;
      const safeB = Number.isNaN(bMs) ? 0 : bMs;
      return safeB - safeA;
    })
    .slice(0, MAX_RANKED_MATCHES);
}
