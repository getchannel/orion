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
import type { AtmosphericHour, ModelOverlay } from "@/lib/types/forecast";
import { toCompass8 } from "@/lib/utils/wind";
import { useTheme } from "@/components/ThemeProvider";
import { chartLabel, spansMultipleDays, formatDateRange } from "@/lib/utils/time";

type WindTimelineChartProps = {
  hours: AtmosphericHour[];
  pointName: string;
  overlays?: ModelOverlay[];
};

type ChartRow = {
  label: string;
  time: string;
  wind: number;
  gust: number;
  dir: string;
  dirDeg: number;
};

export function WindTimelineChart({ hours, pointName, overlays }: WindTimelineChartProps) {
  const { theme } = useTheme();

  if (hours.length === 0) {
    return (
      <div
        className="flex h-64 items-center justify-center rounded-3xl text-sm"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-card)",
          color: "var(--text-muted)",
        }}
      >
        No forecast hours available for chart.
      </div>
    );
  }

  const multiDay = spansMultipleDays(hours.map((h) => h.time));
  const dateRange = formatDateRange(hours.map((h) => h.time));
  const rows: ChartRow[] = hours.map((h) => ({
    label: chartLabel(h.time, multiDay),
    time: h.time,
    wind: Math.round(h.windSpeedKn * 10) / 10,
    gust: Math.round(h.windGustKn * 10) / 10,
    dir: toCompass8(h.windDirectionDeg),
    dirDeg: h.windDirectionDeg,
  }));

  const timeMap = new Map<string, Record<string, number>>();
  for (const ov of overlays ?? []) {
    for (const h of ov.hours) {
      const existing = timeMap.get(h.time) ?? {};
      existing[`${ov.model}_wind`] = Math.round(h.windSpeedKn * 10) / 10;
      timeMap.set(h.time, existing);
    }
  }

  const mergedRows = rows.map((row) => ({
    ...row,
    ...(timeMap.get(row.time) ?? {}),
  }));

  let dataMax = Math.max(...rows.map((r) => r.gust));
  for (const ov of overlays ?? []) {
    const maxOv = Math.max(...ov.hours.map((h) => h.windSpeedKn), 0);
    if (maxOv > dataMax) dataMax = maxOv;
  }
  const yMax = Math.ceil(dataMax / 5) * 5 + 5;
  const tickInterval = hours.length > 72 ? 11 : hours.length > 36 ? 5 : 2;

  const colors = theme === "dark"
    ? { grid: "rgba(255,255,255,0.06)", axis: "rgba(255,255,255,0.1)", tick: "#94a3b8", tooltipBg: "rgba(15,23,42,0.95)", tooltipBorder: "rgba(255,255,255,0.10)", wind: "#22d3ee", gust: "#fbbf24", gustFill: "rgba(251,191,36,0.08)", heading: "#fff", windText: "#67e8f9", gustText: "#fde68a" }
    : { grid: "rgba(0,0,0,0.06)", axis: "rgba(0,0,0,0.10)", tick: "#64748b", tooltipBg: "rgba(255,255,255,0.96)", tooltipBorder: "#e2e8f0", wind: "#0891b2", gust: "#d97706", gustFill: "rgba(217,119,6,0.07)", heading: "#0f172a", windText: "#0e7490", gustText: "#b45309" };

  return (
    <section
      className="rounded-3xl p-5 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Wind Timeline
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            {pointName}
          </p>
          {dateRange && (
            <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-faint)" }}>
              {dateRange}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-muted)" }}>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 rounded"
              style={{ background: colors.wind }}
            />
            Sustained
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 rounded"
              style={{ background: colors.gust }}
            />
            Gusts
          </span>
          {overlays?.map((ov) => (
            <span key={ov.model} className="flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-4 rounded"
                style={{ background: ov.color, opacity: 0.7 }}
              />
              {ov.label}
            </span>
          ))}
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={mergedRows} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
            <XAxis
              dataKey="label"
              tick={{ fill: colors.tick, fontSize: 10 }}
              interval={tickInterval}
              axisLine={{ stroke: colors.axis }}
              tickLine={false}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fill: colors.tick, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              unit=" kn"
            />
            <Tooltip
              content={
                <CustomTooltip
                  headingColor={colors.heading}
                  windTextColor={colors.windText}
                  gustTextColor={colors.gustText}
                  bgColor={colors.tooltipBg}
                  borderColor={colors.tooltipBorder}
                  overlays={overlays}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="gust"
              stroke="transparent"
              fill={colors.gustFill}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="gust"
              stroke={colors.gust}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="wind"
              stroke={colors.wind}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            {overlays?.map((ov) => (
              <Line
                key={ov.model}
                type="monotone"
                dataKey={`${ov.model}_wind`}
                stroke={ov.color}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                connectNulls
                opacity={0.7}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function CustomTooltip({
  active,
  payload,
  headingColor,
  windTextColor,
  gustTextColor,
  bgColor,
  borderColor,
  overlays,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow & Record<string, number | undefined> }>;
  headingColor: string;
  windTextColor: string;
  gustTextColor: string;
  bgColor: string;
  borderColor: string;
  overlays?: ModelOverlay[];
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div
      className="rounded-xl px-3 py-2 text-xs shadow-lg backdrop-blur"
      style={{ background: bgColor, border: `1px solid ${borderColor}` }}
    >
      <p className="font-medium" style={{ color: headingColor }}>
        {row.label}
      </p>
      <p className="mt-1" style={{ color: windTextColor }}>
        Wind {row.wind} kn {row.dir} ({row.dirDeg}&deg;)
      </p>
      <p style={{ color: gustTextColor }}>Gust {row.gust} kn</p>
      {overlays?.map((ov) => {
        const val = row[`${ov.model}_wind`];
        if (val == null) return null;
        return (
          <p key={ov.model} style={{ color: ov.color }}>
            {ov.label} {val} kn
          </p>
        );
      })}
    </div>
  );
}
