import type { ForecastWindow } from "@/lib/types/forecast";

export type TimePreset = {
  label: string;
  shortLabel: string;
};

export const TIME_PRESETS: Record<ForecastWindow, TimePreset> = {
  next6h: { label: "Next 6 hours", shortLabel: "6h" },
  today: { label: "Today", shortLabel: "Today" },
  tomorrow: { label: "Tomorrow", shortLabel: "Tmrw" },
  regatta: { label: "Regatta Window (4 days)", shortLabel: "Regatta" },
  "7d": { label: "7-Day Outlook", shortLabel: "7d" },
};

export const FORECAST_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];
