import type { EnsembleHour, EnsembleResponse } from "@/lib/types/ensemble";
import type { ForecastWindow } from "@/lib/types/forecast";

/** Raw response shape from the Open-Meteo Ensemble API */
export type OpenMeteoEnsembleHourly = {
  time: string[];
  [key: string]: Array<number | null> | string[];
};

export function transformEnsemble(
  hourly: OpenMeteoEnsembleHourly,
  pointId: string,
  window: ForecastWindow,
): EnsembleResponse {
  const times = hourly.time;
  const N = times.length;

  // Collect all member arrays for speed, gust, direction
  const speedKeys = memberKeys(hourly, "wind_speed_10m");
  const gustKeys = memberKeys(hourly, "wind_gusts_10m");
  const dirKeys = memberKeys(hourly, "wind_direction_10m");

  const hours: EnsembleHour[] = [];

  for (let i = 0; i < N; i++) {
    const speeds = extractValues(hourly, speedKeys, i);
    const gusts = extractValues(hourly, gustKeys, i);
    const dirs = extractValues(hourly, dirKeys, i);

    if (speeds.length === 0) continue;

    speeds.sort((a, b) => a - b);
    gusts.sort((a, b) => a - b);

    hours.push({
      time: times[i],
      windP10: percentile(speeds, 10),
      windP25: percentile(speeds, 25),
      windP50: percentile(speeds, 50),
      windP75: percentile(speeds, 75),
      windP90: percentile(speeds, 90),
      gustP50: percentile(gusts, 50),
      gustP90: percentile(gusts, 90),
      dirSpreadDeg: circularStdDev(dirs),
    });
  }

  const sliced = sliceWindow(hours, window);

  const agreementScore = computeAgreementScore(sliced);

  return {
    generatedAt: new Date().toISOString(),
    window,
    pointId,
    hours: sliced,
    agreementScore,
  };
}

function memberKeys(
  hourly: OpenMeteoEnsembleHourly,
  base: string,
): string[] {
  const keys: string[] = [];
  // Control run has the bare variable name
  if (base in hourly) keys.push(base);
  // Perturbed members: member01 … member50 (defensive: check up to 51)
  for (let m = 1; m <= 51; m++) {
    const key = `${base}_member${String(m).padStart(2, "0")}`;
    if (key in hourly) keys.push(key);
  }
  return keys;
}

function extractValues(
  hourly: OpenMeteoEnsembleHourly,
  keys: string[],
  index: number,
): number[] {
  const values: number[] = [];
  for (const k of keys) {
    const arr = hourly[k] as Array<number | null>;
    const v = arr[index];
    if (typeof v === "number") values.push(v);
  }
  return values;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function circularStdDev(dirs: number[]): number {
  if (dirs.length === 0) return 0;
  let sx = 0;
  let sy = 0;
  for (const d of dirs) {
    const r = (d * Math.PI) / 180;
    sx += Math.cos(r);
    sy += Math.sin(r);
  }
  const R = Math.sqrt(sx * sx + sy * sy) / dirs.length;
  // Circular standard deviation in degrees
  return (Math.sqrt(-2 * Math.log(Math.max(R, 1e-9))) * 180) / Math.PI;
}

function computeAgreementScore(hours: EnsembleHour[]): number {
  if (hours.length === 0) return 50;

  let score = 100;
  const avgSpread =
    hours.reduce((s, h) => s + (h.windP75 - h.windP25), 0) / hours.length;
  const avgDirSpread =
    hours.reduce((s, h) => s + h.dirSpreadDeg, 0) / hours.length;

  // Penalise for wide speed IQR: each kn > 4 costs 4 points
  if (avgSpread > 4) score -= (avgSpread - 4) * 4;
  // Penalise for large directional spread: each degree > 20 costs 1 point
  if (avgDirSpread > 20) score -= (avgDirSpread - 20);

  return Math.round(Math.max(0, Math.min(100, score)));
}

function sliceWindow(hours: EnsembleHour[], window: ForecastWindow): EnsembleHour[] {
  const nowHour = getCurrentHourOffset();
  switch (window) {
    case "next6h":
      return hours.slice(nowHour, nowHour + 6);
    case "today":
      return hours.slice(0, 24);
    case "tomorrow":
      return hours.slice(24, 48);
    case "regatta":
      return hours.slice(0, 96);
    case "7d":
      return hours;
  }
}

function getCurrentHourOffset(): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Puerto_Rico",
    hour: "numeric",
    hour12: false,
  }).format(new Date());
  return parseInt(formatted, 10) || 0;
}
