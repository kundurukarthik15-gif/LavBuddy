import { describe, expect, it } from "vitest";
import { buildDevCardContent, DEVCARD_THEMES, type DevCardAnalyticsInput } from "./devcard";
import type { GitHubRepo, GitHubUser } from "./types";

const NOW = Date.parse("2026-12-30T12:00:00Z");

const baseUser: GitHubUser = {
  login: "octocat",
  id: 1,
  name: "The Octocat",
  avatar_url: "https://avatars.githubusercontent.com/u/1",
  html_url: "https://github.com/octocat",
  bio: "GitHub mascot.",
  company: null,
  blog: null,
  location: "San Francisco",
  email: null,
  public_repos: 4,
  public_gists: 0,
  followers: 1200,
  following: 10,
  created_at: "2020-01-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

function makeRepo(overrides: Partial<GitHubRepo> & { id: number; name: string }): GitHubRepo {
  return {
    full_name: `octocat/${overrides.name}`,
    html_url: `https://github.com/octocat/${overrides.name}`,
    description: "Sample repo",
    fork: false,
    language: "TypeScript",
    homepage: null,
    license: null,
    stargazers_count: 10,
    forks_count: 2,
    watchers_count: 5,
    open_issues_count: 0,
    size: 100,
    created_at: "2023-01-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    pushed_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

const fullAnalytics: DevCardAnalyticsInput = {
  tier: { id: "legend", name: "OSS Legend", above: 1000 },
  persona: "Frontend Architect",
  languages: [
    { name: "TypeScript", value: 4, percentage: 50 },
    { name: "Python", value: 2, percentage: 25 },
    { name: "Go", value: 1, percentage: 12.5 },
    { name: "CSS", value: 1, percentage: 12.5 },
  ],
};

describe("buildDevCardContent", () => {
  it("populates all fields cleanly for a full profile, excluding forks and sorting by stars desc", () => {
    const repos = [
      makeRepo({ id: 1, name: "small", stargazers_count: 15 }),
      makeRepo({ id: 2, name: "huge-fork", stargazers_count: 9999, fork: true }),
      makeRepo({ id: 3, name: "top", stargazers_count: 500, description: null }),
      makeRepo({ id: 4, name: "mid", stargazers_count: 120 }),
      makeRepo({ id: 5, name: "third", stargazers_count: 80 }),
    ];

    const card = buildDevCardContent(baseUser, repos, fullAnalytics, { now: NOW });

    expect(card.name).toBe("The Octocat");
    expect(card.handle).toBe("@octocat");
    expect(card.location).toBe("San Francisco");
    expect(card.topSkills).toEqual(["TypeScript", "Python", "Go"]);
    expect(card.stats).toEqual({ repos: 4, followers: 1200, languages: 4 });
    expect(card.topRepos.map((r) => r.name)).toEqual(["top", "mid", "third"]);
    expect(card.topRepos[0].description).toBe("No description");
    expect(card.vibe).toContain("Frontend Architect");
    expect(card.vibe).toContain("TypeScript");
    expect(card.funFact).toContain('Top repo "top"');
    expect(JSON.stringify(card)).not.toContain("undefined");
    expect(JSON.stringify(card)).not.toContain("null");
  });

  it("keeps bio as null when user.bio is null", () => {
    const card = buildDevCardContent({ ...baseUser, bio: null }, [], fullAnalytics, { now: NOW });
    expect(card.bio).toBeNull();
  });

  it("applies fallback skills when fewer than 3 languages exist", () => {
    const oneLang: DevCardAnalyticsInput = {
      tier: { id: "active", name: "Active Contributor", above: 50 },
      persona: "Systems Architect",
      languages: [{ name: "Rust", value: 2, percentage: 100 }],
    };
    expect(buildDevCardContent(baseUser, [], oneLang, { now: NOW }).topSkills).toEqual([
      "Rust",
      "GitHub",
      "Open Source",
    ]);

    const zeroLangs: DevCardAnalyticsInput = { ...oneLang, languages: [] };
    expect(buildDevCardContent(baseUser, [], zeroLangs, { now: NOW }).topSkills).toEqual([
      "GitHub",
      "Open Source",
    ]);
  });

  it("returns empty topRepos when all repos are forks", () => {
    const forkOnly = [makeRepo({ id: 1, name: "forked", fork: true, stargazers_count: 200 })];
    const card = buildDevCardContent(baseUser, forkOnly, fullAnalytics, { now: NOW });
    expect(card.topRepos).toEqual([]);
    expect(card.stats.repos).toBe(0);
  });

  it("is deterministic for the same inputs and now timestamp", () => {
    const repos = [makeRepo({ id: 1, name: "alpha", stargazers_count: 42 })];
    const a = buildDevCardContent(baseUser, repos, fullAnalytics, { now: NOW });
    const b = buildDevCardContent(baseUser, repos, fullAnalytics, { now: NOW });
    expect(a).toEqual(b);
  });

  it("follows the funFact fallback chain: streak -> top repo -> account age", () => {
    const repos = [makeRepo({ id: 1, name: "stellar", stargazers_count: 250 })];

    const withStreak = buildDevCardContent(baseUser, repos, fullAnalytics, {
      streaks: { currentStreak: 12, longestStreak: 30, consistencyPercent: 75 },
      now: NOW,
    });
    expect(withStreak.funFact).toBe("Currently on a 12-day contribution streak.");

    const noStreakWithRepo = buildDevCardContent(baseUser, repos, fullAnalytics, {
      streaks: null,
      now: NOW,
    });
    expect(noStreakWithRepo.funFact).toBe('Top repo "stellar" has 250 stars.');

    const minimal = buildDevCardContent(
      { ...baseUser, name: null, bio: null, location: null, created_at: "2022-01-01T00:00:00Z" },
      [],
      { ...fullAnalytics, languages: [] },
      { streaks: null, now: NOW },
    );
    expect(minimal.name).toBe("octocat");
    expect(minimal.funFact).toBe("Building on GitHub for 4 years.");
    expect(minimal.funFact.length).toBeGreaterThan(0);
  });

  it("defines dark, light, and neon palettes with distinct backgrounds", () => {
    expect(DEVCARD_THEMES.dark.bg).toBe("#0d1117");
    expect(DEVCARD_THEMES.light.bg).toBe("#ffffff");
    expect(DEVCARD_THEMES.neon.bg).toBe("#020617");
  });
});
