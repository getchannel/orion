const FORECAST_BASE = "https://api.open-meteo.com/v1/forecast";
const GFS_BASE = "https://api.open-meteo.com/v1/gfs";
const ECMWF_BASE = "https://api.open-meteo.com/v1/ecmwf";
const MARINE_BASE = "https://marine-api.open-meteo.com/v1/marine";
const ENSEMBLE_BASE = "https://ensemble-api.open-meteo.com/v1/ensemble";

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    next: { revalidate: 900 },
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export { ECMWF_BASE, ENSEMBLE_BASE, FORECAST_BASE, GFS_BASE, MARINE_BASE };
