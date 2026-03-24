"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { EnsembleHour } from "@/lib/types/ensemble";
import { useTheme } from "@/components/ThemeProvider";
import { useChartColors } from "@/lib/hooks/useChartColors";
import { chartLabel, spansMultipleDays, formatDateRange, formatAge } from "@/lib/utils/time";
import { SourceBadge } from "@/components/dashboard/SourceBadge";

type EnsembleSpreadChartProps = {
  hours: EnsembleHour[];
  generatedAt?: string;
};

type ChartRow = {
  label: string;
  p10_90: [number, number];
  p25_75: [number, number];
  p50: number;
  gustP90: number;
  dirSpread: number;
};

export function EnsembleSpreadChart({ hours, generatedAt }: EnsembleSpreadChartProps) {
  const { theme } = useTheme();
  const cc = useChartColors();
  const dark = theme === "dark";

  const cardStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-card)",
    boxShadow: "var(--shadow-card)",
  };

  if (hours.length === 0) {
    return (
      <div
        className="flex h-48 items-center justify-center rounded-2xl text-sm"
        style={{ ...cardStyle, color: "var(--text-muted)" }}
      >
        No ensemble data in this window.
      </div>
    );
  }

  const multiDay = spansMultipleDays(hours.map((h) => h.time));
  const dateRange = formatDateRange(hours.map((h) => h.time));
  const rows: ChartRow[] = hours.map((h) => {
    return {
      label: chartLabel(h.time, multiDay),
      p10_90: [h.windP10, h.windP90],
      p25_75: [h.windP25, h.windP75],
      p50: h.windP50,
      gustP90: h.gustP90,
      dirSpread: Math.round(h.dirSpreadDeg),
    };
  });

  const yMax = Math.ceil(Math.max(...rows.map((r) => r.gustP90)) / 5) * 5 + 5;
  const tickInterval = hours.length > 72 ? 11 : hours.length > 36 ? 5 : 2;

  const bandOuter = dark ? "rgba(34,211,238,0.07)" : "rgba(8,145,178,0.06)";
  const bandInner = dark ? "rgba(34,211,238,0.18)" : "rgba(8,145,178,0.14)";
  const medianColor = dark ? "#22d3ee" : "#0891b2";
  const gustColor = dark ? "#fbbf24" : "#d97706";
  const legendOuter = dark ? "bg-cyan-400/20" : "bg-cyan-600/15";
  const legendInner = dark ? "bg-cyan-400/40" : "bg-cyan-600/30";
  const legendLine = dark ? "bg-cyan-400" : "bg-cyan-600";

  return (
    <section className="rounded-2xl p-5 backdrop-blur" style={cardStyle}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Ensemble Spread
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            GFS 31-member spread at Gustavia
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <p className="text-[11px]" style={{ color: "var(--text-faint)" }}>
              {dateRange}{generatedAt ? ` · ${formatAge(generatedAt)}` : ""}
            </p>
            <SourceBadge label="Open-Meteo GFS Ensemble" />
          </div>
        </div>
        <div className="flex gap-4 text-xs" style={{ color: "var(--text-muted)" }}>
          <span className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-4 rounded-sm ${legendOuter}`} />
            P10&ndash;P90
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`inline-block h-2 w-4 rounded-sm ${legendInner}`} />
            P25&ndash;P75
          </span>
          <span className="flex items-center gap-1.5">
            <span className={`inline-block h-0.5 w-4 rounded-sm ${legendLine}`} />
            Median
          </span>
        </div>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={rows}
            margin={{ top: 4, right: 8, bottom: 0, left: -12 }}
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
              domain={[0, yMax]}
              tick={{ fill: cc.tick, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              unit=" kn"
            />
            <Tooltip content={<SpreadTooltip colors={cc} />} />
            <Area
              type="monotone"
              dataKey="p10_90"
              stroke="transparent"
              fill={bandOuter}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="p25_75"
              stroke="transparent"
              fill={bandInner}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="gustP90"
              stroke={gustColor}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="p50"
              stroke={medianColor}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function SpreadTooltip({
  active,
  payload,
  colors,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow }>;
  colors: ReturnType<typeof useChartColors>;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div
      className="rounded-lg px-3 py-2 text-xs shadow-lg backdrop-blur"
      style={{
        background: colors.tooltipBg,
        border: `1px solid ${colors.tooltipBorder}`,
      }}
    >
      <p className="font-medium" style={{ color: colors.heading }}>
        {row.label}
      </p>
      <p className="mt-1" style={{ color: "var(--accent)" }}>
        Median {row.p50.toFixed(1)} kn &middot; IQR{" "}
        {row.p25_75[0].toFixed(1)}&ndash;{row.p25_75[1].toFixed(1)}
      </p>
      <p style={{ color: colors.muted }}>
        Range {row.p10_90[0].toFixed(1)}&ndash;{row.p10_90[1].toFixed(1)} kn
      </p>
      <p style={{ color: "var(--accent-amber)" }}>
        Gust P90 {row.gustP90.toFixed(1)} kn
      </p>
      {row.dirSpread > 10 && (
        <p style={{ color: "var(--badge-high-text)" }}>
          Dir spread &plusmn;{row.dirSpread}&deg;
        </p>
      )}
    </div>
  );
}
