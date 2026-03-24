import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getForecastForPoints } from "@/lib/api/forecast";
import { getMarineForPoints } from "@/lib/api/marine";
import { ST_BARTHS_POINTS } from "@/lib/config/points";

export const revalidate = 900;

export default async function Home() {
  try {
    const [forecast, marine] = await Promise.all([
      getForecastForPoints({
        points: ST_BARTHS_POINTS,
        model: "best",
        window: "regatta",
      }),
      getMarineForPoints(ST_BARTHS_POINTS, "regatta").catch(() => null),
    ]);

    return (
      <DashboardShell initialForecast={forecast} initialMarine={marine} />
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown forecast failure";

    return (
      <main
        className="flex min-h-screen items-center justify-center px-6"
        style={{ background: "var(--bg-gradient)" }}
      >
        <div
          className="max-w-xl rounded-2xl p-8"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--badge-high-border)",
            boxShadow: "var(--shadow-elevated)",
          }}
        >
          <p
            className="text-xs font-semibold uppercase tracking-[0.24em]"
            style={{ color: "var(--badge-high-text)" }}
          >
            Forecast unavailable
          </p>
          <h1
            className="mt-3 text-2xl font-semibold"
            style={{ color: "var(--text-heading)" }}
          >
            Unable to load St. Barths forecast data
          </h1>
          <p className="mt-4 text-sm leading-6" style={{ color: "var(--text-body)" }}>
            {message}
          </p>
          <p className="mt-2 text-xs" style={{ color: "var(--text-faint)" }}>
            This may be a temporary Open-Meteo outage. Refresh to retry.
          </p>
        </div>
      </main>
    );
  }
}
