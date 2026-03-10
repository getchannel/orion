import { NextRequest, NextResponse } from "next/server";

import { getForecastForPoints } from "@/lib/api/forecast";
import { ST_BARTHS_POINTS } from "@/lib/config/points";
import type { ForecastModel, ForecastWindow } from "@/lib/types/forecast";

export const revalidate = 300;

const ALLOWED_MODELS: ForecastModel[] = ["best", "gfs", "ecmwf", "icon"];
const ALLOWED_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const model = coerceModel(searchParams.get("model"));
  const window = coerceWindow(searchParams.get("window"));
  const requestedPointIds = searchParams.get("points")?.split(",").filter(Boolean);

  const points =
    requestedPointIds && requestedPointIds.length > 0
      ? ST_BARTHS_POINTS.filter((point) => requestedPointIds.includes(point.id))
      : ST_BARTHS_POINTS;

  try {
    const data = await getForecastForPoints({ points, model, window });
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown forecast error";

    return NextResponse.json(
      { error: "Unable to load forecast data", detail: message },
      { status: 500 },
    );
  }
}

function coerceModel(value: string | null): ForecastModel {
  return ALLOWED_MODELS.includes(value as ForecastModel)
    ? (value as ForecastModel)
    : "best";
}

function coerceWindow(value: string | null): ForecastWindow {
  return ALLOWED_WINDOWS.includes(value as ForecastWindow)
    ? (value as ForecastWindow)
    : "today";
}
