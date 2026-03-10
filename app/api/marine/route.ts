import { NextRequest, NextResponse } from "next/server";

export const revalidate = 300;

import { getMarineForPoints } from "@/lib/api/marine";
import { ST_BARTHS_POINTS } from "@/lib/config/points";
import type { ForecastWindow } from "@/lib/types/forecast";

const ALLOWED_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const window = coerceWindow(searchParams.get("window"));

  try {
    const data = await getMarineForPoints(ST_BARTHS_POINTS, window);
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown marine error";
    return NextResponse.json(
      { error: "Unable to load marine data", detail: message },
      { status: 500 },
    );
  }
}

function coerceWindow(value: string | null): ForecastWindow {
  return ALLOWED_WINDOWS.includes(value as ForecastWindow)
    ? (value as ForecastWindow)
    : "today";
}
