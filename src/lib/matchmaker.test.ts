import { describe, expect, it } from "vitest";
import {
  buildSearchQuery,
  extractSkillProfile,
  matchIssue,
  rankMatches,
  type MatchIssue,
  type SkillProfile,
} from "./matchmaker";
import { buildPath, parseRoute } from "./router";
import { repo, user } from "../test/fixtures";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-06-01T12:00:00Z");

function daysAgo(n: number): string {
  return new Date(NOW - n * DAY_MS).toISOString();
}

function makeIssue(overrides: Partial<MatchIssue> = {}): MatchIssue {
  return {
    id: 1,
    number: 101,
    title: "Fix typo in docs",
    html_url: "https://github.com/org/project/issues/101",
    repo: "org/project",
    labels: ["good first issue"],
    comments: 0,
    created_at: daysAgo(3),
    language: "Python",
    ...overrides,
  };
}

function makeSkill(overrides: Partial<SkillProfile> = {}): SkillProfile {
  return {
    topLanguages: [
      { name: "Python", value: 10, percentage: 42 },
      { name: "TypeScript", value: 7, percentage: 30 },
      { name: "JavaScript", value: 4, percentage: 15 },
    ],
    allLanguages: [
      { name: "Python", value: 10, percentage: 42 },
      { name: "TypeScript", value: 7, percentage: 30 },
      { name: "JavaScript", value: 4, percentage: 15 },
      { name: "Go", value: 2, percentage: 13 },
    ],
    experienceLevel: "beginner",
    accountAgeYears: 1,
    repoCount: 5,
    activeRepoCount: 3,
    ...overrides,
  };
}

describe("extractSkillProfile", () => {
  it("classifies beginner when account age < 2 years or repoCount < 10", () => {
    const young = extractSkillProfile(
      {
        user: user({ created_at: daysAgo(365) }),
        repos: Array.from({ length: 12 }, (_, i) => repo({ id: i + 1, language: "Python", pushed_at: daysAgo(10) })),
      },
      undefined,
      NOW,
    );
    expect(young.experienceLevel).toBe("beginner");

    const fewRepos = extractSkillProfile(
      {
        user: user({ created_at: daysAgo(365 * 4) }),
        repos: Array.from({ length: 5 }, (_, i) => repo({ id: i + 100, language: "TypeScript" })),
      },
      undefined,
      NOW,
    );
    expect(fewRepos.experienceLevel).toBe("beginner");
  });

  it("classifies intermediate when not beginner or advanced", () => {
    const profile = extractSkillProfile(
      {
        user: user({ created_at: daysAgo(365 * 3 + 30) }),
        repos: Array.from({ length: 15 }, (_, i) => repo({ id: i + 200, language: "JavaScript", pushed_at: daysAgo(200) })),
      },
      undefined,
      NOW,
    );
    expect(profile.experienceLevel).toBe("intermediate");
    expect(profile.repoCount).toBe(15);
  });

  it("classifies advanced when age >= 5, repoCount >= 30, and activeRepoCount >= 10", () => {
    const profile = extractSkillProfile(
      {
        user: user({ created_at: daysAgo(365 * 6 + 60) }),
        repos: Array.from({ length: 40 }, (_, i) =>
          repo({ id: i + 300, language: "Rust", pushed_at: i < 15 ? daysAgo(20) : daysAgo(250) }),
        ),
      },
      undefined,
      NOW,
    );
    expect(profile.experienceLevel).toBe("advanced");
    expect(profile.repoCount).toBe(40);
    expect(profile.activeRepoCount).toBe(15);
  });

  it("limits topLanguages to 3 while ignoring forks in repoCount", () => {
    const profile = extractSkillProfile(
      {
        user: user({ created_at: daysAgo(365 * 4) }),
        repos: [
          ...Array.from({ length: 4 }, (_, i) => repo({ id: i + 400, language: "Python" })),
          ...Array.from({ length: 3 }, (_, i) => repo({ id: i + 410, language: "TypeScript" })),
          ...Array.from({ length: 2 }, (_, i) => repo({ id: i + 420, language: "Go" })),
          repo({ id: 430, language: "Ruby" }),
          repo({ id: 431, language: "Rust", fork: true }),
        ],
      },
      undefined,
      NOW,
    );
    expect(profile.topLanguages.map((l) => l.name)).toEqual(["Python", "TypeScript", "Go"]);
    expect(profile.repoCount).toBe(10);
  });
});

describe("buildSearchQuery", () => {
  it("builds query with is:issue and unquoted single-word language", () => {
    expect(buildSearchQuery("Python")).toBe('is:issue language:Python label:"good first issue" state:open');
  });

  it("quotes multi-word languages", () => {
    expect(buildSearchQuery("Jupyter Notebook")).toBe(
      'is:issue language:"Jupyter Notebook" label:"good first issue" state:open',
    );
  });
});

