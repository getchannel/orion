import { NextResponse } from "next/server";
import { getWindGrid } from "@/lib/api/windGrid";
import type { ForecastWindow } from "@/lib/types/forecast";

const VALID_WINDOWS: ForecastWindow[] = [
  "next6h",
  "today",
  "tomorrow",
  "regatta",
  "7d",
];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const windowParam = searchParams.get("window") ?? "today";
  const window: ForecastWindow = VALID_WINDOWS.includes(
    windowParam as ForecastWindow,
  )
    ? (windowParam as ForecastWindow)
    : "today";

  try {
    const data = await getWindGrid(window);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch wind grid";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
