import type { ForecastResponse } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import type { RunDelta } from "@/lib/transforms/runDeltaTransform";
import { toCompass16, circularMeanDeg, angleDelta } from "@/lib/utils/wind";
import { scoreSquallRisk } from "@/lib/scoring/squallRisk";
import {
  buildConditionsSummary,
  formatTempRangeC,
  weatherCodeLabel,
} from "@/lib/transforms/conditionsTransform";
import { buildGeoEffectsBullets } from "@/lib/transforms/geoEffectsTransform";

const OFFSHORE_POINT_IDS = new Set([
  "north",
  "east",
  "south",
  "ne",
  "se",
  "nw",
]);

export type BriefingSummary = {
  /** Synoptic-style line from MSL trend */
  synopticPattern: string;
  /** Offshore-sector wind at a few sample times */
  gradientWind: string;
  /** Air temp, SST, sky */
  conditionsLine: string;
  /** Explicit sustained wind envelope */
  twsRangeLine: string;
  overview: string;
  keyShifts: string[];
  riskFlags: string[];
  seaState: string;
  confidence: string;
  /** 0–100 when ensemble loaded */
  agreementScore: number | null;
  geographicFacts: string[];
};

export function generateBriefing(
  forecast: ForecastResponse,
  marine?: MarineResponse | null,
  ensemble?: EnsembleResponse | null,
  delta?: RunDelta | null,
): BriefingSummary {
  const allHours = forecast.points.flatMap((p) => p.hours);
  if (allHours.length === 0) return emptyBriefing();

  const winds = allHours.map((h) => h.windSpeedKn);
  const gusts = allHours.map((h) => h.windGustKn);
  const dirs = allHours.map((h) => h.windDirectionDeg);

  const minWind = Math.min(...winds);
  const maxWind = Math.max(...winds);
  const maxGust = Math.max(...gusts);
  const avgWind = Math.round(winds.reduce((a, b) => a + b, 0) / winds.length);
  const dominantDir = circularMeanDeg(dirs);
  const dirLabel = toCompass16(dominantDir);

  const third = Math.floor(allHours.length / 3) || 1;
  const earlyDirs = allHours.slice(0, third).map((h) => h.windDirectionDeg);
  const lateDirs = allHours.slice(-third).map((h) => h.windDirectionDeg);
  const earlyMean = circularMeanDeg(earlyDirs);
  const lateMean = circularMeanDeg(lateDirs);
  const shift = angleDelta(earlyMean, lateMean);

  const earlyAvg = mean(allHours.slice(0, third).map((h) => h.windSpeedKn));
  const lateAvg = mean(allHours.slice(-third).map((h) => h.windSpeedKn));
  const speedTrend = lateAvg - earlyAvg;

  const squall = scoreSquallRisk(allHours);

  const buildOrFade =
    Math.abs(speedTrend) > 2
      ? speedTrend > 0
        ? "freshening later in the period"
        : "easing later in the period"
      : "holding fairly steady through the period";

  const overview = `Predominantly ${dirLabel} ${minWind.toFixed(0)}-${maxWind.toFixed(0)} kt (avg ${avgWind}), ${buildOrFade}, with gusts to ${maxGust.toFixed(0)} kt.`;

  const twsRangeLine = `TWS envelope for the window: ${minWind.toFixed(0)}–${maxWind.toFixed(0)} kt sustained, gusts to ${maxGust.toFixed(0)} kt.`;

  const synopticPattern = buildSynopticPattern(allHours);
  const gradientWind = buildGradientWindLine(forecast);
  const cond = buildConditionsSummary(forecast, marine ?? null);
  const conditionsLine = buildConditionsOneLiner(cond, allHours);
  const geographicFacts = buildGeoEffectsBullets(forecast);

  const keyShifts: string[] = [];

  if (delta && delta.summary && !delta.summary.includes("No delta")) {
    keyShifts.push(`Compared with the prior run: ${delta.summary}`);
  }

  if (Math.abs(shift) > 8) {
    const shiftWord = shift > 0 ? "veering" : "backing";
    keyShifts.push(
      `Direction trends ${shiftWord} about ${Math.abs(shift).toFixed(0)}°, from ${toCompass16(earlyMean)} early to ${toCompass16(lateMean)} later.`,
    );
  }
  if (Math.abs(speedTrend) > 2) {
    keyShifts.push(
      `Wind speed ${speedTrend > 0 ? "freshens" : "eases"} by about ${Math.abs(speedTrend).toFixed(0)} kt through the window.`,
    );
  }
  if (keyShifts.length === 0) {
    keyShifts.push("No material wind shift or speed trend is signaled in this window.");
  }

  const riskFlags: string[] = [];
  if (squall === "High") {
    riskFlags.push(
      "Elevated squall risk. Monitor radar closely and be prepared for short-notice reefing.",
    );
  } else if (squall === "Moderate") {
    riskFlags.push(
      "Moderate instability signal. Brief showers and localized gust spikes remain possible.",
    );
  }
  const peakPrecip = Math.max(
    ...allHours.map((h) => h.precipitationProbability ?? h.precipitationMm ?? 0),
  );
  if (peakPrecip > 40) {
    riskFlags.push(`Rain signal peaks near ${peakPrecip.toFixed(0)}% during the window.`);
  }
  if (riskFlags.length === 0) {
    riskFlags.push("No significant convective or precipitation hazards are flagged.");
  }

  let seaState = "No marine guidance loaded for this window.";
  if (marine && marine.points.length > 0) {
    const marineHours = marine.points.flatMap((p) => p.hours);
    if (marineHours.length > 0) {
      const maxWave = Math.max(...marineHours.map((h) => h.waveHeightM));
      const maxSwell = Math.max(...marineHours.map((h) => h.swellHeightM));
      const avgPeriod = mean(marineHours.map((h) => h.swellPeriodS));
      const swellDir = circularMeanDeg(marineHours.map((h) => h.swellDirectionDeg));
      const severity =
        maxWave > 2.0 ? "rough" : maxWave > 1.2 ? "moderate" : "slight to moderate";
      seaState = `Seas ${severity}, with combined heights up to ${maxWave.toFixed(1)} m. Dominant swell ${maxSwell.toFixed(1)} m from the ${toCompass16(swellDir)} at ${avgPeriod.toFixed(0)} s.`;
      const windWaveMax = Math.max(...marineHours.map((h) => h.windWaveHeightM));
      if (windWaveMax > maxSwell) {
        seaState += ` Wind-wave component up to ${windWaveMax.toFixed(1)} m may add short-period chop.`;
      }
    }
  }

  let confidence: string;
  let agreementScore: number | null = null;
  if (ensemble) {
    agreementScore = ensemble.agreementScore;
    const score = ensemble.agreementScore;
    const level = score >= 80 ? "high" : score >= 50 ? "fair" : "low";
    const avgIqr =
      ensemble.hours.length > 0
        ? mean(ensemble.hours.map((h) => h.windP75 - h.windP25))
        : 0;
    confidence = `Ensemble agreement: ${score}/100 (${level} confidence). Average speed spread (P75–P25) ~${avgIqr.toFixed(1)} kt. ${
      score < 50
        ? "Model spread is wide, so exact timing and strength should be treated cautiously."
        : score < 80
          ? "Some uncertainty remains, so updates should be monitored."
          : "Guidance is well clustered and supports the current forecast."
    }`;
  } else {
    confidence = `${forecast.model.toUpperCase()} is the primary guidance. Ensemble agreement: n/a — treat timing and amplitude with added caution.`;
  }

  return {
    synopticPattern,
    gradientWind,
    conditionsLine,
    twsRangeLine,
    overview,
    keyShifts,
    riskFlags,
    seaState,
    confidence,
    agreementScore,
    geographicFacts,
  };
}

