import { ENSEMBLE_BASE, fetchJson } from "@/lib/api/openMeteo";
import {
  transformEnsemble,
  type OpenMeteoEnsembleHourly,
} from "@/lib/transforms/ensembleTransform";
import type { ForecastPoint } from "@/lib/types/common";
import type { ForecastWindow } from "@/lib/types/forecast";
import type { EnsembleResponse } from "@/lib/types/ensemble";

const ENSEMBLE_MODEL = "gfs_seamless";
const ENSEMBLE_FIELDS = [
  "wind_speed_10m",
  "wind_gusts_10m",
  "wind_direction_10m",
].join(",");
const TIMEZONE = "America/Puerto_Rico";

type OpenMeteoEnsembleResponse = {
  hourly: OpenMeteoEnsembleHourly;
};

export async function getEnsembleForPoint(
  point: ForecastPoint,
  window: ForecastWindow,
): Promise<EnsembleResponse> {
  const url = buildEnsembleUrl(point);
  const raw = await fetchJson<OpenMeteoEnsembleResponse>(url);
  return transformEnsemble(raw.hourly, point.id, window);
}

function buildEnsembleUrl(point: ForecastPoint): string {
  const url = new URL(ENSEMBLE_BASE);
  url.searchParams.set("latitude", point.latitude.toString());
  url.searchParams.set("longitude", point.longitude.toString());
  url.searchParams.set("hourly", ENSEMBLE_FIELDS);
  url.searchParams.set("models", ENSEMBLE_MODEL);
  url.searchParams.set("wind_speed_unit", "kn");
  url.searchParams.set("timezone", TIMEZONE);
  url.searchParams.set("forecast_days", "7");
  return url.toString();
}
