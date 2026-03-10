import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { getForecastForPoints } from "@/lib/api/forecast";
import { ST_BARTHS_POINTS } from "@/lib/config/points";

export const revalidate = 900;

export default async function Home() {
  try {
    const data = await getForecastForPoints({
      points: ST_BARTHS_POINTS,
      model: "best",
      window: "today",
    });

    return <DashboardShell data={data} />;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown forecast failure";

    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
        <div className="max-w-xl rounded-3xl border border-rose-400/20 bg-slate-900/80 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rose-300/80">
            Forecast unavailable
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-white">
            Unable to load St. Barths forecast data
          </h1>
          <p className="mt-4 text-sm leading-6 text-slate-300">{message}</p>
        </div>
      </main>
    );
  }
}
