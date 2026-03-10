import { NextRequest, NextResponse } from "next/server";
import { getHireswForecast } from "@/lib/api/hiresw";
import { ST_BARTHS_POINTS } from "@/lib/config/points";
import type { ForecastWindow } from "@/lib/types/forecast";

export const revalidate = 3600;

const GUSTAVIA = ST_BARTHS_POINTS.find((p) => p.id === "gustavia")!;
const ALLOWED_WINDOWS: ForecastWindow[] = ["next6h", "today", "tomorrow", "regatta", "7d"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const window = coerceWindow(searchParams.get("window"));

  try {
    const data = await getHireswForecast(
      GUSTAVIA.latitude,
      GUSTAVIA.longitude,
      window,
    );
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown HIRESW error";
    return NextResponse.json(
      { error: "Unable to load HIRESW data", detail: message },
      { status: 500 },
    );
  }
}

function coerceWindow(value: string | null): ForecastWindow {
  return ALLOWED_WINDOWS.includes(value as ForecastWindow)
    ? (value as ForecastWindow)
    : "today";
}
