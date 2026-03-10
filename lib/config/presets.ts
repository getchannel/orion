import type { ForecastWindow } from "@/lib/types/forecast";

export const TIME_PRESETS: Record<
  ForecastWindow,
  { label: string; hours: number; offsetHours?: number }
> = {
  next6h: { label: "Next 6h", hours: 6 },
  today: { label: "Today", hours: 24 },
  tomorrow: { label: "Tomorrow", hours: 24, offsetHours: 24 },
  regatta: { label: "Regatta Window", hours: 96 },
  "7d": { label: "7 Days", hours: 168 },
};
