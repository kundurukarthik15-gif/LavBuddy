import { usePlanner } from "./planner";

beforeEach(() => {
  usePlanner.getState().clear();
});

describe("usePlanner", () => {
  it("adds items and ignores blank titles or duplicate URLs", () => {
    const store = usePlanner.getState();
    expect(store.addItem({ title: "   ", repo: "acme/app" })).toBe(false);
    expect(
      store.addItem({
        title: "Fix typo in README",
        repo: "acme/app",
        url: "https://github.com/acme/app/issues/1/",
      }),
    ).toBe(true);
    expect(
      store.addItem({
        title: "Duplicate URL",
        repo: "acme/app",
        url: "https://github.com/acme/app/issues/1",
      }),
    ).toBe(false);
    expect(usePlanner.getState().items).toHaveLength(1);
    expect(usePlanner.getState().items[0].column).toBe("saved");
  });

  it("moves items across columns, updates notes, and clears a column", () => {
    const store = usePlanner.getState();
    store.addItem({ title: "Issue A", repo: "org/a", column: "saved" });
    store.addItem({ title: "Issue B", repo: "org/b", column: "merged" });

    const issueA = usePlanner.getState().items.find((i) => i.title === "Issue A")!;
    store.moveItem(issueA.id, "in_progress");
    store.updateNote(issueA.id, "Waiting for maintainer reply");

    const updatedA = usePlanner.getState().items.find((i) => i.id === issueA.id)!;
    expect(updatedA.column).toBe("in_progress");
    expect(updatedA.note).toBe("Waiting for maintainer reply");

    store.clearColumn("merged");
    expect(usePlanner.getState().items).toHaveLength(1);
    expect(usePlanner.getState().items[0].title).toBe("Issue A");

    store.removeItem(issueA.id);
    expect(usePlanner.getState().items).toHaveLength(0);
  });
});
