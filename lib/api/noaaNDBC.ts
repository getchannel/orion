import type { ObservationsResponse, WindObservation } from "@/lib/types/tidal";

/**
 * Real-time wind observation sources near St. Barths.
 *
 * NDBC 41040: NE Caribbean deep water buoy (~200nm N of St. Barths).
 *   Good for offshore synoptic validation.
 *
 * TFFJ: Gustaf III Airport, St. Jean, St. Barths.
 *   On-island METAR — the closest real-time wind to the race area.
 *   Accessed via Aviation Weather Center API (FAA/NOAA).
 */

const NDBC_BUOY_URL = "https://www.ndbc.noaa.gov/data/realtime2/41040.txt";
const AWC_METAR_URL = "https://aviationweather.gov/api/data/metar";

export async function getWindObservations(): Promise<ObservationsResponse> {
  const [ndbcResult, metarResult] = await Promise.allSettled([
    fetchNDBC(),
    fetchTFFJMetar(),
  ]);

  const stations: WindObservation[] = [];

  if (ndbcResult.status === "fulfilled" && ndbcResult.value) {
    stations.push(ndbcResult.value);
  }
  if (metarResult.status === "fulfilled" && metarResult.value) {
    stations.push(metarResult.value);
  }

  return {
    generatedAt: new Date().toISOString(),
    stations,
  };
}

async function fetchNDBC(): Promise<WindObservation | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(NDBC_BUOY_URL, {
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;

    const text = await res.text();
    return parseNDBCText(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function parseNDBCText(text: string): WindObservation | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Skip header lines starting with #
  const dataLines = lines.filter((l) => !l.startsWith("#"));
  if (dataLines.length === 0) return null;

  // Most recent observation is the first data line
  const latest = dataLines[0];
  const parts = latest.split(/\s+/);

  if (parts.length < 8) return null;

  const [yr, mo, dy, hr, mn, wdir, wspd, gst] = parts;
  if (!yr || !wdir || wdir === "MM") return null;

  const windDirDeg = parseInt(wdir, 10);
  const windSpeedMs = parseFloat(wspd);
  const gustMs = gst && gst !== "MM" ? parseFloat(gst) : undefined;

  if (isNaN(windDirDeg) || isNaN(windSpeedMs)) return null;

  const time = `${yr}-${mo.padStart(2, "0")}-${dy.padStart(2, "0")}T${hr.padStart(2, "0")}:${mn.padStart(2, "0")}:00Z`;

  return {
    stationId: "41040",
    stationName: "NDBC 41040 NE Caribbean Buoy",
    time,
    windSpeedKn: msToKn(windSpeedMs),
    windDirectionDeg: windDirDeg,
    windGustKn: gustMs !== undefined && !isNaN(gustMs) ? msToKn(gustMs) : undefined,
    source: "ndbc",
  };
}

async function fetchTFFJMetar(): Promise<WindObservation | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const url = new URL(AWC_METAR_URL);
    url.searchParams.set("ids", "TFFJ");
    url.searchParams.set("format", "json");
    url.searchParams.set("hours", "2");

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      next: { revalidate: 300 },
    });

    if (!res.ok) return null;

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const latest = data[0];
    const wspd = typeof latest.wspd === "number" ? latest.wspd : null;
    const wdir = typeof latest.wdir === "number" ? latest.wdir : null;
    const wgst = typeof latest.wgst === "number" ? latest.wgst : undefined;
    const altim = typeof latest.altim === "number" ? latest.altim : undefined;
    const temp = typeof latest.temp === "number" ? latest.temp : undefined;
    const reportTime: string = latest.reportTime ?? latest.obsTime ?? new Date().toISOString();

    if (wspd === null || wdir === null) return null;

    return {
      stationId: "TFFJ",
      stationName: "St. Jean Airport (TFFJ)",
      time: reportTime,
      windSpeedKn: wspd,
      windDirectionDeg: wdir,
      windGustKn: wgst,
      pressureMslHpa: altim,
      tempC: temp,
      source: "asos",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function msToKn(ms: number): number {
  return Math.round(ms * 1.944 * 10) / 10;
}
