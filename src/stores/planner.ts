import { create } from "zustand";
import { persist } from "zustand/middleware";

export const PLANNER_COLUMNS = [
  { id: "saved", label: "Saved", tone: "var(--text-muted)" },
  { id: "reading", label: "Reading / Setup", tone: "var(--accent)" },
  { id: "in_progress", label: "In Progress", tone: "var(--amber)" },
  { id: "pr_open", label: "PR Opened", tone: "var(--brand)" },
  { id: "merged", label: "Merged", tone: "var(--green)" },
] as const;

export type PlannerColumn = (typeof PLANNER_COLUMNS)[number]["id"];

export interface PlannerItem {
  id: string;
  title: string;
  /** "owner/repo" */
  repo: string;
  url: string;
  column: PlannerColumn;
  note: string;
  createdAt: number;
  updatedAt: number;
}

interface AddPlannerInput {
  title: string;
  repo: string;
  url?: string;
  column?: PlannerColumn;
  note?: string;
}

interface PlannerState {
  items: PlannerItem[];
  addItem: (input: AddPlannerInput) => boolean;
  moveItem: (id: string, column: PlannerColumn) => void;
  updateNote: (id: string, note: string) => void;
  removeItem: (id: string) => void;
  clearColumn: (column: PlannerColumn) => void;
  clear: () => void;
}

function makeId(): string {
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const normalizeUrl = (url: string) => url.trim().replace(/\/+$/, "").toLowerCase();

export const usePlanner = create<PlannerState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (input) => {
        const cleanTitle = input.title.trim();
        const cleanRepo = input.repo.trim();
        const cleanUrl = (input.url ?? "").trim();
        if (!cleanTitle) return false;

        if (cleanUrl) {
          const target = normalizeUrl(cleanUrl);
          if (get().items.some((item) => item.url && normalizeUrl(item.url) === target)) {
            return false;
          }
        }

        const now = Date.now();
        const item: PlannerItem = {
          id: makeId(),
          title: cleanTitle,
          repo: cleanRepo,
          url: cleanUrl,
          column: input.column ?? "saved",
          note: (input.note ?? "").trim(),
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ items: [item, ...s.items] }));
        return true;
      },
      moveItem: (id, column) =>
        set((s) => ({
          items: s.items.map((item) =>
            item.id === id && item.column !== column
              ? { ...item, column, updatedAt: Date.now() }
              : item,
          ),
        })),
      updateNote: (id, note) =>
        set((s) => ({
          items: s.items.map((item) =>
            item.id === id ? { ...item, note, updatedAt: Date.now() } : item,
          ),
        })),
      removeItem: (id) =>
        set((s) => ({ items: s.items.filter((item) => item.id !== id) })),
      clearColumn: (column) =>
        set((s) => ({ items: s.items.filter((item) => item.column !== column) })),
      clear: () => set({ items: [] }),
    }),
    { name: "gpa-planner" },
  ),
);
