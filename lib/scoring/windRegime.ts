import type { AtmosphericHour } from "@/lib/types/forecast";
import { circularMeanDeg, angleDelta } from "@/lib/utils/wind";

export type WindRegimeType =
  | "oscillating"
  | "persistent"
  | "oscillating-with-trend"
  | "steady"
  | "unstable";

export type WindRegime = {
  type: WindRegimeType;
  medianDir: number;
  spreadDeg: number;
  avgPeriodMinutes: number;
  trendDegPerHour: number;
  confidence: "high" | "medium" | "low";
  tacticalNote: string;
};

export function detectWindRegime(hours: AtmosphericHour[]): WindRegime {
  if (hours.length < 4) return fallbackRegime(hours);

  const dirs = hours.map((h) => h.windDirectionDeg);
  const medianDir = circularMeanDeg(dirs);

  const deviations = dirs.map((d) => angleDelta(medianDir, d));
  const spreadDeg = Math.round(stdDev(deviations) * 10) / 10;

  const unwrapped = unwrapAngles(dirs);
  const trendDegPerHour = Math.round(linearSlope(unwrapped) * 10) / 10;

  let crossings = 0;
  for (let i = 1; i < deviations.length; i++) {
    if (
      Math.sign(deviations[i]) !== Math.sign(deviations[i - 1]) &&
      Math.abs(deviations[i - 1]) > 2
    ) {
      crossings++;
    }
  }
  const periodHours = crossings > 0 ? hours.length / crossings : hours.length;
  const avgPeriodMinutes = Math.round(periodHours * 60);

  const hasTrend = Math.abs(trendDegPerHour) > 1.5;
  const isOscillating = spreadDeg > 5 && crossings >= 2;

  let type: WindRegimeType;
  if (spreadDeg < 4) {
    type = "steady";
  } else if (isOscillating && hasTrend) {
    type = "oscillating-with-trend";
  } else if (isOscillating) {
    type = "oscillating";
  } else if (hasTrend) {
    type = "persistent";
  } else {
    type = "unstable";
  }

  const confidence: "high" | "medium" | "low" =
    hours.length >= 12 && crossings >= 3
      ? "high"
      : hours.length >= 6
        ? "medium"
        : "low";

  const tacticalNote = buildTacticalNote(
    type,
    medianDir,
    spreadDeg,
    trendDegPerHour,
    avgPeriodMinutes,
  );

  return {
    type,
    medianDir,
    spreadDeg,
    avgPeriodMinutes,
    trendDegPerHour,
    confidence,
    tacticalNote,
  };
}

function buildTacticalNote(
  type: WindRegimeType,
  medianDir: number,
  spreadDeg: number,
  trend: number,
  periodMin: number,
): string {
  const dir = `${Math.round(medianDir)}°`;
  switch (type) {
    case "steady":
      return `Steady ${dir} — minimal shift expected. Boat speed and current are the dominant factors.`;
    case "oscillating":
      return `Oscillating ±${spreadDeg.toFixed(0)}° around ${dir}, cycle ~${periodMin}min — tack headers, protect the middle, avoid early laylines.`;
    case "persistent":
      return `Persistent ${trend > 0 ? "right (veering)" : "left (backing)"} trend at ${Math.abs(trend).toFixed(1)}°/hr — bias toward the favored side early, one side of the course strongly advantaged.`;
    case "oscillating-with-trend":
      return `Oscillating ±${spreadDeg.toFixed(0)}° with ${trend > 0 ? "right" : "left"} trend ${Math.abs(trend).toFixed(1)}°/hr — tack headers but bias toward the ${trend > 0 ? "right" : "left"} side of the course.`;
    case "unstable":
      return `Irregular shifts — no clear pattern detected. Sail conservatively, stay near the layline rhumb, avoid big gambles.`;
  }
}

function fallbackRegime(hours: AtmosphericHour[]): WindRegime {
  const medianDir =
    hours.length > 0 ? circularMeanDeg(hours.map((h) => h.windDirectionDeg)) : 0;
  return {
    type: "unstable",
    medianDir,
    spreadDeg: 0,
    avgPeriodMinutes: 0,
    trendDegPerHour: 0,
    confidence: "low",
    tacticalNote: "Insufficient data for regime detection.",
  };
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function unwrapAngles(dirs: number[]): number[] {
  const result: number[] = [dirs[0]];
  for (let i = 1; i < dirs.length; i++) {
    const delta = angleDelta(dirs[i - 1], dirs[i]);
    result.push(result[i - 1] + delta);
  }
  return result;
}

function linearSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - xMean) * (values[i] - yMean);
    den += (i - xMean) ** 2;
  }
  return den === 0 ? 0 : num / den;
}
