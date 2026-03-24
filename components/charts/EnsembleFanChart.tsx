"use client";

import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { toCompass16 } from "@/lib/utils/wind";
import { useChartColors } from "@/lib/hooks/useChartColors";
import { chartLabel, spansMultipleDays, formatTimestamp } from "@/lib/utils/time";
import { SourceBadge } from "@/components/dashboard/SourceBadge";

type ModelComparisonHour = {
  time: string;
  best_wind_dir?: number;
  gfs_wind_dir?: number;
  ecmwf_wind_dir?: number;
  icon_wind_dir?: number;
  spreadDeg?: number;
};

type EnsembleComparisonResponse = {
  generatedAt: string;
  hours: ModelComparisonHour[];
};

type ChartRow = {
  label: string;
  best?: number;
  gfs?: number;
  ecmwf?: number;
  icon?: number;
};

const MODEL_COLORS: Record<string, string> = {
  best: "#22d3ee",
  gfs: "#fb923c",
  ecmwf: "#a78bfa",
  icon: "#4ade80",
};

const MODEL_LABELS: Record<string, string> = {
  best: "Best Match",
  gfs: "GFS",
  ecmwf: "ECMWF",
  icon: "ICON",
};

export function EnsembleFanChart({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<EnsembleComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cc = useChartColors();

  useEffect(() => {
    setLoading(true);
    setError(null);
    const bust = refreshKey ? `?_t=${Date.now()}` : "";
    fetch(`/api/model-comparison${bust}`)
      .then((r) =>
        r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)),
      )
      .then((d: EnsembleComparisonResponse) => {
        setData(d);
        setLoading(false);
      })
      .catch((e: Error) => {
        setError(e.message);
        setLoading(false);
      });
  }, [refreshKey]);

  const cardStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-card)",
    boxShadow: "var(--shadow-card)",
  };

  if (loading) {
    return (
      <section className="rounded-2xl p-5 backdrop-blur" style={cardStyle}>
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent-violet)" }}
        >
          Model Comparison
        </p>
        <div
          className="mt-4 flex h-48 items-center justify-center gap-2 text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          <span
            className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--text-muted)", borderTopColor: "transparent" }}
          />
          Loading model comparison&hellip;
        </div>
      </section>
    );
  }

  if (error || !data || data.hours.length === 0) {
    return (
      <section className="rounded-2xl p-5 backdrop-blur" style={cardStyle}>
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent-violet)" }}
        >
          Model Comparison
        </p>
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          {error ?? "No model comparison data available."}
        </p>
      </section>
    );
  }

  const multiDay = spansMultipleDays(data.hours.map((h) => h.time));
  const rows: ChartRow[] = data.hours
    .filter((_, i) => i % 2 === 0)
    .map((h) => ({
      label: chartLabel(h.time, multiDay),
      best: h.best_wind_dir,
      gfs: h.gfs_wind_dir,
      ecmwf: h.ecmwf_wind_dir,
      icon: h.icon_wind_dir,
    }));

  const allDirs = data.hours
    .flatMap((h) =>
      (
        ["best_wind_dir", "gfs_wind_dir", "ecmwf_wind_dir", "icon_wind_dir"] as const
      )
        .map((k) => h[k])
        .filter((v): v is number => typeof v === "number"),
    );

  const minDir = allDirs.length > 0 ? Math.min(...allDirs) - 5 : 0;
  const maxDir = allDirs.length > 0 ? Math.max(...allDirs) + 5 : 360;
  const yDomain = [Math.floor(minDir / 5) * 5, Math.ceil(maxDir / 5) * 5];

  const maxSpread = Math.max(...data.hours.map((h) => h.spreadDeg ?? 0));
  const confidenceLevel =
    maxSpread < 10 ? "High" : maxSpread < 20 ? "Medium" : "Low";
  const confidenceColor =
    maxSpread < 10
      ? "var(--badge-low-text)"
      : maxSpread < 20
        ? "var(--badge-mod-text)"
        : "var(--badge-high-text)";

  const tickInterval = rows.length > 36 ? 5 : 2;

  return (
    <section className="rounded-2xl p-5 backdrop-blur" style={cardStyle}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent-violet)" }}
          >
            Model Comparison &mdash; Wind Direction
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            Gustavia &middot; agreement = forecast confidence
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="text-[11px]" style={{ color: "var(--text-faint)" }}>
              {formatTimestamp(data.generatedAt)}
            </p>
            <SourceBadge label="Open-Meteo Multi-Model" />
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span style={{ color: "var(--text-faint)" }}>Max model spread</span>
          <span className="font-semibold" style={{ color: confidenceColor }}>
            &plusmn;{Math.round(maxSpread / 2)}&deg; &mdash; {confidenceLevel}{" "}
            confidence
          </span>
        </div>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={rows}
            margin={{ top: 4, right: 8, bottom: 0, left: -8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={cc.grid} />
            <XAxis
              dataKey="label"
              tick={{ fill: cc.tick, fontSize: 10 }}
              interval={tickInterval}
              axisLine={{ stroke: cc.axis }}
              tickLine={false}
            />
            <YAxis
              domain={yDomain}
              tick={{ fill: cc.tick, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              unit="\u00b0"
            />
            <Tooltip content={<EnsembleTooltip colors={cc} />} />
            <Legend
              wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
              formatter={(value: string) => (
                <span style={{ color: MODEL_COLORS[value] ?? cc.muted }}>
                  {MODEL_LABELS[value] ?? value}
                </span>
              )}
            />
            {(["best", "gfs", "ecmwf", "icon"] as const).map((m) => (
              <Line
                key={m}
                type="monotone"
                dataKey={m}
                stroke={MODEL_COLORS[m]}
                strokeWidth={m === "best" ? 2.5 : 1.5}
                dot={false}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div
        className="mt-3 pt-3 text-xs"
        style={{
          borderTop: "1px solid var(--border-inner)",
          color: "var(--text-muted)",
        }}
      >
        Wide spread = models disagree &rarr; treat direction timing with caution.
        Tight convergence &rarr; high confidence on heading.
      </div>
    </section>
  );
}

type TooltipPayload = {
  name: string;
  value: number;
  stroke?: string;
};

function EnsembleTooltip({
  active,
  payload,
  label,
  colors,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
  colors: ReturnType<typeof useChartColors>;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-lg px-3 py-2 text-xs shadow-lg backdrop-blur"
      style={{
        background: colors.tooltipBg,
        border: `1px solid ${colors.tooltipBorder}`,
      }}
    >
      <p className="mb-1.5 font-medium" style={{ color: colors.heading }}>
        {label}
      </p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.stroke ?? colors.muted }}>
          {MODEL_LABELS[p.name] ?? p.name}: {p.value}\u00b0 {toCompass16(p.value)}
        </p>
      ))}
    </div>
  );
}
