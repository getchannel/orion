import type { ForecastResponse } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import type { RunDelta } from "@/lib/transforms/runDeltaTransform";
import { toCompass16, circularMeanDeg, angleDelta } from "@/lib/utils/wind";
import { scoreSquallRisk } from "@/lib/scoring/squallRisk";

export type BriefingSummary = {
  overview: string;
  keyShifts: string[];
  riskFlags: string[];
  seaState: string;
  confidence: string;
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
  if (ensemble) {
    const score = ensemble.agreementScore;
    const level = score >= 80 ? "high" : score >= 50 ? "fair" : "low";
    const avgIqr =
      ensemble.hours.length > 0
        ? mean(ensemble.hours.map((h) => h.windP75 - h.windP25))
        : 0;
    confidence = `Ensemble confidence is ${level} (agreement ${score}/100; average spread ${avgIqr.toFixed(1)} kt). ${
      score < 50
        ? "Model spread is wide, so exact timing and strength should be treated cautiously."
        : score < 80
          ? "Some uncertainty remains, so updates should be monitored."
          : "Guidance is well clustered and supports the current forecast."
    }`;
  } else {
    confidence = `${forecast.model.toUpperCase()} is the primary guidance. Ensemble spread is unavailable, so timing and amplitude details should be treated with added caution.`;
  }

  return { overview, keyShifts, riskFlags, seaState, confidence };
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function emptyBriefing(): BriefingSummary {
  return {
    overview: "No forecast data available for briefing.",
    keyShifts: [],
    riskFlags: [],
    seaState: "No data.",
    confidence: "No data.",
  };
}