function buildSynopticPattern(hours: import("@/lib/types/forecast").AtmosphericHour[]): string {
  const withP = hours.filter(
    (h): h is typeof h & { pressureMslHpa: number } =>
      typeof h.pressureMslHpa === "number" && Number.isFinite(h.pressureMslHpa),
  );
  if (withP.length < 4) {
    return "Synoptic: sea-level pressure trend unavailable or sparse in this pull.";
  }
  const sorted = [...withP].sort(
    (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
  );
  const n = sorted.length;
  const q = Math.max(1, Math.floor(n / 4));
  const early = mean(sorted.slice(0, q).map((h) => h.pressureMslHpa));
  const late = mean(sorted.slice(-q).map((h) => h.pressureMslHpa));
  const delta = late - early;
  const meanP = mean(sorted.map((h) => h.pressureMslHpa));
  let trend: string;
  if (delta > 1.2) trend = "rising pressure trend";
  else if (delta < -1.2) trend = "falling pressure trend";
  else trend = "near-steady pressure";

  return `Synoptic: mean MSL ~${meanP.toFixed(0)} hPa with a ${trend} through the window (Δ ~${delta >= 0 ? "+" : ""}${delta.toFixed(1)} hPa early→late).`;
}

function buildGradientWindLine(forecast: ForecastResponse): string {
  const offshore = forecast.points.filter((p) => OFFSHORE_POINT_IDS.has(p.point.id));
  if (offshore.length === 0) {
    return "Gradient wind (offshore sectors): no offshore reference points in this configuration.";
  }
  const timelines = offshore.map((p) => p.hours).filter((h) => h.length > 0);
  if (timelines.length === 0) {
    return "Gradient wind (offshore sectors): no hourly data.";
  }
  const len = Math.min(...timelines.map((t) => t.length));
  const idxs = [0, Math.floor(len / 3), Math.floor((2 * len) / 3), len - 1].filter(
    (v, i, a) => a.indexOf(v) === i,
  );
  const parts: string[] = [];
  for (const i of idxs) {
    const slice = offshore
      .map((p) => p.hours[i])
      .filter(Boolean) as import("@/lib/types/forecast").AtmosphericHour[];
    if (slice.length === 0) continue;
    const spd = mean(slice.map((h) => h.windSpeedKn));
    const dir = circularMeanDeg(slice.map((h) => h.windDirectionDeg));
    const t = slice[0]!.time;
    const timeShort = formatBriefTime(t);
    parts.push(`${timeShort} ${Math.round(dir)}° ${Math.round(spd)} kt`);
  }
  return `Gradient wind (offshore mean): ${parts.join(" | ")}.`;
}

function formatBriefTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Puerto_Rico",
      weekday: "short",
      hour: "numeric",
      hour12: false,
    }).format(d);
  } catch {
    return iso;
  }
}

