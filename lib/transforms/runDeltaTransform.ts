/**
 * @deprecated Run-to-run delta diffing is no longer used. This module and its
 * exports will be removed in a future cleanup alongside RunDeltaCard.tsx.
 */
import { circularMeanDeg, angleDelta } from "@/lib/utils/wind";
import type { ForecastResponse } from "@/lib/types/forecast";

/** @deprecated */
export type PointDelta = {
  pointId: string;
  pointName: string;
  /** Positive = stronger, negative = weaker */
  speedDeltaKn: number;
  /** Signed: positive = clockwise / right veer */
  dirDeltaDeg: number;
  gustDeltaKn: number;
  precipShift: "earlier" | "later" | "unchanged";
};

/** @deprecated */
export type RunDelta = {
  previousGeneratedAt: string;
  currentGeneratedAt: string;
  model: string;
  points: PointDelta[];
  /** Concise plain-English summary across all points */
  summary: string;
};

/** @deprecated */
export function computeRunDelta(
  prev: ForecastResponse,
  current: ForecastResponse,
): RunDelta {
  const pointDeltas: PointDelta[] = [];

  for (const currPf of current.points) {
    const prevPf = prev.points.find((p) => p.point.id === currPf.point.id);
    if (!prevPf || prevPf.hours.length === 0 || currPf.hours.length === 0) continue;

    const prevSpeeds = prevPf.hours.map((h) => h.windSpeedKn);
    const currSpeeds = currPf.hours.map((h) => h.windSpeedKn);
    const speedDeltaKn =
      mean(currSpeeds) - mean(prevSpeeds);

    const prevDirs = prevPf.hours.map((h) => h.windDirectionDeg);
    const currDirs = currPf.hours.map((h) => h.windDirectionDeg);
    const dirDeltaDeg = angleDelta(
      circularMeanDeg(prevDirs),
      circularMeanDeg(currDirs),
    );

    const prevGusts = prevPf.hours.map((h) => h.windGustKn);
    const currGusts = currPf.hours.map((h) => h.windGustKn);
    const gustDeltaKn = mean(currGusts) - mean(prevGusts);

    const precipShift = computePrecipShift(prevPf.hours, currPf.hours);

    pointDeltas.push({
      pointId: currPf.point.id,
      pointName: currPf.point.name,
      speedDeltaKn,
      dirDeltaDeg,
      gustDeltaKn,
      precipShift,
    });
  }

  const summary = buildSummary(pointDeltas);

  return {
    previousGeneratedAt: prev.generatedAt,
    currentGeneratedAt: current.generatedAt,
    model: current.model,
    points: pointDeltas,
    summary,
  };
}

function computePrecipShift(
  prevHours: ForecastResponse["points"][0]["hours"],
  currHours: ForecastResponse["points"][0]["hours"],
): "earlier" | "later" | "unchanged" {
  const prevPeak = peakPrecipHour(prevHours);
  const currPeak = peakPrecipHour(currHours);
  if (prevPeak === -1 || currPeak === -1) return "unchanged";
  const diff = currPeak - prevPeak;
  if (diff <= -2) return "earlier";
  if (diff >= 2) return "later";
  return "unchanged";
}

function peakPrecipHour(
  hours: ForecastResponse["points"][0]["hours"],
): number {
  let maxVal = 0;
  let maxIdx = -1;
  hours.forEach((h, i) => {
    const v = h.precipitationProbability ?? h.precipitationMm ?? 0;
    if (v > maxVal) {
      maxVal = v;
      maxIdx = i;
    }
  });
  return maxIdx;
}

function buildSummary(points: PointDelta[]): string {
  if (points.length === 0) return "No delta data available.";

  const avgSpeedDelta = mean(points.map((p) => p.speedDeltaKn));
  const avgDirDelta = mean(points.map((p) => p.dirDeltaDeg));
  const avgGustDelta = mean(points.map((p) => p.gustDeltaKn));

  const parts: string[] = [];

  if (Math.abs(avgSpeedDelta) >= 1) {
    parts.push(
      `Breeze ${avgSpeedDelta > 0 ? "+" : ""}${avgSpeedDelta.toFixed(1)} kn vs prior run`,
    );
  } else {
    parts.push("Speed unchanged vs prior run");
  }

  if (Math.abs(avgDirDelta) >= 5) {
    const side = avgDirDelta > 0 ? "right" : "left";
    parts.push(`${Math.abs(avgDirDelta).toFixed(0)}° ${side} shift`);
  }

  if (Math.abs(avgGustDelta) >= 1.5) {
    parts.push(
      `gusts ${avgGustDelta > 0 ? "+" : ""}${avgGustDelta.toFixed(1)} kn`,
    );
  }

  const precipShifts = points.filter((p) => p.precipShift !== "unchanged");
  if (precipShifts.length > 0) {
    const direction = precipShifts[0].precipShift;
    parts.push(`precip window shifted ${direction}`);
  }

  return parts.join(" · ");
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
