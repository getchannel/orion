"use client";

import { useTheme } from "@/components/ThemeProvider";

export function useChartColors() {
  const { theme } = useTheme();
  const dark = theme === "dark";
  return {
    grid: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)",
    axis: dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
    tick: dark ? "#94a3b8" : "#64748b",
    tooltipBg: dark ? "rgba(15,23,42,0.95)" : "rgba(255,255,255,0.96)",
    tooltipBorder: dark ? "rgba(255,255,255,0.10)" : "#e2e8f0",
    heading: dark ? "#fff" : "#0f172a",
    body: dark ? "#cbd5e1" : "#334155",
    muted: dark ? "#94a3b8" : "#64748b",
    refLine: dark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.15)",
  };
}
