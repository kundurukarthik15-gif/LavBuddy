import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface SavedProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
  savedAt: number;
  note: string;
}

export interface SavedRepo {
  fullName: string;
  avatarUrl: string;
  language: string | null;
  savedAt: number;
  note: string;
}

interface BookmarksState {
  profiles: SavedProfile[];
  repos: SavedRepo[];
  toggleProfile: (p: Omit<SavedProfile, "savedAt" | "note">) => void;
  removeProfile: (login: string) => void;
  updateProfileNote: (login: string, note: string) => void;
  toggleRepo: (r: Omit<SavedRepo, "savedAt" | "note">) => void;
  removeRepo: (fullName: string) => void;
  updateRepoNote: (fullName: string, note: string) => void;
  clear: () => void;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const useBookmarks = create<BookmarksState>()(
  persist(
    (set) => ({
      profiles: [],
      repos: [],
      toggleProfile: (p) =>
        set((s) => {
          const exists = s.profiles.some((x) => same(x.login, p.login));
          if (exists) {
            return { profiles: s.profiles.filter((x) => !same(x.login, p.login)) };
          }
          return {
            profiles: [{ ...p, savedAt: Date.now(), note: "" }, ...s.profiles],
          };
        }),
      removeProfile: (login) =>
        set((s) => ({ profiles: s.profiles.filter((x) => !same(x.login, login)) })),
      updateProfileNote: (login, note) =>
        set((s) => ({
          profiles: s.profiles.map((x) => (same(x.login, login) ? { ...x, note } : x)),
        })),
      toggleRepo: (r) =>
        set((s) => {
          const exists = s.repos.some((x) => same(x.fullName, r.fullName));
          if (exists) {
            return { repos: s.repos.filter((x) => !same(x.fullName, r.fullName)) };
          }
          return {
            repos: [{ ...r, savedAt: Date.now(), note: "" }, ...s.repos],
          };
        }),
      removeRepo: (fullName) =>
        set((s) => ({ repos: s.repos.filter((x) => !same(x.fullName, fullName)) })),
      updateRepoNote: (fullName, note) =>
        set((s) => ({
          repos: s.repos.map((x) => (same(x.fullName, fullName) ? { ...x, note } : x)),
        })),
      clear: () => set({ profiles: [], repos: [] }),
    }),
    { name: "gpa-bookmarks" },
  ),
);
