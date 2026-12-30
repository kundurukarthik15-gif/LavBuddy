import type { CSSProperties } from "react";

export const chartTooltipStyle: CSSProperties = {
  background: "var(--bg-secondary)",
  border: "1px solid var(--border-color)",
  borderRadius: "12px",
  color: "var(--text-primary)",
  boxShadow: "var(--shadow-md)",
};

/** Obsidian-violet chart series palette: violet, lavender, indigo, pink, emerald, amber, muted slate. */
export const SERIES_COLORS = ["#8b5cf6", "#a78bfa", "#6366f1", "#ec4899", "#34d399", "#f59e0b", "#64748b"];

/** High-contrast pair for dual-series charts (electric violet + muted crimson). */
export const CONTRAST_SERIES_COLORS = {
  primary: "#8b5cf6",
  secondary: "#991b1b",
  secondaryDeep: "#7f1d1d",
} as const;

export function seriesColor(index: number): string {
  return SERIES_COLORS[Math.min(index, SERIES_COLORS.length - 1)];
}
