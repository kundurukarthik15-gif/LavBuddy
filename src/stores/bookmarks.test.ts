import { useBookmarks } from "./bookmarks";

beforeEach(() => {
  useBookmarks.getState().clear();
});

describe("useBookmarks", () => {
  it("toggles profiles case-insensitively and preserves notes", () => {
    const store = useBookmarks.getState();
    store.toggleProfile({ login: "Octocat", name: "The Octocat", avatarUrl: "https://example.com/a.png" });
    expect(useBookmarks.getState().profiles).toHaveLength(1);

    store.updateProfileNote("octocat", "Great docs");
    expect(useBookmarks.getState().profiles[0].note).toBe("Great docs");

    store.toggleProfile({ login: "octocat", name: "The Octocat", avatarUrl: "https://example.com/a.png" });
    expect(useBookmarks.getState().profiles).toHaveLength(0);
  });

  it("toggles, updates notes, and removes repositories", () => {
    const store = useBookmarks.getState();
    store.toggleRepo({ fullName: "Vercel/Next.js", avatarUrl: "", language: "TypeScript" });
    store.toggleRepo({ fullName: "facebook/react", avatarUrl: "", language: "JavaScript" });
    expect(useBookmarks.getState().repos).toHaveLength(2);

    store.updateRepoNote("vercel/next.js", "Check docs issues");
    expect(useBookmarks.getState().repos.find((r) => r.fullName === "Vercel/Next.js")?.note).toBe("Check docs issues");

    store.removeRepo("FACEBOOK/REACT");
    expect(useBookmarks.getState().repos).toHaveLength(1);
    expect(useBookmarks.getState().repos[0].fullName).toBe("Vercel/Next.js");
  });
});
