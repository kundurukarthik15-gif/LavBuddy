import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CohortPreset {
  id: string;
  name: string;
  members: string[];
  savedAt: number;
}

interface CohortsState {
  presets: CohortPreset[];
  savePreset: (name: string, members: string[]) => void;
  removePreset: (id: string) => void;
  clear: () => void;
}

export const useCohorts = create<CohortsState>()(
  persist(
    (set) => ({
      presets: [],
      savePreset: (name, members) => {
        const cleanName = name.trim();
        if (!cleanName || members.length === 0) return;
        const id = `ch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({
          presets: [{ id, name: cleanName, members: [...members], savedAt: Date.now() }, ...s.presets].slice(0, 15),
        }));
      },
      removePreset: (id) =>
        set((s) => ({ presets: s.presets.filter((p) => p.id !== id) })),
      clear: () => set({ presets: [] }),
    }),
    { name: "gpa-cohorts" },
  ),
);