describe("matchIssue", () => {
  it("matches the hand-computed example exactly (score === 77)", () => {
    const skill = makeSkill();
    const issue = makeIssue({
      language: "Python",
      labels: ["good first issue"],
      comments: 0,
      created_at: daysAgo(3),
    });
    const res = matchIssue(skill, issue, NOW);
    // 17 (round(42% * 40)) + 30 (good first issue + beginner) + 20 (3 days old) + 10 (0 comments) = 77
    expect(res.score).toBe(77);
    expect(res.reasons).toHaveLength(4);
    expect(res.reasons[0]).toContain("Python");
    expect(res.reasons[0]).toContain("42%");
    expect(res.reasons[1]).toContain("good first issue");
    expect(res.reasons[2]).toContain("3 days ago");
    expect(res.reasons[3]).toContain("No comments");
  });

  it("awards flat 10 pts for language in full list outside top 3, and 0 for unknown language", () => {
    const skill = makeSkill();
    const known = matchIssue(
      skill,
      makeIssue({ language: "Go", labels: [], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(known.score).toBe(10);
    expect(known.reasons).toHaveLength(1);
    expect(known.reasons[0]).toContain("Go");

    const unknown = matchIssue(
      skill,
      makeIssue({ language: "Haskell", labels: [], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(unknown.score).toBe(0);
    expect(unknown.reasons).toEqual([]);
  });

  it("scores difficulty fit case-insensitively", () => {
    const gfiBeginner = matchIssue(
      makeSkill({ experienceLevel: "beginner" }),
      makeIssue({ language: undefined, labels: ["Good First Issue"], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(gfiBeginner.score).toBe(30);

    const gfiAdvanced = matchIssue(
      makeSkill({ experienceLevel: "advanced" }),
      makeIssue({ language: undefined, labels: ["GOOD FIRST ISSUE"], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(gfiAdvanced.score).toBe(20);

    const helpWanted = matchIssue(
      makeSkill({ experienceLevel: "intermediate" }),
      makeIssue({ language: undefined, labels: ["Help Wanted"], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(helpWanted.score).toBe(15);
  });

  it("scores freshness brackets accurately", () => {
    const fresh = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 10, created_at: daysAgo(3) }),
      NOW,
    );
    const mid = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 10, created_at: daysAgo(20) }),
      NOW,
    );
    const quarterly = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 10, created_at: daysAgo(45) }),
      NOW,
    );
    const stale = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(fresh.score).toBe(20);
    expect(mid.score).toBe(14);
    expect(quarterly.score).toBe(7);
    expect(stale.score).toBe(0);
  });

  it("scores competition brackets accurately", () => {
    const zero = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 0, created_at: daysAgo(200) }),
      NOW,
    );
    const two = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 2, created_at: daysAgo(200) }),
      NOW,
    );
    const five = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 5, created_at: daysAgo(200) }),
      NOW,
    );
    const ten = matchIssue(
      makeSkill(),
      makeIssue({ language: undefined, labels: [], comments: 10, created_at: daysAgo(200) }),
      NOW,
    );
    expect(zero.score).toBe(10);
    expect(two.score).toBe(6);
    expect(five.score).toBe(3);
    expect(ten.score).toBe(0);
  });

  it("caps total score at 100", () => {
    const maxed = matchIssue(
      makeSkill({
        topLanguages: [{ name: "Python", value: 10, percentage: 100 }],
        experienceLevel: "beginner",
      }),
      makeIssue({ language: "Python", labels: ["good first issue"], comments: 0, created_at: daysAgo(1) }),
      NOW,
    );
    expect(maxed.score).toBe(100);
    expect(maxed.reasons.length).toBe(4);
  });
});

describe("rankMatches", () => {
  it("dedupes by issue.id keeping the first occurrence", () => {
    const skill = makeSkill();
    const ranked = rankMatches(
      skill,
      [
        makeIssue({ id: 99, language: "Python" }),
        makeIssue({ id: 99, language: "Haskell" }),
      ],
      NOW,
    );
    expect(ranked).toHaveLength(1);
    expect(ranked[0].issue.language).toBe("Python");
    expect(ranked[0].score).toBe(77);
  });

  it("sorts by score desc and tiebreaks by created_at desc", () => {
    const skill = makeSkill();
    const ranked = rankMatches(
      skill,
      [
        makeIssue({ id: 1, language: "TypeScript", created_at: daysAgo(3) }),
        makeIssue({ id: 2, language: "Python", created_at: daysAgo(5) }),
        makeIssue({ id: 3, language: "Python", created_at: daysAgo(2) }),
      ],
      NOW,
    );
    expect(ranked.map((r) => r.issue.id)).toEqual([3, 2, 1]);
  });

  it("returns top 20 when given 30 candidates", () => {
    const skill = makeSkill();
    const candidates = Array.from({ length: 30 }, (_, i) =>
      makeIssue({ id: i + 1, created_at: daysAgo(i % 6) }),
    );
    const ranked = rankMatches(skill, candidates, NOW);
    expect(ranked).toHaveLength(20);
  });
});

describe("matchmaker router", () => {
  it("round-trips /matchmaker/octocat and /matchmaker cleanly", () => {
    const r1 = parseRoute("/matchmaker/octocat");
    expect(r1).toEqual({ name: "matchmaker", username: "octocat" });
    expect(buildPath(r1)).toBe("/matchmaker/octocat");
    expect(parseRoute(buildPath(r1))).toEqual(r1);

    const r2 = parseRoute("/matchmaker");
    expect(r2).toEqual({ name: "matchmaker", username: null });
    expect(buildPath(r2)).toBe("/matchmaker");
    expect(parseRoute("/matchmaker/a/b")).toEqual({ name: "not_found" });
  });
});
