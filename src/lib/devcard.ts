import { accountAgeYears, type LanguageStat, type StreakStats, type Tier } from "./analytics";
import type { GitHubRepo, GitHubUser } from "./types";

export type DevCardTheme = "dark" | "light" | "neon";

export interface DevCardPalette {
  bg: string;
  panel: string;
  border: string;
  text: string;
  muted: string;
  brand: string;
  accent: string;
  glow: string;
}

export const DEVCARD_THEMES: Record<DevCardTheme, DevCardPalette> = {
  dark: {
    bg: "#0d1117",
    panel: "#111017",
    border: "#262238",
    text: "#f5f3ff",
    muted: "#9a94b0",
    brand: "#8b5cf6",
    accent: "#a78bfa",
    glow: "rgba(139, 92, 246, 0.28)",
  },
  light: {
    bg: "#ffffff",
    panel: "#faf8ff",
    border: "#e6ddf7",
    text: "#1f1a2e",
    muted: "#6b647f",
    brand: "#8b5cf6",
    accent: "#7c3aed",
    glow: "rgba(139, 92, 246, 0.16)",
  },
  neon: {
    bg: "#020617",
    panel: "#081226",
    border: "rgba(34, 211, 238, 0.35)",
    text: "#e2f8ff",
    muted: "#7dd3fc",
    brand: "#22d3ee",
    accent: "#34d399",
    glow: "rgba(34, 211, 238, 0.28)",
  },
};

export interface DevCardAnalyticsInput {
  tier: Tier;
  persona: string;
  languages: LanguageStat[];
}

export interface DevCardContent {
  name: string;
  handle: string;
  avatarUrl: string;
  bio: string | null;
  location: string | null;
  vibe: string;
  topSkills: string[];
  funFact: string;
  stats: {
    repos: number;
    followers: number;
    languages: number;
  };
  topRepos: {
    name: string;
    stars: number;
    description: string | null;
    url: string;
  }[];
}

export interface BuildDevCardOptions {
  streaks?: StreakStats | null;
  now?: number;
}

const FALLBACK_SKILLS = ["GitHub", "Open Source"] as const;

function buildTopSkills(languages: readonly LanguageStat[]): string[] {
  const top = languages
    .slice(0, 3)
    .map((l) => l.name)
    .filter(Boolean);
  if (top.length >= 3) return top;
  const out = [...top];
  for (const fallback of FALLBACK_SKILLS) {
    if (out.length >= 3) break;
    if (!out.includes(fallback)) out.push(fallback);
  }
  return out;
}

function buildVibe(analytics: DevCardAnalyticsInput): string {
  const topLang = analytics.languages[0]?.name;
  const persona = analytics.persona || "Developer";
  const tierName = analytics.tier?.name || "GitHub Enthusiast";
  if (topLang) {
    return `${persona} shipping mostly ${topLang} — ${tierName}.`;
  }
  return `${persona} exploring open source — ${tierName}.`;
}

function buildFunFact(
  user: GitHubUser,
  topRepos: DevCardContent["topRepos"],
  streaks: StreakStats | null | undefined,
  now: number,
): string {
  if (streaks && streaks.currentStreak > 0) {
    const days = streaks.currentStreak;
    return `Currently on a ${days}-day contribution streak.`;
  }
  if (topRepos.length > 0) {
    const best = topRepos[0];
    return `Top repo "${best.name}" has ${best.stars.toLocaleString("en-US")} star${best.stars === 1 ? "" : "s"}.`;
  }
  const years = accountAgeYears(user.created_at, now);
  return `Building on GitHub for ${years} year${years === 1 ? "" : "s"}.`;
}

/**
 * Pure, deterministic builder for the shareable Dev Card.
 * Filters out forks and sorts top repos by stars descending.
 */
export function buildDevCardContent(
  user: GitHubUser,
  repos: readonly GitHubRepo[],
  analytics: DevCardAnalyticsInput,
  options: BuildDevCardOptions = {},
): DevCardContent {
  const now = options.now ?? Date.now();
  const nonForks = repos.filter((r) => !r.fork);
  const topRepos = [...nonForks]
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0) || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((r) => ({
      name: r.name,
      stars: r.stargazers_count || 0,
      description: r.description?.trim() ? r.description.trim() : "No description",
      url: r.html_url,
    }));

  return {
    name: user.name?.trim() || user.login,
    handle: `@${user.login}`,
    avatarUrl: user.avatar_url || "",
    bio: user.bio ?? null,
    location: user.location ?? null,
    vibe: buildVibe(analytics),
    topSkills: buildTopSkills(analytics.languages),
    funFact: buildFunFact(user, topRepos, options.streaks, now),
    stats: {
      repos: nonForks.length,
      followers: user.followers || 0,
      languages: analytics.languages.length,
    },
    topRepos,
  };
}
