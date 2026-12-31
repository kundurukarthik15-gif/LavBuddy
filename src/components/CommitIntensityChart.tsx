import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { computeCommitIntensity } from "../lib/analytics";
import { chartTooltipStyle } from "./chartStyles";

/**
 * Day-of-week and monthly commit intensity chart built strictly from
 * ContributionGraph's existing cache entry (zero extra network requests).
 */
export default function CommitIntensityChart({ username }: { username: string }) {
  const [mode, setMode] = useState<"weekday" | "month">("weekday");

  const { data: contribData, isError } = useQuery<{ contributions: { date: string; count: number }[] }>({
    queryKey: ["contributions", username.toLowerCase()],
    enabled: false,
  });

  const intensity = useMemo(() => {
    if (isError || !contribData?.contributions?.length) return null;
    return computeCommitIntensity(contribData.contributions);
  }, [contribData, isError]);

  if (!intensity) return null;

  const isWeekday = mode === "weekday";
  const chartData = isWeekday ? intensity.byWeekday : intensity.byMonth;
  const xKey = isWeekday ? "day" : "month";

  return (
    <div className="card-vignette">
      <div className="panel-title-row" style={{ flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <h3 style={{ margin: 0 }}>Commit Intensity</h3>
        <div role="group" aria-label="Commit intensity view" style={{ display: "inline-flex", gap: "0.35rem" }}>
          <button
            type="button"
            className={`chip${isWeekday ? " chip--active" : ""}`}
            aria-pressed={isWeekday}
            onClick={() => setMode("weekday")}
          >
            By weekday
          </button>
          <button
            type="button"
            className={`chip${!isWeekday ? " chip--active" : ""}`}
            aria-pressed={!isWeekday}
            onClick={() => setMode("month")}
          >
            By month
          </button>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.4} vertical={false} />
          <XAxis dataKey={xKey} tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={chartTooltipStyle} cursor={{ fill: "color-mix(in srgb, var(--brand) 10%, transparent)" }} />
          <Bar dataKey="count" name="Contributions" fill="var(--brand)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
