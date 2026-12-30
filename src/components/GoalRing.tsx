import { useState, type CSSProperties } from "react";

export interface GoalRingProps {
  thisWeek: number;
  goal: number;
  onTrack: boolean;
  onEditGoal: (n: number) => void;
}

const MIN_GOAL = 1;
const MAX_GOAL = 100;

function clampGoal(raw: string): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return MIN_GOAL;
  return Math.min(MAX_GOAL, Math.max(MIN_GOAL, Math.round(parsed)));
}

export default function GoalRing({ thisWeek, goal, onTrack, onEditGoal }: GoalRingProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(goal));

  const percent = goal > 0 ? Math.min(100, Math.max(0, Math.round((thisWeek / goal) * 100))) : 0;
  const ringStyle = {
    "--goal-progress": `${percent}%`,
    "--goal-color": onTrack ? "var(--green)" : "var(--brand)",
  } as CSSProperties;

  const startEditing = () => {
    setDraft(String(goal));
    setEditing(true);
  };

  const commit = () => {
    const next = clampGoal(draft);
    setEditing(false);
    setDraft(String(next));
    onEditGoal(next);
  };

  return (
    <div className="goal-ring" aria-label="Weekly contribution goal">
      <button
        type="button"
        className="goal-ring__visual"
        style={ringStyle}
        onClick={startEditing}
        title="Click to edit your weekly commit goal"
        aria-label={`${thisWeek} of ${goal} commits this week. Click to edit goal.`}
      >
        <span className="goal-ring__value">
          {thisWeek} / {goal}
        </span>
      </button>

      {editing ? (
        <input
          type="number"
          className="goal-ring__input"
          min={MIN_GOAL}
          max={MAX_GOAL}
          value={draft}
          autoFocus
          aria-label="Weekly commit goal"
          data-pdf-hide
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            } else if (e.key === "Escape") {
              setEditing(false);
              setDraft(String(goal));
            }
          }}
        />
      ) : (
        <span className="goal-ring__label">commits this week</span>
      )}
    </div>
  );
}
