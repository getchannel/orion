import { NextRequest, NextResponse } from "next/server";

import {
  FORECAST_BASE,
  GFS_BASE,
  ECMWF_BASE,
  ICON_BASE,
  fetchJson,
} from "@/lib/api/openMeteo";
import { ST_BARTHS_POINTS } from "@/lib/config/points";
import type { ForecastWindow } from "@/lib/types/forecast";

export const revalidate = 300;

const REFERENCE_POINT = ST_BARTHS_POINTS.find((p) => p.id === "gustavia")!;

const TIMEZONE = "America/Puerto_Rico";
const WIND_FIELDS = "wind_speed_10m,wind_direction_10m,wind_gusts_10m";

const ALLOWED_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];

type HourlyPayload = {
  time: string[];
  wind_direction_10m?: Array<number | null>;
};

type ModelComparisonHour = {
  time: string;
  best_wind_dir?: number;
  gfs_wind_dir?: number;
  ecmwf_wind_dir?: number;
  icon_wind_dir?: number;
  spreadDeg?: number;
};

function buildUrl(base: string): string {
  const url = new URL(base);
  url.searchParams.set("latitude", REFERENCE_POINT.latitude.toString());
  url.searchParams.set("longitude", REFERENCE_POINT.longitude.toString());
  url.searchParams.set("hourly", WIND_FIELDS);
  url.searchParams.set("wind_speed_unit", "kn");
  url.searchParams.set("timezone", TIMEZONE);
  url.searchParams.set("forecast_days", "7");
  return url.toString();
}

function sliceWindow(hours: ModelComparisonHour[], window: ForecastWindow): ModelComparisonHour[] {
  if (hours.length === 0) return [];

  const nowHour = parseInt(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIMEZONE,
      hour: "numeric",
      hour12: false,
    }).format(new Date()),
    10,
  ) || 0;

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

function circularSpread(dirs: number[]): number {
  if (dirs.length < 2) return 0;
  const rads = dirs.map((d) => (d * Math.PI) / 180);
  const sinSum = rads.reduce((s, r) => s + Math.sin(r), 0);
  const cosSum = rads.reduce((s, r) => s + Math.cos(r), 0);
  const R = Math.sqrt(sinSum ** 2 + cosSum ** 2) / dirs.length;
  const variance = -2 * Math.log(Math.max(R, 1e-9));
  return Math.sqrt(variance) * (180 / Math.PI);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const window = coerceWindow(searchParams.get("window"));

  try {
    const [best, gfs, ecmwf, icon] = await Promise.all([
      fetchJson<{ hourly: HourlyPayload }>(buildUrl(FORECAST_BASE)),
      fetchJson<{ hourly: HourlyPayload }>(buildUrl(GFS_BASE)),
      fetchJson<{ hourly: HourlyPayload }>(buildUrl(ECMWF_BASE)),
      fetchJson<{ hourly: HourlyPayload }>(buildUrl(ICON_BASE)),
    ]);

    const times = best.hourly.time;
    const allHours: ModelComparisonHour[] = times.map((time, i) => {
      const b = best.hourly.wind_direction_10m?.[i] ?? undefined;
      const g = gfs.hourly.wind_direction_10m?.[i] ?? undefined;
      const e = ecmwf.hourly.wind_direction_10m?.[i] ?? undefined;
      const ic = icon.hourly.wind_direction_10m?.[i] ?? undefined;

      const available = [b, g, e, ic].filter((v): v is number => v != null);
      const spreadDeg = circularSpread(available);

      return {
        time,
        best_wind_dir: b,
        gfs_wind_dir: g,
        ecmwf_wind_dir: e,
        icon_wind_dir: ic,
        spreadDeg,
      };
    });

    const hours = sliceWindow(allHours, window);

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      hours,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown model-comparison error";
    return NextResponse.json(
      { error: "Unable to load model comparison data", detail: message },
      { status: 500 },
    );
  }
}

function coerceWindow(value: string | null): ForecastWindow {
  return ALLOWED_WINDOWS.includes(value as ForecastWindow)
    ? (value as ForecastWindow)
    : "today";
}
