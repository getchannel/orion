import { NextResponse } from "next/server";
import { getWindObservations } from "@/lib/api/noaaNDBC";

export const revalidate = 300;

export async function GET() {
  try {
    const data = await getWindObservations();
    return NextResponse.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown observations error";
    return NextResponse.json(
      { error: "Unable to load observations", detail: message },
      { status: 500 },
    );
  }
}
