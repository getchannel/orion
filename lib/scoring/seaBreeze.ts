import type { AtmosphericHour } from "@/lib/types/forecast";
import { angleDelta } from "@/lib/utils/wind";

export type SeaBreezeRegime =
  | "trade_dominant"
  | "thermal_filling"
  | "thermal_shift"
  | "suppressed"
  | "uncertain";

export type SeaBreezePrediction = {
  regime: SeaBreezeRegime;
  onsetLocalHour: number | null;
  peakLocalHour: number | null;
  expectedDirShiftDeg: number;
  sstC: number | null;
  airTempMaxC: number | null;
  landSeaDiffC: number | null;
  confidence: "high" | "medium" | "low";
  note: string;
};

type SeaBreezeInput = {
  morningHours: AtmosphericHour[];
  afternoonHours: AtmosphericHour[];
  sstC: number | null;
};

/**
 * Classify the sea breeze / thermal regime for a St. Barths race day.
 *
 * St. Barths sits in the NE trade wind belt. "Sea breeze" here means thermal
 * reinforcement or directional shift from daytime island heating, not a classic
 * coast-perpendicular onset as seen in temperate climates.
 *
 * Classification follows Phil Watts / Dave Perry four-regime model adapted for
 * the Caribbean trade wind context.
 */
export function predictSeaBreeze(input: SeaBreezeInput): SeaBreezePrediction {
  const { morningHours, afternoonHours, sstC } = input;

  if (morningHours.length === 0) {
    return noDataResult();
  }

  const morningDir = circularMean(morningHours.map((h) => h.windDirectionDeg));
  const morningSpeed =
    morningHours.reduce((a, h) => a + h.windSpeedKn, 0) / morningHours.length;
  const morningCloud =
    morningHours.reduce((a, h) => a + (h.cloudCoverPct ?? 50), 0) /
    morningHours.length;

  const tempValues = morningHours
    .map((h) => h.temperatureF)
    .filter((v): v is number => typeof v === "number");
  const airTempMaxF =
    afternoonHours.length > 0
      ? Math.max(
          ...afternoonHours
            .map((h) => h.temperatureF)
            .filter((v): v is number => typeof v === "number"),
        )
      : tempValues.length > 0
        ? Math.max(...tempValues)
        : null;

  const airTempMaxC = airTempMaxF != null ? (airTempMaxF - 32) * (5 / 9) : null;
  const landSeaDiffC =
    airTempMaxC != null && sstC != null ? airTempMaxC - sstC : null;

  const isTradeWind = morningDir > 30 && morningDir < 120;
  const isOffshore = morningDir > 180 && morningDir < 360;
  const isStrongSynoptic = morningSpeed > 15;
  const isHeavilyOvercast = morningCloud > 80;

  const thermalDiff = landSeaDiffC ?? 4;

  let regime: SeaBreezeRegime;
  let onsetLocalHour: number | null = null;
  let peakLocalHour: number | null = null;
  let expectedDirShiftDeg = 0;
  let confidence: "high" | "medium" | "low" = "medium";
  let note = "";

  if (isStrongSynoptic) {
    regime = "trade_dominant";
    note = `Synoptic flow at ${morningSpeed.toFixed(0)} kn dominates — thermal effects suppressed. Wind direction locked to model forecast, minimal afternoon shift.`;
    confidence = "high";
  } else if (isHeavilyOvercast) {
    regime = "suppressed";
    note = `Heavy cloud cover (${Math.round(morningCloud)}%) limits surface heating — sea breeze onset unlikely. Watch for clearing windows.`;
    confidence = "medium";
  } else if (isTradeWind && thermalDiff >= 5) {
    regime = "thermal_filling";
    onsetLocalHour = 13;
    peakLocalHour = 15;
    const afDirs = afternoonHours.map((h) => h.windDirectionDeg);
    if (afDirs.length > 0) {
      const afMean = circularMean(afDirs);
      expectedDirShiftDeg = Math.round(angleDelta(morningDir, afMean));
    } else {
      expectedDirShiftDeg = -5;
    }
    note = `Trade wind reinforcement expected early afternoon (~${onsetLocalHour}:00 LT). Land-sea differential ~${thermalDiff.toFixed(1)}°C drives a ${Math.abs(expectedDirShiftDeg)}° ${expectedDirShiftDeg < 0 ? "left (backing)" : "right (veering)"} shift. Watch for velocity building 13-16 LT.`;
    confidence = thermalDiff >= 7 ? "high" : "medium";
  } else if (isOffshore && thermalDiff >= 5) {
    regime = "thermal_shift";
    onsetLocalHour = 12;
    peakLocalHour = 14;
    expectedDirShiftDeg = -30;
    note = `Morning offshore flow + heating differential ${thermalDiff.toFixed(1)}°C → classic sea breeze onset around ${onsetLocalHour}:00 LT. Expect backing ~30° as thermal fills. Boat on port after onset.`;
    confidence = "medium";
  } else {
    regime = "uncertain";
    note = `Mixed conditions — thermal onset uncertain. Monitor cloud buildup and pressure. If land temp exceeds SST by 5°C+ before noon, expect afternoon filling.`;
    confidence = "low";
  }

  return {
    regime,
    onsetLocalHour,
    peakLocalHour,
    expectedDirShiftDeg,
    sstC,
    airTempMaxC,
    landSeaDiffC,
    confidence,
    note,
  };
}

/**
 * Extract morning (06-10 LT) and afternoon (12-17 LT) hours from a forecast.
 * Assumes the hours array starts at midnight local time.
 */
export function splitDayPhases(hours: AtmosphericHour[]): {
  morning: AtmosphericHour[];
  afternoon: AtmosphericHour[];
} {
  const morning = hours.filter((h) => {
    const hr = extractLocalHour(h.time);
    return hr >= 6 && hr < 10;
  });
  const afternoon = hours.filter((h) => {
    const hr = extractLocalHour(h.time);
    return hr >= 12 && hr < 17;
  });
  return { morning, afternoon };
}

function extractLocalHour(timeStr: string): number {
  const tPart = timeStr.includes("T") ? timeStr.split("T")[1] : timeStr.slice(11);
  return parseInt(tPart.slice(0, 2), 10) || 0;
}

function circularMean(dirs: number[]): number {
  if (dirs.length === 0) return 0;
  let x = 0;
  let y = 0;
  for (const d of dirs) {
    x += Math.cos((d * Math.PI) / 180);
    y += Math.sin((d * Math.PI) / 180);
  }
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function noDataResult(): SeaBreezePrediction {
  return {
    regime: "uncertain",
    onsetLocalHour: null,
    peakLocalHour: null,
    expectedDirShiftDeg: 0,
    sstC: null,
    airTempMaxC: null,
    landSeaDiffC: null,
    confidence: "low",
    note: "No morning forecast data available for sea breeze classification.",
  };
}
