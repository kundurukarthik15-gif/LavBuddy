export interface StreakWidgetProps {
  current: number;
  longest: number;
  consistency: number;
}

export default function StreakWidget({ current, longest, consistency }: StreakWidgetProps) {
  return (
    <div className="streak-widget" aria-label="Contribution streak">
      <div className="streak-widget__current">
        <span aria-hidden="true">🔥</span> {current} day streak
      </div>
      <div className="streak-widget__meta">
        Longest: {longest} · Consistency: {consistency}%
      </div>
    </div>
  );
}
