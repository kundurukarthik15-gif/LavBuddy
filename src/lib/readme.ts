import {
  accountAgeYears,
  computeTotals,
  getPersona,
  getTier,
  languageStats,
  normalizedScore,
  scoreBreakdown,
  type LanguageStat,
  type RepoTotals,
  type StreakStats,
  type Tier,
} from "./analytics";
import type { GitHubRepo, GitHubUser } from "./types";

export interface ReadmeSections {
  header: boolean;
  about: boolean;
  languages: boolean;
  stats: boolean;
  featured: boolean;
  streak: boolean;
  links: boolean;
}

export type ReadmePreset = "minimal" | "detailed" | "recruiter";

export const README_PRESETS: Record<ReadmePreset, { label: string; sections: ReadmeSections }> = {
  minimal: {
    label: "Minimal",
    sections: { header: true, about: false, languages: true, stats: true, featured: false, streak: false, links: false },
  },
  detailed: {
    label: "Detailed",
    sections: { header: true, about: true, languages: true, stats: true, featured: true, streak: true, links: true },
  },
  recruiter: {
    label: "Recruiter",
    sections: { header: true, about: true, languages: true, stats: true, featured: true, streak: false, links: true },
  },
};

export interface ReadmeOptions {
  sections: ReadmeSections;
  username: string;
}

export interface ReadmeAnalytics {
  totals: RepoTotals;
  score: number;
  tier: Tier;
  persona: string;
  languages: LanguageStat[];
  streaks: StreakStats | null;
}

export const DEFAULT_README_SECTIONS: ReadmeSections = {
  header: true,
  about: true,
  languages: true,
  stats: true,
  featured: false,
  streak: true,
  links: true,
};

/** Derives the analytics object expected by buildReadme from a loaded profile. */
export function deriveReadmeAnalytics(
  profile: { user: GitHubUser; repos: GitHubRepo[] },
  streaks: StreakStats | null = null,
): ReadmeAnalytics {
  const totals = computeTotals(profile.repos);
  const rawScore = scoreBreakdown(profile.user, profile.repos).total;
  return {
    totals,
    score: normalizedScore(rawScore),
    tier: getTier(rawScore),
    persona: getPersona(profile.repos),
    languages: languageStats(profile.repos),
    streaks,
  };
}

/**
 * Generates deterministic profile README Markdown from GitHub profile data.
 * Returns "" when all sections are disabled or produce no content.
 */
export function buildReadme(
  profile: { user: GitHubUser; repos: GitHubRepo[] },
  analytics: ReadmeAnalytics,
  options: ReadmeOptions,
): string {
  const { sections } = options;
  const { user, repos } = profile;
  const blocks: string[] = [];

  if (sections.header) {
    const displayName = user.name?.trim() || user.login;
    const bio = user.bio?.trim();
    blocks.push(bio ? `# Hi, I'm ${displayName}\n\n${bio}` : `# Hi, I'm ${displayName}`);
  }

  if (sections.about) {
    const topLang = analytics.languages[0];
    const years = accountAgeYears(user.created_at);
    const yrLabel = years === 1 ? "year" : "years";
    const lines: string[] = [
      `- **${analytics.persona}** · **${analytics.tier.name}** tier (score ${analytics.score}/100).`,
    ];
    if (topLang) {
      lines.push(`- Primary language: **${topLang.name}** (${Math.round(topLang.percentage)}% of repos).`);
    }
    if (years > 0) {
      lines.push(`- Building on GitHub for **${years} ${yrLabel}** (${analytics.totals.originalRepos} original repos).`);
    }
    blocks.push(`## About\n\n${lines.join("\n")}`);
  }

  if (sections.languages && analytics.languages.length > 0) {
    const top5 = analytics.languages.slice(0, 5);
    const list = top5.map((l) => `- ${l.name} — ${Math.round(l.percentage)}%`).join("\n");
    blocks.push(`## Languages\n\n${list}`);
  }

  if (sections.stats) {
    const repoCount = analytics.totals.originalRepos;
    const followers = user.followers || 0;
    const langCount = analytics.languages.length;
    blocks.push(`## Stats\n\nRepos: ${repoCount} · Followers: ${followers} · Languages: ${langCount}`);
  }

  if (sections.featured) {
    const top3 = [...repos]
      .filter((r) => !r.fork)
      .sort((a, b) => b.stargazers_count - a.stargazers_count || a.name.localeCompare(b.name))
      .slice(0, 3);
    if (top3.length > 0) {
      const items = top3
        .map((r) => `- **[${r.name}](${r.html_url})** — ${r.description?.trim() || "No description"}`)
        .join("\n");
      blocks.push(`## Featured Repositories\n\n${items}`);
    }
  }

  if (sections.streak && analytics.streaks) {
    const { currentStreak, longestStreak, consistencyPercent } = analytics.streaks;
    blocks.push(
      `## Contribution Streak\n\nCurrent streak: ${currentStreak} days · Longest: ${longestStreak} days · Consistency: ${consistencyPercent}%`,
    );
  }

  if (sections.links) {
    const items: string[] = [`- GitHub: [${user.html_url.replace(/^https?:\/\//, "")}](${user.html_url})`];
    const blog = user.blog?.trim();
    if (blog) {
      const href = /^https?:\/\//i.test(blog) ? blog : `https://${blog}`;
      items.push(`- Website: [${blog.replace(/^https?:\/\//i, "")}](${href})`);
    }
    const twitter = user.twitter_username?.trim();
    if (twitter) {
      items.push(`- X / Twitter: [@${twitter}](https://x.com/${encodeURIComponent(twitter)})`);
    }
    const company = user.company?.trim();
    if (company) {
      items.push(`- Organization: ${company}`);
    }
    const location = user.location?.trim();
    if (location) {
      items.push(`- Location: ${location}`);
    }
    blocks.push(`## Connect\n\n${items.join("\n")}`);
  }

  return blocks.join("\n\n");
}
