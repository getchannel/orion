type RaceWindowSummary = {
  averageWindKn: number;
  maxGustKn: number;
  dominantDirectionLabel: string;
  precipitationRisk: number;
  squallRisk: "Low" | "Moderate" | "High";
  pointsCovered: number;
  timeLabel: string;
};

type RaceWindowCardProps = {
  summary: RaceWindowSummary;
};

export function RaceWindowCard({ summary }: RaceWindowCardProps) {
  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-950/80 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.45)]">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300/80">
            Race Window Overview
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-white">
            {summary.dominantDirectionLabel} {summary.averageWindKn.toFixed(0)} kn
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            {summary.timeLabel} across {summary.pointsCovered} preset forecast points.
          </p>
        </div>

        <div
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${
            summary.squallRisk === "High"
              ? "bg-rose-500/20 text-rose-200"
              : summary.squallRisk === "Moderate"
                ? "bg-amber-500/20 text-amber-200"
                : "bg-emerald-500/20 text-emerald-200"
          }`}
        >
          Squall Risk {summary.squallRisk}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Avg breeze" value={`${summary.averageWindKn.toFixed(0)} kn`} />
        <Metric label="Peak gust" value={`${summary.maxGustKn.toFixed(0)} kn`} />
        <Metric
          label="Rain signal"
          value={`${summary.precipitationRisk.toFixed(0)}%`}
        />
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

export type { RaceWindowSummary };
