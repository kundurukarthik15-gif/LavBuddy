import { buildReadme, README_PRESETS, type ReadmeAnalytics, type ReadmeSections } from "./readme";
import { buildPath, parseRoute } from "./router";
import { repo, user } from "../test/fixtures";

const ALL_ON: ReadmeSections = {
  header: true,
  about: true,
  languages: true,
  stats: true,
  featured: true,
  streak: true,
  links: true,
};

const ALL_OFF: ReadmeSections = {
  header: false,
  about: false,
  languages: false,
  stats: false,
  featured: false,
  streak: false,
  links: false,
};

const BASE_ANALYTICS: ReadmeAnalytics = {
  totals: {
    stars: 400,
    forks: 55,
    watchers: 400,
    openIssuesAndPulls: 12,
    sizeKb: 2048,
    originalRepos: 4,
    forkedRepos: 1,
  },
  score: 68,
  tier: { id: "rising", name: "Rising Star", above: 200 },
  persona: "Frontend Architect",
  languages: [
    { name: "TypeScript", value: 4, percentage: 40 },
    { name: "Python", value: 3, percentage: 25 },
    { name: "Go", value: 2, percentage: 15 },
    { name: "Rust", value: 1, percentage: 10 },
    { name: "HTML", value: 1, percentage: 6 },
    { name: "CSS", value: 1, percentage: 4 },
  ],
  streaks: { currentStreak: 7, longestStreak: 21, consistencyPercent: 64 },
};

describe("buildReadme", () => {
  const sampleProfile = {
    user: user({ name: "The Octocat", login: "octocat", bio: "GitHub mascot.", followers: 120 }),
    repos: [
      repo({ name: "forked-giant", fork: true, stargazers_count: 9999, description: "Should be ignored." }),
      repo({ name: "second", stargazers_count: 80, description: "Second repo." }),
      repo({ name: "fourth", stargazers_count: 10, description: "Fourth repo." }),
      repo({ name: "first", stargazers_count: 250, description: "Top repo." }),
      repo({ name: "third", stargazers_count: 40, description: null }),
    ],
  };

  it("includes every enabled section heading and content in order", () => {
    const md = buildReadme(sampleProfile, BASE_ANALYTICS, {
      sections: ALL_ON,
      username: "octocat",
    });

    expect(md).toContain("# Hi, I'm The Octocat");
    expect(md).toContain("GitHub mascot.");
    expect(md).toContain("## About");
    expect(md).toContain("Frontend Architect");
    expect(md).toContain("Rising Star");
    expect(md).toContain("## Languages");
    expect(md).toContain("- TypeScript — 40%");
    expect(md).not.toContain("CSS");
    expect(md).toContain("## Stats");
    expect(md).toContain("Repos: 4 · Followers: 120 · Languages: 6");
    expect(md).not.toContain("/api/card");
    expect(md).not.toContain("![");
    expect(md).toContain("## Featured Repositories");
    expect(md).toContain("## Contribution Streak");
    expect(md).toContain("Current streak: 7 days · Longest: 21 days · Consistency: 64%");
    expect(md).not.toContain("/analyze");
    expect(md).not.toContain("GitBuddy");
    expect(md).not.toContain("LavBuddy");

    const order = [
      "# Hi, I'm The Octocat",
      "## About",
      "## Languages",
      "## Stats",
      "## Featured Repositories",
      "## Contribution Streak",
    ].map((h) => md.indexOf(h));
    for (let i = 1; i < order.length; i++) {
      expect(order[i]).toBeGreaterThan(order[i - 1]);
    }
  });

  it("returns an empty string when all sections are disabled", () => {
    expect(
      buildReadme(sampleProfile, BASE_ANALYTICS, {
        sections: ALL_OFF,
        username: "octocat",
      }),
    ).toBe("");
  });

  it("omits the bio line when bio is null without printing 'null' or 'undefined'", () => {
    const noBio = { user: user({ name: null, login: "octocat", bio: null }), repos: [] };
    const md = buildReadme(noBio, BASE_ANALYTICS, {
      sections: { ...ALL_OFF, header: true },
      username: "octocat",
    });
    expect(md).toBe("# Hi, I'm octocat");
    expect(md).not.toContain("null");
    expect(md).not.toContain("undefined");
  });

  it("omits Languages heading when languages array is empty", () => {
    const md = buildReadme(
      sampleProfile,
      { ...BASE_ANALYTICS, languages: [] },
      { sections: ALL_ON, username: "octocat" },
    );
    expect(md).not.toContain("## Languages");
  });

  it("omits Featured Repositories when repos has only forks or is empty", () => {
    const forksOnly = { user: sampleProfile.user, repos: [repo({ fork: true, stargazers_count: 500 })] };
    expect(
      buildReadme(forksOnly, BASE_ANALYTICS, {
        sections: ALL_ON,
        username: "octocat",
      }),
    ).not.toContain("## Featured Repositories");

    const empty = { user: sampleProfile.user, repos: [] };
    expect(
      buildReadme(empty, BASE_ANALYTICS, {
        sections: ALL_ON,
        username: "octocat",
      }),
    ).not.toContain("## Featured Repositories");
  });

  it("omits Contribution Streak heading when streaks is null", () => {
    const md = buildReadme(
      sampleProfile,
      { ...BASE_ANALYTICS, streaks: null },
      { sections: ALL_ON, username: "octocat" },
    );
    expect(md).not.toContain("## Contribution Streak");
  });

  it("picks top 3 non-fork repos by stargazers_count descending", () => {
    const md = buildReadme(sampleProfile, BASE_ANALYTICS, {
      sections: { ...ALL_OFF, featured: true },
      username: "octocat",
    });
    const first = md.indexOf("**[first]");
    const second = md.indexOf("**[second]");
    const third = md.indexOf("**[third]");
    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
    expect(md).not.toContain("forked-giant");
    expect(md).not.toContain("fourth");
    expect(md).toContain("No description");
  });

  it("round-trips /readme/octocat through parseRoute -> buildPath -> parseRoute", () => {
    const r1 = parseRoute("/readme/octocat");
    expect(r1).toEqual({ name: "readme", username: "octocat" });
    expect(buildPath(r1)).toBe("/readme/octocat");
    expect(parseRoute(buildPath(r1))).toEqual(r1);
  });

  it("renders Connect section with safe normalized links and no null/undefined", () => {
    const connected = {
      user: user({
        login: "octocat",
        blog: "octocat.dev",
        twitter_username: "octocat",
        company: "@github",
        location: "San Francisco",
      }),
      repos: [],
    };
    const md = buildReadme(connected, BASE_ANALYTICS, {
      sections: { ...ALL_OFF, links: true },
      username: "octocat",
    });
    expect(md).toContain("## Connect");
    expect(md).toContain("[octocat.dev](https://octocat.dev)");
    expect(md).toContain("[@octocat](https://x.com/octocat)");
    expect(md).toContain("Organization: @github");
    expect(md).toContain("Location: San Francisco");
    expect(md).not.toContain("null");
    expect(md).not.toContain("undefined");
  });

  it("exposes Minimal, Detailed, and Recruiter presets", () => {
    expect(Object.keys(README_PRESETS)).toEqual(["minimal", "detailed", "recruiter"]);
    expect(README_PRESETS.minimal.sections.featured).toBe(false);
    expect(README_PRESETS.recruiter.sections.links).toBe(true);
    expect(README_PRESETS.recruiter.sections.featured).toBe(true);
  });
});