function buildConditionsOneLiner(
  cond: ReturnType<typeof buildConditionsSummary>,
  hours: import("@/lib/types/forecast").AtmosphericHour[],
): string {
  const air = formatTempRangeC(cond.airTempMinC, cond.airTempMaxC);
  const sst =
    cond.sstMinC != null && cond.sstMaxC != null
      ? `${cond.sstMinC.toFixed(0)}–${cond.sstMaxC.toFixed(0)}°C SST`
      : cond.sstMinC != null || cond.sstMaxC != null
        ? `${(cond.sstMinC ?? cond.sstMaxC)!.toFixed(0)}°C SST`
        : "SST n/a";
  const codes = hours
    .map((h) => h.weatherCode)
    .filter((c): c is number => typeof c === "number");
  const peakCode =
    codes.length > 0 ? codes.reduce((a, b) => Math.max(a, b), codes[0]!) : undefined;
  const sky = weatherCodeLabel(peakCode);
  return `Air ${air}, ${sst}. Sky: ${sky}.`;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function emptyBriefing(): BriefingSummary {
  return {
    synopticPattern: "No data.",
    gradientWind: "No data.",
    conditionsLine: "No data.",
    twsRangeLine: "No data.",
    overview: "No forecast data available for briefing.",
    keyShifts: [],
    riskFlags: [],
    seaState: "No data.",
    confidence: "No data.",
    agreementScore: null,
    geographicFacts: [],
  };
}
