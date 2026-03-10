import { GFS_BASE, fetchJson, throttledMap } from "@/lib/api/openMeteo";
import { generateGridPoints } from "@/lib/config/boundingBox";
import type { ForecastWindow } from "@/lib/types/forecast";

export type WindGridPoint = {
  lat: number;
  lon: number;
  speed: number;
  direction: number;
};

export type WindGridSnapshot = {
  time: string;
  points: WindGridPoint[];
};

type OpenMeteoHourly = {
  time: string[];
  wind_speed_10m: (number | null)[];
  wind_direction_10m: (number | null)[];
};

type OpenMeteoWindResponse = {
  hourly: OpenMeteoHourly;
};

const GRID_POINTS = generateGridPoints();

function getHourSlice(window: ForecastWindow): { start: number; end: number } {
  switch (window) {
    case "next6h":
      return { start: 0, end: 6 };
    case "today":
      return { start: 0, end: 24 };
    case "tomorrow":
      return { start: 24, end: 48 };
    case "regatta":
      return { start: 0, end: 96 };
    case "7d":
      return { start: 0, end: 168 };
  }
}

export async function getWindGrid(
  window: ForecastWindow,
): Promise<WindGridSnapshot[]> {
  const gridResults = await throttledMap(
    GRID_POINTS,
    async (pt) => {
      const url = new URL(GFS_BASE);
      url.searchParams.set("latitude", pt.latitude.toString());
      url.searchParams.set("longitude", pt.longitude.toString());
      url.searchParams.set("hourly", "wind_speed_10m,wind_direction_10m");
      url.searchParams.set("wind_speed_unit", "kn");
      url.searchParams.set("timezone", "America/Puerto_Rico");
      url.searchParams.set("forecast_days", "7");
      return fetchJson<OpenMeteoWindResponse>(url.toString());
    },
    5,
  );

  const { start, end } = getHourSlice(window);
  const times = gridResults[0].hourly.time.slice(start, end);

  return times.map((time, i) => ({
    time,
    points: gridResults.map((result, pointIdx) => ({
      lat: GRID_POINTS[pointIdx].latitude,
      lon: GRID_POINTS[pointIdx].longitude,
      speed: result.hourly.wind_speed_10m[start + i] ?? 0,
      direction: result.hourly.wind_direction_10m[start + i] ?? 0,
    })),
  }));
}
