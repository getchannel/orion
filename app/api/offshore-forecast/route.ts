import { NextResponse } from "next/server";
import { getOffshoreZoneForecast } from "@/lib/api/nhcOffshore";

export const revalidate = 3600;

export async function GET() {
  try {
    const data = await getOffshoreZoneForecast();
    if (!data) {
      return NextResponse.json(
        { error: "Unable to parse offshore forecast" },
        { status: 502 },
      );
    }
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown offshore forecast error";
    return NextResponse.json(
      { error: "Unable to load offshore forecast", detail: message },
      { status: 500 },
    );
  }
}
