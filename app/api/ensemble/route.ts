import { NextRequest, NextResponse } from "next/server";

import { getEnsembleForPoint } from "@/lib/api/ensemble";
import { ST_BARTHS_POINTS } from "@/lib/config/points";
import type { ForecastWindow } from "@/lib/types/forecast";

const ALLOWED_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];

// Use Gustavia as the reference point for ensemble — one point to avoid rate limits
const REFERENCE_POINT = ST_BARTHS_POINTS.find((p) => p.id === "gustavia")!;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const window = coerceWindow(searchParams.get("window"));

  try {
    const data = await getEnsembleForPoint(REFERENCE_POINT, window);
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown ensemble error";
    return NextResponse.json(
      { error: "Unable to load ensemble data", detail: message },
      { status: 500 },
    );
  }
}

function coerceWindow(value: string | null): ForecastWindow {
  return ALLOWED_WINDOWS.includes(value as ForecastWindow)
    ? (value as ForecastWindow)
    : "today";
}
