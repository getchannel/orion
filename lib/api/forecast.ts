import {
  ECMWF_BASE,
  FORECAST_BASE,
  GFS_BASE,
  ICON_BASE,
  fetchJson,
  throttledMap,
} from "@/lib/api/openMeteo";
import type { ForecastPoint } from "@/lib/types/common";
import type {
  AtmosphericHour,
  ForecastModel,
  ForecastResponse,
  ForecastWindow,
} from "@/lib/types/forecast";

type GetForecastForPointsArgs = {
  points: ForecastPoint[];
  model: ForecastModel;
  window: ForecastWindow;
};

type OpenMeteoHourly = {
  time: string[];
  wind_speed_10m?: Array<number | null>;
  wind_direction_10m?: Array<number | null>;
  wind_gusts_10m?: Array<number | null>;
  precipitation_probability?: Array<number | null>;
  precipitation?: Array<number | null>;
  showers?: Array<number | null>;
  weather_code?: Array<number | null>;
  cape?: Array<number | null>;
  visibility?: Array<number | null>;
  pressure_msl?: Array<number | null>;
  temperature_2m?: Array<number | null>;
  cloud_cover?: Array<number | null>;
};

type OpenMeteoForecastResponse = {
  hourly: OpenMeteoHourly;
};

const COMMON_FIELDS = [
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "pressure_msl",
  "weather_code",
  "temperature_2m",
  "cloud_cover",
];

const MODEL_FIELDS: Record<ForecastModel, string[]> = {
  best: [
    ...COMMON_FIELDS,
    "precipitation_probability",
    "showers",
    "cape",
    "visibility",
  ],
  gfs: [
    ...COMMON_FIELDS,
    "precipitation_probability",
    "showers",
    "cape",
    "visibility",
  ],
  ecmwf: [
    ...COMMON_FIELDS,
    "precipitation",
    "showers",
    "cape",
    "visibility",
  ],
  icon: [
    ...COMMON_FIELDS,
    "precipitation_probability",
    "showers",
    "cape",
    "visibility",
  ],
};

const TIMEZONE = "America/Puerto_Rico";

const MODEL_ENDPOINTS: Record<ForecastModel, string> = {
  best: FORECAST_BASE,
  gfs: GFS_BASE,
  ecmwf: ECMWF_BASE,
  icon: ICON_BASE,
};

export async function getForecastForPoints({
  points,
  model,
  window,
}: GetForecastForPointsArgs): Promise<ForecastResponse> {
  const endpoint = MODEL_ENDPOINTS[model];
  const fields = MODEL_FIELDS[model];

  const pointForecasts = await throttledMap(points, async (point) => {
    const url = buildForecastUrl(point, endpoint, fields);
    const response = await fetchJson<OpenMeteoForecastResponse>(url);

    return {
      point,
      hours: sliceForecastWindow(toAtmosphericHours(response.hourly), window),
    };
  });

  return {
    model,
    window,
    generatedAt: new Date().toISOString(),
    points: pointForecasts,
  };
}

function buildForecastUrl(
  point: ForecastPoint,
  endpoint: string,
  fields: string[],
): string {
  const url = new URL(endpoint);

  url.searchParams.set("latitude", point.latitude.toString());
  url.searchParams.set("longitude", point.longitude.toString());
  url.searchParams.set("hourly", fields.join(","));
  url.searchParams.set("wind_speed_unit", "kn");
  url.searchParams.set("timezone", TIMEZONE);
  url.searchParams.set("forecast_days", "7");

  return url.toString();
}

function toAtmosphericHours(hourly: OpenMeteoHourly): AtmosphericHour[] {
  return hourly.time.map((time, i) => ({
    time,
    windSpeedKn: numOr(hourly.wind_speed_10m?.[i], 0),
    windDirectionDeg: numOr(hourly.wind_direction_10m?.[i], 0),
    windGustKn: numOr(hourly.wind_gusts_10m?.[i], 0),
    temperatureF: numOrUndef(hourly.temperature_2m?.[i]),
    cloudCoverPct: numOrUndef(hourly.cloud_cover?.[i]),
    precipitationProbability:
      numOrUndef(hourly.precipitation_probability?.[i]),
    precipitationMm: numOrUndef(hourly.precipitation?.[i]),
    showersMm: numOrUndef(hourly.showers?.[i]),
    weatherCode: numOrUndef(hourly.weather_code?.[i]),
    cape: numOrUndef(hourly.cape?.[i]),
    visibilityM: numOrUndef(hourly.visibility?.[i]),
    pressureMslHpa: numOrUndef(hourly.pressure_msl?.[i]),
  }));
}

function sliceForecastWindow(
  hours: AtmosphericHour[],
  window: ForecastWindow,
): AtmosphericHour[] {
  if (hours.length === 0) return [];

  const nowHour = getCurrentHourOffset();

  switch (window) {
    case "next6h":
      return hours.slice(nowHour, nowHour + 6);
    case "today":
      return hours.slice(0, 24);
    case "tomorrow":
      return hours.slice(24, 48);
    case "regatta":
      return hours.slice(0, 96);
    case "7d":
      return hours;
  }
}

/**
 * Returns the hour-of-day (0-23) in the St. Barths timezone.
 * Used to offset "next6h" into the correct position within
 * a forecast array that starts at midnight local.
 */
function getCurrentHourOffset(): number {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    hour: "numeric",
    hour12: false,
  }).format(new Date());
  return parseInt(formatted, 10) || 0;
}

function numOr(v: number | null | undefined, fallback: number): number {
  return typeof v === "number" ? v : fallback;
}

function numOrUndef(v: number | null | undefined): number | undefined {
  return typeof v === "number" ? v : undefined;
}
