import type { ForecastResponse } from "@/lib/types/forecast";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import { circularMeanDeg, angleDelta } from "@/lib/utils/wind";

export type RaceTableRow = {
  time: string;
  /** Local display label e.g. "09:00" */
  timeLabel: string;
  twdMeanDeg: number;
  twdRangeLowDeg: number;
  twdRangeHighDeg: number;
  twsMeanKn: number;
  twsMinKn: number;
  twsMaxKn: number;
  gustMaxKn: number;
  /** Optional ensemble-informed sustained range (P25–P75 at Gustavia) */
  ensembleTwsLowKn?: number;
  ensembleTwsHighKn?: number;
};

const TIMEZONE = "America/Puerto_Rico";

/**
 * Aggregate all forecast points per hour: circular mean TWD, min–max TWD arc, mean TWS, TWS min–max, max gust.
 * Optionally blends ensemble P25–P75 for the same timestamp (Gustavia ensemble only).
 */
export function buildRaceTable(
  forecast: ForecastResponse,
  ensemble: EnsembleResponse | null,
): RaceTableRow[] {
  const points = forecast.points;
  if (points.length === 0) return [];

  const byTime = new Map<
    string,
    { dirs: number[]; speeds: number[]; gusts: number[] }
  >();

  for (const pf of points) {
    for (const h of pf.hours) {
      let bucket = byTime.get(h.time);
      if (!bucket) {
        bucket = { dirs: [], speeds: [], gusts: [] };
        byTime.set(h.time, bucket);
      }
      bucket.dirs.push(h.windDirectionDeg);
      bucket.speeds.push(h.windSpeedKn);
      bucket.gusts.push(h.windGustKn);
    }
  }

  const ensembleByTime = new Map<string, { p25: number; p75: number }>();
  if (ensemble?.hours.length) {
    for (const eh of ensemble.hours) {
      ensembleByTime.set(eh.time, { p25: eh.windP25, p75: eh.windP75 });
    }
  }

  const times = [...byTime.keys()].sort();
  return times.map((time) => {
    const b = byTime.get(time)!;
    const twdMeanDeg = circularMeanDeg(b.dirs);
    const { low: twdRangeLowDeg, high: twdRangeHighDeg } =
      directionRangeFromMean(twdMeanDeg, b.dirs);
    const twsMeanKn =
      b.speeds.reduce((a, x) => a + x, 0) / Math.max(b.speeds.length, 1);
    const twsMinKn = Math.min(...b.speeds);
    const twsMaxKn = Math.max(...b.speeds);
    const gustMaxKn = Math.max(...b.gusts);

    const ens = ensembleByTime.get(time);
    const row: RaceTableRow = {
      time,
      timeLabel: formatLocalHourLabel(time),
      twdMeanDeg,
      twdRangeLowDeg,
      twdRangeHighDeg,
      twsMeanKn,
      twsMinKn,
      twsMaxKn,
      gustMaxKn,
    };
    if (ens) {
      row.ensembleTwsLowKn = ens.p25;
      row.ensembleTwsHighKn = ens.p75;
    }
    return row;
  });
}

/** TWD range as min/max bearings that bracket all samples relative to circular mean. */
function directionRangeFromMean(meanDeg: number, dirs: number[]): { low: number; high: number } {
  if (dirs.length === 0) {
    return { low: Math.round(meanDeg), high: Math.round(meanDeg) };
  }
  const deltas = dirs.map((d) => angleDelta(meanDeg, d));
  const minD = Math.min(...deltas);
  const maxD = Math.max(...deltas);
  const low = ((meanDeg + minD) % 360 + 360) % 360;
  const high = ((meanDeg + maxD) % 360 + 360) % 360;
  return { low: Math.round(low), high: Math.round(high) };
}

function formatLocalHourLabel(isoOrLocal: string): string {
  try {
    const d = new Date(isoOrLocal);
    if (Number.isNaN(d.getTime())) return isoOrLocal;
    return new Intl.DateTimeFormat("en-US", {
      timeZone: TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  } catch {
    return isoOrLocal;
  }
}

/** Format TWS range string: "22–28 G30" or with ensemble hint in footnote elsewhere */
export function formatTwsRangeCell(row: RaceTableRow): string {
  const base = `${Math.round(row.twsMinKn)}–${Math.round(row.twsMaxKn)} G${Math.round(row.gustMaxKn)}`;
  if (
    row.ensembleTwsLowKn != null &&
    row.ensembleTwsHighKn != null &&
    Number.isFinite(row.ensembleTwsLowKn) &&
    Number.isFinite(row.ensembleTwsHighKn)
  ) {
    return `${base} (ens ${Math.round(row.ensembleTwsLowKn)}–${Math.round(row.ensembleTwsHighKn)})`;
  }
  return base;
}
