import { MARINE_BASE, fetchJson, throttledMap } from "@/lib/api/openMeteo";
import type { ForecastPoint } from "@/lib/types/common";
import type { ForecastWindow } from "@/lib/types/forecast";
import type { MarineHour, MarineResponse } from "@/lib/types/marine";

const MARINE_FIELDS = [
  "wave_height",
  "wave_direction",
  "wave_period",
  "wind_wave_height",
  "wind_wave_direction",
  "wind_wave_period",
  "swell_wave_height",
  "swell_wave_direction",
  "swell_wave_period",
  "swell_wave_peak_period",
  "ocean_current_velocity",
  "ocean_current_direction",
  "sea_surface_temperature",
].join(",");

const TIMEZONE = "America/Puerto_Rico";

type OpenMeteoMarineHourly = {
  time: string[];
  wave_height?: Array<number | null>;
  wave_direction?: Array<number | null>;
  wave_period?: Array<number | null>;
  wind_wave_height?: Array<number | null>;
  wind_wave_direction?: Array<number | null>;
  wind_wave_period?: Array<number | null>;
  swell_wave_height?: Array<number | null>;
  swell_wave_direction?: Array<number | null>;
  swell_wave_period?: Array<number | null>;
  swell_wave_peak_period?: Array<number | null>;
  ocean_current_velocity?: Array<number | null>;
  ocean_current_direction?: Array<number | null>;
  sea_surface_temperature?: Array<number | null>;
};

type OpenMeteoMarineResponse = {
  hourly: OpenMeteoMarineHourly;
};

export async function getMarineForPoints(
  points: ForecastPoint[],
  window: ForecastWindow,
): Promise<MarineResponse> {
  const pointResults = await throttledMap(points, async (point) => {
    const url = buildMarineUrl(point);
    try {
      const raw = await fetchJson<OpenMeteoMarineResponse>(url);
      return {
        pointId: point.id,
        pointName: point.name,
        hours: sliceMarineWindow(toMarineHours(raw.hourly), window),
      };
    } catch {
      return { pointId: point.id, pointName: point.name, hours: [] };
    }
  });

  return {
    generatedAt: new Date().toISOString(),
    window,
    points: pointResults,
  };
}

function buildMarineUrl(point: ForecastPoint): string {
  const url = new URL(MARINE_BASE);
  url.searchParams.set("latitude", point.latitude.toString());
  url.searchParams.set("longitude", point.longitude.toString());
  url.searchParams.set("hourly", MARINE_FIELDS);
  url.searchParams.set("timezone", TIMEZONE);
  url.searchParams.set("forecast_days", "7");
  return url.toString();
}

function toMarineHours(hourly: OpenMeteoMarineHourly): MarineHour[] {
  return hourly.time.map((time, i) => ({
    time,
    waveHeightM: n(hourly.wave_height?.[i]),
    waveDirectionDeg: n(hourly.wave_direction?.[i]),
    wavePeriodS: n(hourly.wave_period?.[i]),
    windWaveHeightM: n(hourly.wind_wave_height?.[i]),
    windWaveDirectionDeg: n(hourly.wind_wave_direction?.[i]),
    windWavePeriodS: n(hourly.wind_wave_period?.[i]),
    swellHeightM: n(hourly.swell_wave_height?.[i]),
    swellDirectionDeg: n(hourly.swell_wave_direction?.[i]),
    swellPeriodS: n(hourly.swell_wave_peak_period?.[i] ?? hourly.swell_wave_period?.[i]),
    oceanCurrentKn: maybeN(hourly.ocean_current_velocity?.[i]),
    oceanCurrentDirectionDeg: maybeN(hourly.ocean_current_direction?.[i]),
    sstC: maybeN(hourly.sea_surface_temperature?.[i]),
  }));
}

function sliceMarineWindow(hours: MarineHour[], window: ForecastWindow): MarineHour[] {
  if (hours.length === 0) return [];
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
    timeZone: TIMEZONE,
    hour: "numeric",
    hour12: false,
  }).format(new Date());
  return parseInt(formatted, 10) || 0;
}

function n(v: number | null | undefined): number {
  return typeof v === "number" ? v : 0;
}

function maybeN(v: number | null | undefined): number | undefined {
  return typeof v === "number" ? v : undefined;
}
