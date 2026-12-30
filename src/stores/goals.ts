import { create } from "zustand";
import { persist } from "zustand/middleware";

const DEFAULT_WEEKLY_GOAL = 10;
const MIN_GOAL = 1;
const MAX_GOAL = 100;

function clampGoal(goal: number): number {
  if (!Number.isFinite(goal)) return MIN_GOAL;
  return Math.min(MAX_GOAL, Math.max(MIN_GOAL, Math.round(goal)));
}

interface GoalsState {
  weeklyCommitGoal: number;
  setWeeklyCommitGoal: (goal: number) => void;
}

export const useGoals = create<GoalsState>()(
  persist(
    (set) => ({
      weeklyCommitGoal: DEFAULT_WEEKLY_GOAL,
      setWeeklyCommitGoal: (goal) => set({ weeklyCommitGoal: clampGoal(goal) }),
    }),
    {
      name: "gpa-goals",
    },
  ),
);
