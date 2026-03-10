import type { TidalResponse, TideExtreme, TidalHeightHour, TidalObservation } from "@/lib/types/tidal";

const COOPS_BASE = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter";

/**
 * Gustavia, St. Barths tide gauge station.
 * Products available: water_level, predictions, wind, air_pressure,
 * air_temperature, water_temperature.
 */
export const GUSTAVIA_STATION_ID = "9761115";
export const GUSTAVIA_STATION_NAME = "Gustavia, St. Barths";

type COOPSPrediction = {
  t: string;
  v: string;
  type?: string;
};

type COOPSWindRecord = {
  t: string;
  s: string;
  d: string;
  g?: string;
  f?: string;
};

type COOPSPressureRecord = {
  t: string;
  v: string;
};

type COOPSPredictionsResponse = {
  predictions?: COOPSPrediction[];
  error?: { message: string };
};

type COOPSWindResponse = {
  data?: COOPSWindRecord[];
  error?: { message: string };
};

type COOPSPressureResponse = {
  data?: COOPSPressureRecord[];
  error?: { message: string };
};

export async function getTidalData(
  stationId = GUSTAVIA_STATION_ID,
): Promise<TidalResponse> {
  const today = formatDate(new Date());
  const tomorrow = formatDate(addDays(new Date(), 1));

  const [extremesResult, windResult, pressureResult] = await Promise.allSettled([
    fetchCOOPS<COOPSPredictionsResponse>(buildUrl({
      product: "predictions",
      station: stationId,
      begin_date: today,
      end_date: tomorrow,
      interval: "hilo",
      datum: "MLLW",
      units: "metric",
      time_zone: "lst_ldt",
    })),
    fetchCOOPS<COOPSWindResponse>(buildUrl({
      product: "wind",
      station: stationId,
      date: "recent",
      units: "metric",
      time_zone: "lst_ldt",
    })),
    fetchCOOPS<COOPSPressureResponse>(buildUrl({
      product: "air_pressure",
      station: stationId,
      date: "recent",
      units: "metric",
      time_zone: "lst_ldt",
    })),
  ]);

  const extremesData =
    extremesResult.status === "fulfilled" ? extremesResult.value : null;
  const windData = windResult.status === "fulfilled" ? windResult.value : null;
  const pressureData =
    pressureResult.status === "fulfilled" ? pressureResult.value : null;

  const extremes = parseExtremes(extremesData?.predictions ?? []);
  const hourly = interpolateHourly(extremes, today);

  const pressureByTime: Record<string, number> = {};
  for (const r of pressureData?.data ?? []) {
    pressureByTime[r.t] = parseFloat(r.v);
  }

  const observations: TidalObservation[] = (windData?.data ?? [])
    .slice(-12)
    .map((r) => {
      const wspd = parseFloat(r.s);
      const wdir = parseFloat(r.d);
      const wgst = r.g ? parseFloat(r.g) : undefined;
      const pressure = pressureByTime[r.t];
      return {
        time: r.t,
        windSpeedKn: isNaN(wspd) ? undefined : msToKn(wspd),
        windDirectionDeg: isNaN(wdir) ? undefined : wdir,
        windGustKn: wgst && !isNaN(wgst) ? msToKn(wgst) : undefined,
        pressureMslHpa: pressure && !isNaN(pressure) ? pressure : undefined,
      };
    })
    .filter((o) => o.windSpeedKn !== undefined);

  return {
    stationId,
    stationName: GUSTAVIA_STATION_NAME,
    generatedAt: new Date().toISOString(),
    extremes,
    hourly,
    observations,
  };
}

function parseExtremes(preds: COOPSPrediction[]): TideExtreme[] {
  return preds
    .filter((p) => p.type === "H" || p.type === "L")
    .map((p) => ({
      time: p.t,
      heightM: parseFloat(p.v),
      phase: p.type === "H" ? ("high" as const) : ("low" as const),
    }))
    .filter((e) => !isNaN(e.heightM));
}

function interpolateHourly(
  extremes: TideExtreme[],
  startDate: string,
): TidalHeightHour[] {
  if (extremes.length < 2) return [];

  const hours: TidalHeightHour[] = [];
  const isoDate = `${startDate.slice(0, 4)}-${startDate.slice(4, 6)}-${startDate.slice(6, 8)}`;
  const startMs = new Date(isoDate + "T00:00:00").getTime();

  for (let h = 0; h < 48; h++) {
    const t = startMs + h * 3600_000;
    const height = cosineTideAtTime(t, extremes);
    const nextH = cosineTideAtTime(t + 3600_000, extremes);
    hours.push({
      time: new Date(t).toISOString().slice(0, 16),
      heightM: Math.round(height * 100) / 100,
      trend: nextH >= height ? "rising" : "falling",
    });
  }

  return hours;
}

function cosineTideAtTime(tMs: number, extremes: TideExtreme[]): number {
  if (extremes.length === 0) return 0;

  let before: TideExtreme | null = null;
  let after: TideExtreme | null = null;

  for (const e of extremes) {
    const eMs = new Date(e.time).getTime();
    if (eMs <= tMs) before = e;
    else if (!after) after = e;
  }

  if (!before) return extremes[0].heightM;
  if (!after) return extremes[extremes.length - 1].heightM;

  const t0 = new Date(before.time).getTime();
  const t1 = new Date(after.time).getTime();
  const span = t1 - t0;
  if (span === 0) return before.heightM;

  const frac = (tMs - t0) / span;
  const h0 = before.heightM;
  const h1 = after.heightM;
  // Cosine interpolation between extremes
  const cosVal = (1 - Math.cos(frac * Math.PI)) / 2;
  return h0 + (h1 - h0) * cosVal;
}

function buildUrl(params: Record<string, string>): string {
  const url = new URL(COOPS_BASE);
  url.searchParams.set("application", "orion_stbarths");
  url.searchParams.set("format", "json");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url.toString();
}

async function fetchCOOPS<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 1800 },
    });
    if (!res.ok) throw new Error(`CO-OPS ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}

function msToKn(ms: number): number {
  return Math.round(ms * 1.944 * 10) / 10;
}
