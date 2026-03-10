const FORECAST_BASE = "https://api.open-meteo.com/v1/forecast";
const GFS_BASE = "https://api.open-meteo.com/v1/gfs";
const ECMWF_BASE = "https://api.open-meteo.com/v1/ecmwf";
const ICON_BASE = "https://api.open-meteo.com/v1/dwd-icon";
const MARINE_BASE = "https://marine-api.open-meteo.com/v1/marine";
const ENSEMBLE_BASE = "https://ensemble-api.open-meteo.com/v1/ensemble";

export async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 900 },
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Open-Meteo ${response.status}: ${body.slice(0, 200) || response.statusText}`,
      );
    }

    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Run async tasks with limited concurrency to respect Open-Meteo rate limits.
 */
export async function throttledMap<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency = 3,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );

  await Promise.all(workers);
  return results;
}

export { ECMWF_BASE, ENSEMBLE_BASE, FORECAST_BASE, GFS_BASE, ICON_BASE, MARINE_BASE };
