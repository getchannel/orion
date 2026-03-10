import type { AtmosphericHour } from "@/lib/types/forecast";

export type SquallRiskLevel = "Low" | "Moderate" | "High";

/**
 * Tropical-tuned squall risk heuristic.
 *
 * Caribbean trades routinely show 20-40% precip probability and
 * moderate CAPE without meaningful squall risk, so thresholds are
 * calibrated higher than mid-latitude defaults.
 */
export function scoreSquallRisk(hours: AtmosphericHour[]): SquallRiskLevel {
  if (hours.length === 0) return "Low";

  const peakPrecip = max(hours, (h) => h.precipitationProbability ?? h.precipitationMm ?? 0);
  const peakCape = max(hours, (h) => h.cape ?? 0);
  const peakGustSpread = max(hours, (h) => h.windGustKn - h.windSpeedKn);
  const minVisibility = min(hours, (h) => h.visibilityM ?? Infinity);
  const hasShowers = hours.some((h) => (h.showersMm ?? 0) > 0.5);

  const precipIsHigh = peakPrecip > 55;
  const capeIsElevated = peakCape >= 1200;
  const gustSpreadIsWide = peakGustSpread > 10;
  const visibilityDrops = minVisibility < 5000;

  const highSignals = [precipIsHigh, capeIsElevated, gustSpreadIsWide].filter(Boolean).length;

  if (highSignals >= 2) return "High";

  if (
    highSignals >= 1 ||
    visibilityDrops ||
    (hasShowers && peakCape >= 600)
  ) {
    return "Moderate";
  }

  return "Low";
}

function max(hours: AtmosphericHour[], fn: (h: AtmosphericHour) => number): number {
  let m = -Infinity;
  for (const h of hours) {
    const v = fn(h);
    if (v > m) m = v;
  }
  return m;
}

function min(hours: AtmosphericHour[], fn: (h: AtmosphericHour) => number): number {
  let m = Infinity;
  for (const h of hours) {
    const v = fn(h);
    if (v < m) m = v;
  }
  return m;
}
