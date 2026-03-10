import type { SquallRiskLevel } from "@/lib/scoring/squallRisk";

export type RaceWindowSummary = {
  avgWindKn: number;
  minWindKn: number;
  maxWindKn: number;
  maxGustKn: number;
  dominantDir: string;
  precipRiskPct: number;
  squallRisk: SquallRiskLevel;
  pointsCovered: number;
  windowLabel: string;
};

type RaceWindowCardProps = {
  summary: RaceWindowSummary;
};

export function RaceWindowCard({ summary }: RaceWindowCardProps) {
  return (
    <section
      className="rounded-3xl p-5"
      style={{
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-elevated)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p
            className="text-xs font-semibold uppercase tracking-[0.24em]"
            style={{ color: "var(--accent)" }}
          >
            Race Window
          </p>
          <h2
            className="mt-1.5 text-2xl font-semibold"
            style={{ color: "var(--text-heading)" }}
          >
            {summary.dominantDir} {summary.minWindKn.toFixed(0)}&ndash;{summary.maxWindKn.toFixed(0)} kn
          </h2>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
            {summary.windowLabel} &middot; {summary.pointsCovered} points
          </p>
        </div>
        <SquallBadge level={summary.squallRisk} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Metric label="Avg breeze" value={`${summary.avgWindKn.toFixed(0)} kn`} />
        <Metric label="Wind range" value={`${summary.minWindKn.toFixed(0)}\u2013${summary.maxWindKn.toFixed(0)} kn`} />
        <Metric label="Peak gust" value={`${summary.maxGustKn.toFixed(0)} kn`} />
        <Metric label="Rain signal" value={`${summary.precipRiskPct.toFixed(0)}%`} />
      </div>
    </section>
  );
}

function SquallBadge({ level }: { level: SquallRiskLevel }) {
  const prefix =
    level === "High" ? "high" : level === "Moderate" ? "mod" : "low";

  return (
    <div
      className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]"
      style={{
        background: `var(--badge-${prefix}-bg)`,
        color: `var(--badge-${prefix}-text)`,
        border: `1px solid var(--badge-${prefix}-border)`,
      }}
    >
      Squall {level}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-xl px-3 py-2.5"
      style={{
        background: "var(--bg-inner)",
        border: "1px solid var(--border-inner)",
      }}
    >
      <p
        className="text-[10px] uppercase tracking-[0.16em]"
        style={{ color: "var(--text-faint)" }}
      >
        {label}
      </p>
      <p
        className="mt-1 text-lg font-semibold"
        style={{ color: "var(--text-heading)" }}
      >
        {value}
      </p>
    </div>
  );
}
