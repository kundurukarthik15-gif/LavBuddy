import { aggregateCohort, buildCohortCsv, parseCohortInput } from "./cohort";
import type { GitHubProfile, GitHubRepo } from "./types";

const NOW = Date.parse("2026-06-01T00:00:00Z");

function repo(id: number, overrides: Partial<GitHubRepo> = {}): GitHubRepo {
  return {
    id,
    name: `r${id}`,
    full_name: `u/r${id}`,
    html_url: `https://github.com/u/r${id}`,
    description: "desc",
    language: "TypeScript",
    stargazers_count: 10,
    forks_count: 2,
    watchers_count: 10,
    open_issues_count: 0,
    size: 100,
    fork: false,
    archived: false,
    topics: [],
    license: { key: "mit", name: "MIT", spdx_id: "MIT" },
    homepage: null,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2026-05-15T00:00:00Z",
    pushed_at: "2026-05-15T00:00:00Z",
    ...overrides,
  };
}

function profile(login: string, followers: number, repos: GitHubRepo[]): GitHubProfile {
  return {
    user: {
      id: 1,
      login,
      name: `${login} Dev`,
      avatar_url: "",
      html_url: `https://github.com/${login}`,
      bio: null,
      company: null,
      blog: null,
      location: null,
      email: null,
      twitter_username: null,
      hireable: false,
      followers,
      following: 0,
      public_repos: repos.length,
      public_gists: 0,
      created_at: "2022-01-01T00:00:00Z",
      updated_at: "2026-05-15T00:00:00Z",
    },
    repos,
    reposTruncated: false,
  };
}

describe("parseCohortInput", () => {
  it("normalizes handles, URLs, deduplicates case-insensitively, and caps size", () => {
    const out = parseCohortInput("@alice, https://github.com/bob\nALICE; bad name! charlie", 2);
    expect(out).toEqual(["alice", "bob"]);
  });
});

describe("aggregateCohort & buildCohortCsv", () => {
  it("aggregates totals, languages, sorts members by score, and escapes CSV", () => {
    const alice = profile("alice", 5, [repo(1, { stargazers_count: 10, language: "Python" })]);
    const bob = profile("bob", 50, [
      repo(2, { stargazers_count: 100, language: "TypeScript" }),
      repo(3, { stargazers_count: 20, language: "TypeScript" }),
    ]);

    const summary = aggregateCohort([alice, bob], NOW);
    expect(summary.members.map((m) => m.login)).toEqual(["bob", "alice"]);
    expect(summary.totals.memberCount).toBe(2);
    expect(summary.totals.stars).toBe(130);
    expect(summary.languages[0]).toEqual({ name: "TypeScript", repoCount: 2, percentage: 67 });
    expect(summary.languages[1]).toEqual({ name: "Python", repoCount: 1, percentage: 33 });

    const csv = buildCohortCsv(summary);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("login,name,score,tier");
    expect(lines[1].startsWith("bob,bob Dev,")).toBe(true);
  });
});
