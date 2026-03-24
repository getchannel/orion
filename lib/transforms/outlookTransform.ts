import type { ForecastResponse, AtmosphericHour } from "@/lib/types/forecast";
import { circularMeanDeg, toCompass16 } from "@/lib/utils/wind";
import { weatherCodeLabel } from "@/lib/transforms/conditionsTransform";

export type OutlookDayRow = {
  /** e.g. "Thu 27 Mar" */
  dayLabel: string;
  /** YYYY-MM-DD in America/Puerto_Rico */
  dayKey: string;
  windSummary: string;
  conditions: string;
};

const TIMEZONE = "America/Puerto_Rico";

function dayKeyInTz(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

function dayLabelInTz(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TIMEZONE,
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Group all points’ hours by local calendar day; summarize wind and conditions.
 */
export function buildOutlookRows(forecast: ForecastResponse): OutlookDayRow[] {
  const hours = forecast.points.flatMap((p) => p.hours);
  if (hours.length === 0) return [];

  const byDay = new Map<string, AtmosphericHour[]>();
  for (const h of hours) {
    const key = dayKeyInTz(h.time);
    let arr = byDay.get(key);
    if (!arr) {
      arr = [];
      byDay.set(key, arr);
    }
    arr.push(h);
  }

  const keys = [...byDay.keys()].sort();
  return keys.map((dayKey) => {
    const dayHours = byDay.get(dayKey)!;
    const firstTime = dayHours[0]!.time;
    const winds = dayHours.map((h) => h.windSpeedKn);
    const gusts = dayHours.map((h) => h.windGustKn);
    const dirs = dayHours.map((h) => h.windDirectionDeg);
    const minW = Math.min(...winds);
    const maxW = Math.max(...winds);
    const maxG = Math.max(...gusts);
    const meanDir = circularMeanDeg(dirs);
    const compass = toCompass16(meanDir);

    const precip = dayHours.map(
      (h) => h.precipitationProbability ?? h.precipitationMm ?? 0,
    );
    const peakPrecip = Math.max(...precip, 0);
    const codes = dayHours
      .map((h) => h.weatherCode)
      .filter((c): c is number => typeof c === "number");
    const peakCode =
      codes.length > 0 ? codes.reduce((a, b) => Math.max(a, b), codes[0]!) : undefined;
    const sky = weatherCodeLabel(peakCode);

    let conditions = sky;
    if (peakPrecip > 25) {
      conditions += `; rain signal to ~${Math.round(peakPrecip)}%`;
    }

    const windSummary = `${compass} ${Math.round(minW)}–${Math.round(maxW)} kt, gusts to ${Math.round(maxG)} kt`;

    return {
      dayKey,
      dayLabel: dayLabelInTz(firstTime),
      windSummary,
      conditions,
    };
  });
}
