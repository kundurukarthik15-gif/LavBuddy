import { buildCvData } from "./cv";
import type { GitHubProfile, GitHubRepo } from "./types";

const NOW = Date.parse("2026-06-01T00:00:00Z");

function makeRepo(overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id: 1,
    name: "repo",
    full_name: "dev/repo",
    html_url: "https://github.com/dev/repo",
    description: "Useful project",
    language: "TypeScript",
    stargazers_count: 10,
    forks_count: 2,
    watchers_count: 10,
    open_issues_count: 1,
    size: 500,
    fork: false,
    archived: false,
    topics: [],
    license: { key: "mit", name: "MIT License", spdx_id: "MIT" },
    homepage: null,
    created_at: "2023-01-01T00:00:00Z",
    updated_at: "2026-05-20T00:00:00Z",
    pushed_at: "2026-05-20T00:00:00Z",
    ...overrides,
  };
}

function makeProfile(repos: GitHubRepo[]): GitHubProfile {
  return {
    user: {
      id: 1,
      login: "karthik",
      name: "Karthik",
      avatar_url: "https://example.com/a.png",
      html_url: "https://github.com/karthik",
      bio: "Full-stack builder",
      company: "LavBuddy",
      blog: "https://lavbuddy.vercel.app",
      location: "India",
      email: null,
      twitter_username: null,
      hireable: true,
      followers: 42,
      following: 10,
      public_repos: repos.length,
      public_gists: 0,
      created_at: "2022-01-01T00:00:00Z",
      updated_at: "2026-05-20T00:00:00Z",
    },
    repos,
    reposTruncated: false,
  };
}

describe("buildCvData", () => {
  it("excludes forks from featured projects, sorts by stars, and caps at 5", () => {
    const repos = [
      makeRepo({ id: 1, name: "forked-huge", fork: true, stargazers_count: 9999 }),
      makeRepo({ id: 2, name: "p1", stargazers_count: 5 }),
      makeRepo({ id: 3, name: "p2", stargazers_count: 100 }),
      makeRepo({ id: 4, name: "p3", stargazers_count: 50 }),
      makeRepo({ id: 5, name: "p4", stargazers_count: 25 }),
      makeRepo({ id: 6, name: "p5", stargazers_count: 200 }),
      makeRepo({ id: 7, name: "p6", stargazers_count: 1 }),
    ];

    const cv = buildCvData(makeProfile(repos), { now: NOW });
    expect(cv.projects.map((p) => p.name)).toEqual(["p5", "p2", "p3", "p4", "p1"]);
    expect(cv.name).toBe("Karthik");
    expect(cv.handle).toBe("@karthik");
    expect(cv.hireable).toBe(true);
    expect(cv.metrics).toHaveLength(6);
    expect(cv.highlights.some((h) => h.includes("Flagship project p5"))).toBe(true);
  });

  it("includes streak metric and highlight when streaks are supplied", () => {
    const cv = buildCvData(makeProfile([makeRepo({ stargazers_count: 15 })]), {
      now: NOW,
      streaks: { currentStreak: 7, longestStreak: 21, consistencyPercent: 64 },
    });
    expect(cv.metrics.some((m) => m.label === "Longest Streak" && m.value === "21 days")).toBe(true);
    expect(cv.highlights.some((h) => h.includes("Active contribution streak of 7 days"))).toBe(true);
  });
});
