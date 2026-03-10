import { NextResponse } from "next/server";
import { getTidalData, GUSTAVIA_STATION_ID } from "@/lib/api/noaaCOOPS";

export const revalidate = 1800;

export async function GET() {
  try {
    const data = await getTidalData(GUSTAVIA_STATION_ID);
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown tidal error";
    return NextResponse.json(
      { error: "Unable to load tidal data", detail: message },
      { status: 500 },
    );
  }
}
