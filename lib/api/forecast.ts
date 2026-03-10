import { TIME_PRESETS } from "@/lib/config/presets";
import {
  ECMWF_BASE,
  FORECAST_BASE,
  GFS_BASE,
  fetchJson,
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
  showers?: Array<number | null>;
  weather_code?: Array<number | null>;
  cape?: Array<number | null>;
  visibility?: Array<number | null>;
  pressure_msl?: Array<number | null>;
};

type OpenMeteoForecastResponse = {
  hourly: OpenMeteoHourly;
};

const FORECAST_FIELDS = [
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "precipitation_probability",
  "showers",
  "weather_code",
  "cape",
  "visibility",
  "pressure_msl",
].join(",");

const TIMEZONE = "America/Puerto_Rico";

const MODEL_ENDPOINTS: Record<ForecastModel, string> = {
  best: FORECAST_BASE,
  gfs: GFS_BASE,
  ecmwf: ECMWF_BASE,
};

export async function getForecastForPoints({
  points,
  model,
  window,
}: GetForecastForPointsArgs): Promise<ForecastResponse> {
  const endpoint = MODEL_ENDPOINTS[model];

  const pointForecasts = await Promise.all(
    points.map(async (point) => {
      const url = buildForecastUrl(point, endpoint);
      const response = await fetchJson<OpenMeteoForecastResponse>(url);

      return {
        point,
        hours: sliceForecastWindow(toAtmosphericHours(response.hourly), window),
      };
    }),
  );

  return {
    model,
    window,
    generatedAt: new Date().toISOString(),
    points: pointForecasts,
  };
}

function buildForecastUrl(point: ForecastPoint, endpoint: string): string {
  const url = new URL(endpoint);

  url.searchParams.set("latitude", point.latitude.toString());
  url.searchParams.set("longitude", point.longitude.toString());
  url.searchParams.set("hourly", FORECAST_FIELDS);
  url.searchParams.set("wind_speed_unit", "kn");
  url.searchParams.set("timezone", TIMEZONE);
  url.searchParams.set("forecast_days", "7");

  return url.toString();
}

function toAtmosphericHours(hourly: OpenMeteoHourly): AtmosphericHour[] {
  return hourly.time.map((time, index) => ({
    time,
    windSpeedKn: numericOrZero(hourly.wind_speed_10m?.[index]),
    windDirectionDeg: numericOrZero(hourly.wind_direction_10m?.[index]),
    windGustKn: numericOrZero(hourly.wind_gusts_10m?.[index]),
    precipitationProbability: numericOrUndefined(
      hourly.precipitation_probability?.[index],
    ),
    showersMm: numericOrUndefined(hourly.showers?.[index]),
    weatherCode: numericOrUndefined(hourly.weather_code?.[index]),
    cape: numericOrUndefined(hourly.cape?.[index]),
    visibilityM: numericOrUndefined(hourly.visibility?.[index]),
    pressureMslHpa: numericOrUndefined(hourly.pressure_msl?.[index]),
  }));
}

function sliceForecastWindow(
  hours: AtmosphericHour[],
  window: ForecastWindow,
): AtmosphericHour[] {
  const preset = TIME_PRESETS[window];
  const start = preset.offsetHours ?? 0;
  const end = start + preset.hours;

  return hours.slice(start, end);
}

function numericOrZero(value: number | null | undefined): number {
  return typeof value === "number" ? value : 0;
}

function numericOrUndefined(value: number | null | undefined): number | undefined {
  return typeof value === "number" ? value : undefined;
}
