import { RaceWindowCard, type RaceWindowSummary } from "@/components/dashboard/RaceWindowCard";
import { TIME_PRESETS } from "@/lib/config/presets";
import type {
  AtmosphericHour,
  ForecastResponse,
  ForecastWindow,
} from "@/lib/types/forecast";

type DashboardShellProps = {
  data: ForecastResponse;
};

export function DashboardShell({ data }: DashboardShellProps) {
  const summary = buildRaceWindowSummary(data);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.18),_transparent_30%),linear-gradient(180deg,_#020617_0%,_#0f172a_100%)] px-6 py-10 text-slate-100">
      <div className="mx-auto flex max-w-7xl flex-col gap-8">
        <header className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-slate-950/65 p-6 backdrop-blur">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300/80">
                St. Barths Navigator Dashboard
              </p>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white">
                Weather decision board for Bucket race planning
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">
                Live Open-Meteo forecast data across core St. Barths sectors, framed
                for briefing and side-of-island decisions instead of generic weather browsing.
              </p>
            </div>

            <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/8 px-4 py-3 text-sm text-cyan-100">
              <p className="font-medium">Model: {data.model.toUpperCase()}</p>
              <p className="mt-1 text-cyan-100/80">
                Window: {TIME_PRESETS[data.window].label}
              </p>
            </div>
          </div>
        </header>

        <RaceWindowCard summary={summary} />

        <section className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          {data.points.map(({ point, hours }) => {
            const current = hours[0];
            const late = hours[Math.min(hours.length - 1, 5)];
            const trend = late.windSpeedKn - current.windSpeedKn;
            const precipPeak = Math.max(
              ...hours.map((hour) => hour.precipitationProbability ?? 0),
            );

            return (
              <article
                key={point.id}
                className="rounded-3xl border border-white/10 bg-slate-950/65 p-5 backdrop-blur"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                      {point.kind}
                    </p>
                    <h2 className="mt-2 text-xl font-semibold text-white">
                      {point.name}
                    </h2>
                  </div>
                  <div className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">
                    {toCompass(current.windDirectionDeg)}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <SnapshotStat
                    label="Wind"
                    value={`${current.windSpeedKn.toFixed(0)} kn`}
                  />
                  <SnapshotStat
                    label="Gust"
                    value={`${current.windGustKn.toFixed(0)} kn`}
                  />
                  <SnapshotStat
                    label="6h trend"
                    value={`${trend >= 0 ? "+" : ""}${trend.toFixed(1)} kn`}
                  />
                  <SnapshotStat
                    label="Rain risk"
                    value={`${precipPeak.toFixed(0)}%`}
                  />
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}

function buildRaceWindowSummary(data: ForecastResponse): RaceWindowSummary {
  const hours = data.points.flatMap((point) => point.hours);
  const totalWind = hours.reduce((sum, hour) => sum + hour.windSpeedKn, 0);
  const maxGust = Math.max(...hours.map((hour) => hour.windGustKn));
  const precipitationRisk = Math.max(
    ...hours.map((hour) => hour.precipitationProbability ?? 0),
  );
  const averageWindKn = hours.length > 0 ? totalWind / hours.length : 0;
  const dominantDirectionLabel = toCompass(circularMean(hours));
  const squallRisk = scoreSquallRisk(hours);

  return {
    averageWindKn,
    dominantDirectionLabel,
    maxGustKn: maxGust,
    precipitationRisk,
    squallRisk,
    pointsCovered: data.points.length,
    timeLabel: TIME_PRESETS[data.window as ForecastWindow].label,
  };
}

function circularMean(hours: AtmosphericHour[]): number {
  if (hours.length === 0) {
    return 0;
  }

  const vector = hours.reduce(
    (accumulator, hour) => {
      const radians = (hour.windDirectionDeg * Math.PI) / 180;
      return {
        x: accumulator.x + Math.cos(radians),
        y: accumulator.y + Math.sin(radians),
      };
    },
    { x: 0, y: 0 },
  );

  const angle = (Math.atan2(vector.y, vector.x) * 180) / Math.PI;
  return (angle + 360) % 360;
}

function scoreSquallRisk(hours: AtmosphericHour[]): "Low" | "Moderate" | "High" {
  const peakPrecipProbability = Math.max(
    ...hours.map((hour) => hour.precipitationProbability ?? 0),
  );
  const peakCape = Math.max(...hours.map((hour) => hour.cape ?? 0));
  const peakGustSpread = Math.max(
    ...hours.map((hour) => hour.windGustKn - hour.windSpeedKn),
  );
  const lowVisibility = Math.min(
    ...hours.map((hour) => hour.visibilityM ?? Number.POSITIVE_INFINITY),
  );

  if (
    peakPrecipProbability > 45 &&
    peakCape >= 900 &&
    peakGustSpread > 6
  ) {
    return "High";
  }

  if (peakPrecipProbability > 20 || peakCape >= 500 || lowVisibility < 8000) {
    return "Moderate";
  }

  return "Low";
}

function toCompass(direction: number): string {
  const labels = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return labels[Math.round(direction / 45) % labels.length] ?? "N";
}

function SnapshotStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/6 bg-white/4 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</p>
      <p className="mt-2 text-lg font-semibold text-white">{value}</p>
    </div>
  );
}
