import type { MarineResponse } from "@/lib/types/marine";
import { toCompass8 } from "@/lib/utils/wind";
import { formatAge, formatDateRange } from "@/lib/utils/time";
import { SourceBadge } from "./SourceBadge";

type MarineStateCardProps = {
  marine: MarineResponse | null;
};

export function MarineStateCard({ marine }: MarineStateCardProps) {
  if (!marine || marine.points.length === 0) {
    return (
      <section
        className="rounded-2xl p-6 backdrop-blur"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-card)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent)" }}
        >
          Marine Conditions
        </p>
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          Marine data not available.
        </p>
      </section>
    );
  }

  const allHours = marine.points.flatMap((p) => p.hours);
  if (allHours.length === 0) {
    return (
      <section
        className="rounded-2xl p-6 backdrop-blur"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-card)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent)" }}
        >
          Marine Conditions
        </p>
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          No marine hours in this window.
        </p>
      </section>
    );
  }

  const maxWave = Math.max(...allHours.map((h) => h.waveHeightM));
  const avgWave = avg(allHours.map((h) => h.waveHeightM));
  const maxSwell = Math.max(...allHours.map((h) => h.swellHeightM));
  const avgSwellPeriod = avg(allHours.map((h) => h.swellPeriodS));
  const swellDir = avgDir(allHours.map((h) => h.swellDirectionDeg));
  const maxWindWave = Math.max(...allHours.map((h) => h.windWaveHeightM));
  const avgWavePeriod = avg(allHours.map((h) => h.wavePeriodS));

  const severity: "Calm" | "Moderate" | "Rough" =
    maxWave > 2.0 ? "Rough" : maxWave > 1.2 ? "Moderate" : "Calm";

  const badgePrefix =
    severity === "Rough" ? "high" : severity === "Moderate" ? "mod" : "low";

  const pointSummaries = marine.points
    .filter((p) => p.hours.length > 0)
    .map((p) => ({
      name: p.pointName,
      maxWave: Math.max(...p.hours.map((h) => h.waveHeightM)),
      maxSwell: Math.max(...p.hours.map((h) => h.swellHeightM)),
    }))
    .sort((a, b) => b.maxWave - a.maxWave);

  return (
    <section
      className="rounded-2xl p-6 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Marine Conditions
          </p>
          <h3
            className="mt-2 text-xl font-semibold"
            style={{ color: "var(--text-heading)" }}
          >
            {avgWave.toFixed(1)}m avg / {maxWave.toFixed(1)}m peak combined
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="text-[11px]" style={{ color: "var(--text-faint)" }}>
              {formatDateRange(allHours.map((h) => h.time))} &middot; {formatAge(marine.generatedAt)}
            </p>
            <SourceBadge label="Open-Meteo Marine" />
          </div>
        </div>
        <span
          className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]"
          style={{
            background: `var(--badge-${badgePrefix}-bg)`,
            color: `var(--badge-${badgePrefix}-text)`,
            border: `1px solid var(--badge-${badgePrefix}-border)`,
          }}
        >
          {severity}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Swell" value={`${maxSwell.toFixed(1)}m ${toCompass8(swellDir)}`} />
        <Metric label="Swell period" value={`${avgSwellPeriod.toFixed(0)}s`} />
        <Metric label="Wind wave" value={`${maxWindWave.toFixed(1)}m`} />
        <Metric label="Wave period" value={`${avgWavePeriod.toFixed(0)}s`} />
      </div>

      {pointSummaries.length > 1 && (
        <div
          className="mt-5 pt-4"
          style={{ borderTop: "1px solid var(--border-inner)" }}
        >
          <p
            className="mb-2 text-xs uppercase tracking-[0.16em]"
            style={{ color: "var(--text-faint)" }}
          >
            Sector breakdown (roughest first)
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {pointSummaries.slice(0, 4).map((ps) => (
              <div
                key={ps.name}
                className="flex items-baseline justify-between rounded-lg px-3 py-2 text-sm"
                style={{
                  background: "var(--bg-inner)",
                  border: "1px solid var(--border-inner)",
                }}
              >
                <span style={{ color: "var(--text-body)" }}>{ps.name}</span>
                <span
                  className="font-medium"
                  style={{ color: "var(--text-heading)" }}
                >
                  {ps.maxWave.toFixed(1)}m
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: "var(--bg-inner)",
        border: "1px solid var(--border-inner)",
      }}
    >
      <p
        className="text-xs uppercase tracking-[0.16em]"
        style={{ color: "var(--text-faint)" }}
      >
        {label}
      </p>
      <p
        className="mt-2 text-lg font-semibold"
        style={{ color: "var(--text-heading)" }}
      >
        {value}
      </p>
    </div>
  );
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function avgDir(dirs: number[]): number {
  if (dirs.length === 0) return 0;
  let x = 0,
    y = 0;
  for (const d of dirs) {
    x += Math.cos((d * Math.PI) / 180);
    y += Math.sin((d * Math.PI) / 180);
  }
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
