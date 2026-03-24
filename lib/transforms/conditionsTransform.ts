import type { ForecastResponse, AtmosphericHour } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import { scoreSquallRisk, type SquallRiskLevel } from "@/lib/scoring/squallRisk";

export type ConditionsSummary = {
  /** Air temperature range (°C) — Open-Meteo `temperature_2m` */
  airTempMinC: number | null;
  airTempMaxC: number | null;
  /** Peak 2 m temp in window (proxy for “max over land”) */
  maxTempC: number | null;
  sstMinC: number | null;
  sstMaxC: number | null;
  airMass: string;
  sky: string;
  /** User-facing warning lines (gale, strong breeze, squalls) */
  warnings: string[];
  squallRisk: SquallRiskLevel;
  maxWindKn: number;
  maxGustKn: number;
};

/**
 * Open-Meteo returns 2 m temperature in °C (field is misnamed `temperatureF` in types).
 */
function tempsCFromForecast(forecast: ForecastResponse): number[] {
  const out: number[] = [];
  for (const p of forecast.points) {
    for (const h of p.hours) {
      if (typeof h.temperatureF === "number" && Number.isFinite(h.temperatureF)) {
        out.push(h.temperatureF);
      }
    }
  }
  return out;
}

function sstFromMarine(marine: MarineResponse | null): number[] {
  if (!marine?.points?.length) return [];
  const out: number[] = [];
  for (const pt of marine.points) {
    for (const h of pt.hours) {
      if (typeof h.sstC === "number" && Number.isFinite(h.sstC)) {
        out.push(h.sstC);
      }
    }
  }
  return out;
}

function aggregateHours(forecast: ForecastResponse): AtmosphericHour[] {
  return forecast.points.flatMap((p) => p.hours);
}

/** WMO Weather interpretation (Open-Meteo weather_code). */
export function weatherCodeLabel(code: number | undefined): string {
  if (code == null || !Number.isFinite(code)) return "Sky data N/A";
  if (code === 0) return "Clear / sunny";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95 && code <= 99) return "Thunderstorms possible";
  return "Mixed conditions";
}

function skyFromHours(hours: AtmosphericHour[]): string {
  if (hours.length === 0) return "Sky data N/A";
  const codes = hours
    .map((h) => h.weatherCode)
    .filter((c): c is number => typeof c === "number");
  const peakCode =
    codes.length > 0 ? codes.reduce((a, b) => Math.max(a, b), codes[0]!) : undefined;
  const clouds = hours
    .map((h) => h.cloudCoverPct)
    .filter((c): c is number => typeof c === "number");
  const avgCloud =
    clouds.length > 0
      ? clouds.reduce((a, b) => a + b, 0) / clouds.length
      : undefined;

  const base = weatherCodeLabel(peakCode);
  if (avgCloud != null) {
    return `${base} (avg cloud ~${Math.round(avgCloud)}%)`;
  }
  return base;
}

function airMassFromHours(hours: AtmosphericHour[]): string {
  if (hours.length === 0) return "Air mass: data N/A";
  const capeVals = hours.map((h) => h.cape ?? 0);
  const peakCape = Math.max(...capeVals, 0);
  const precip = hours.map((h) => h.precipitationProbability ?? h.precipitationMm ?? 0);
  const peakPrecip = Math.max(...precip, 0);
  const clouds = hours
    .map((h) => h.cloudCoverPct)
    .filter((c): c is number => typeof c === "number");
  const avgCloud =
    clouds.length > 0
      ? clouds.reduce((a, b) => a + b, 0) / clouds.length
      : 50;

  let stability: string;
  if (peakCape < 500) stability = "stable to neutral";
  else if (peakCape < 1000) stability = "slightly unstable";
  else if (peakCape < 2000) stability = "unstable";
  else stability = "very unstable";

  const humidityHint =
    avgCloud > 70 || peakPrecip > 40
      ? "humid"
      : avgCloud < 30 && peakPrecip < 15
        ? "dry"
        : "partly humid";

  return `Air mass: ${humidityHint}, ${stability} (peak CAPE ~${Math.round(peakCape)} J/kg).`;
}

function buildWarnings(
  maxWindKn: number,
  maxGustKn: number,
  squall: SquallRiskLevel,
): string[] {
  const w: string[] = [];
  if (maxGustKn >= 34) {
    w.push(
      `Gale-force gusts possible (peak gust ~${Math.round(maxGustKn)} kt). Reef early and watch building seas.`,
    );
  } else if (maxWindKn > 25 || maxGustKn > 30) {
    w.push(
      `Strong breeze / upper-20s+ winds: peak ~${Math.round(maxWindKn)} kt, gusts ~${Math.round(maxGustKn)} kt.`,
    );
  }
  if (squall === "High") {
    w.push(
      "Elevated squall risk — monitor visible satellite and radar; expect short-notice gust spikes.",
    );
  }
  return w;
}

export function buildConditionsSummary(
  forecast: ForecastResponse,
  marine: MarineResponse | null,
): ConditionsSummary {
  const hours = aggregateHours(forecast);
  const temps = tempsCFromForecast(forecast);
  const ssts = sstFromMarine(marine);

  const airTempMinC = temps.length ? Math.min(...temps) : null;
  const airTempMaxC = temps.length ? Math.max(...temps) : null;
  const maxTempC = airTempMaxC;

  const sstMinC = ssts.length ? Math.min(...ssts) : null;
  const sstMaxC = ssts.length ? Math.max(...ssts) : null;

  const maxWindKn =
    hours.length > 0 ? Math.max(...hours.map((h) => h.windSpeedKn)) : 0;
  const maxGustKn =
    hours.length > 0 ? Math.max(...hours.map((h) => h.windGustKn)) : 0;
  const squallRisk = scoreSquallRisk(hours);

  return {
    airTempMinC,
    airTempMaxC,
    maxTempC,
    sstMinC,
    sstMaxC,
    airMass: airMassFromHours(hours),
    sky: skyFromHours(hours),
    warnings: buildWarnings(maxWindKn, maxGustKn, squallRisk),
    squallRisk,
    maxWindKn,
    maxGustKn,
  };
}

export function formatTempRangeC(min: number | null, max: number | null): string {
  if (min == null && max == null) return "—";
  if (min != null && max != null && Math.abs(max - min) < 0.5) {
    return `${min.toFixed(0)}°C`;
  }
  if (min != null && max != null) {
    return `${min.toFixed(0)}–${max.toFixed(0)}°C`;
  }
  const v = min ?? max;
  return v != null ? `${v.toFixed(0)}°C` : "—";
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}
