import { create } from "zustand";
import { persist } from "zustand/middleware";

export const PREP_CHECKLIST_ITEMS = [
  { id: "docs", label: "Read README & contributing guide" },
  { id: "policy", label: "Checked license & code of conduct" },
  { id: "issue", label: "Picked an unassigned issue & asked to be assigned" },
  { id: "branch", label: "Created a feature branch & ran checks locally" },
] as const;

export type PrepItemId = (typeof PREP_CHECKLIST_ITEMS)[number]["id"];

interface PrepChecklistState {
  /** Maps lowercased "owner/repo" → list of checked item IDs. */
  byRepo: Record<string, PrepItemId[]>;
  toggleItem: (fullName: string, itemId: PrepItemId) => void;
  resetRepo: (fullName: string) => void;
}

export const usePrepChecklist = create<PrepChecklistState>()(
  persist(
    (set) => ({
      byRepo: {},
      toggleItem: (fullName, itemId) =>
        set((state) => {
          const key = fullName.toLowerCase();
          const current = state.byRepo[key] ?? [];
          const next = current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId];
          return { byRepo: { ...state.byRepo, [key]: next } };
        }),
      resetRepo: (fullName) =>
        set((state) => {
          const key = fullName.toLowerCase();
          const rest = { ...state.byRepo };
          delete rest[key];
          return { byRepo: rest };
        }),
    }),
    { name: "gpa-prep-checklist" },
  ),
);
