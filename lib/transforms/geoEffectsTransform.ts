import type { ForecastResponse } from "@/lib/types/forecast";
import { circularMeanDeg, toCompass16, angleDelta } from "@/lib/utils/wind";

/**
 * St. Barths–specific geographic notes for race planning.
 * Uses wind direction sectors and cross-point speed variance as a weak lee signal.
 */

const OFFSHORE_IDS = new Set(["north", "east", "south", "ne", "se", "nw"]);
const LEE_CANDIDATES = new Set(["west", "gustavia"]);

export function buildGeoEffectsBullets(forecast: ForecastResponse): string[] {
  const points = forecast.points;
  if (points.length === 0) return [];

  const allHours = points.flatMap((p) => p.hours);
  if (allHours.length === 0) return [];

  const meanDir = circularMeanDeg(allHours.map((h) => h.windDirectionDeg));
  const meanSpeed =
    allHours.reduce((s, h) => s + h.windSpeedKn, 0) / allHours.length;
  const compass = toCompass16(meanDir);

  const byIdSpeed = new Map<string, number>();
  for (const p of points) {
    if (p.hours.length === 0) continue;
    const avg =
      p.hours.reduce((s, h) => s + h.windSpeedKn, 0) / p.hours.length;
    byIdSpeed.set(p.point.id, avg);
  }

  const offshoreSpeeds = [...OFFSHORE_IDS]
    .map((id) => byIdSpeed.get(id))
    .filter((v): v is number => v != null);
  const leeSpeeds = [...LEE_CANDIDATES]
    .map((id) => byIdSpeed.get(id))
    .filter((v): v is number => v != null);

  const bullets: string[] = [];

  bullets.push(
    `Prevailing gradient ~${compass} (${Math.round(meanDir)}°) at ~${meanSpeed.toFixed(0)} kt across the model points.`,
  );

  const sectorNote = sectorNarrative(meanDir);
  if (sectorNote) bullets.push(sectorNote);

  if (offshoreSpeeds.length && leeSpeeds.length) {
    const offAvg =
      offshoreSpeeds.reduce((a, b) => a + b, 0) / offshoreSpeeds.length;
    const leeAvg = leeSpeeds.reduce((a, b) => a + b, 0) / leeSpeeds.length;
    if (offAvg - leeAvg > 3) {
      bullets.push(
        `Cross-point spread hints at lee/shadow: offshore sectors average ~${offAvg.toFixed(0)} kt vs leeward/western nodes ~${leeAvg.toFixed(0)} kt — expect softer air in western Gustavia approaches.`,
      );
    }
  }

  bullets.push(
    "Islands channel trades: expect funneling in passages and headers around headlands; treat grid numbers as guidance, not course-side truth.",
  );

  return bullets;
}

function circDistDeg(a: number, b: number): number {
  return Math.abs(angleDelta(a, b));
}

/** Rough synoptic sector narrative for St. Barths (NE trades vs W swell / wrap). */
function sectorNarrative(meanDirDeg: number): string | null {
  const candidates: { at: number; text: string }[] = [
    {
      at: 90,
      text: "Easterly trades favor acceleration along northern coasts and more velocity in offshore sectors north/east of the island.",
    },
    {
      at: 135,
      text: "ESE flow often bends around Île Fourchue and the northern shore — watch for lifts toward the east side of the race track.",
    },
    {
      at: 180,
      text: "Southerly component increases shadowing on the lee of elevated terrain; west-side approaches may see the largest velocity deficits.",
    },
    {
      at: 270,
      text: "Westerly component is atypical for trades — expect wrap and patchy velocity in bays; verify against live buoys.",
    },
    {
      at: 0,
      text: "Northerly component can enhance down-island drainage gusts; keep a buffer on gust forecasts near headlands.",
    },
  ];

  let best = candidates[0]!;
  let bestD = circDistDeg(meanDirDeg, best.at);
  for (let i = 1; i < candidates.length; i++) {
    const c = candidates[i]!;
    const d = circDistDeg(meanDirDeg, c.at);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (bestD > 50) return null;
  return best.text;
}
