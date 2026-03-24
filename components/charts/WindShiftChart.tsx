"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import type { AtmosphericHour, ModelOverlay, ForecastModel } from "@/lib/types/forecast";
import { circularMeanDeg, angleDelta, toCompass16 } from "@/lib/utils/wind";
import { useChartColors } from "@/lib/hooks/useChartColors";
import { chartLabel, spansMultipleDays, formatDateRange } from "@/lib/utils/time";
import { SourceBadge } from "@/components/dashboard/SourceBadge";

type WindShiftChartProps = {
  hours: AtmosphericHour[];
  pointName: string;
  overlays?: ModelOverlay[];
  model?: ForecastModel;
};

type ShiftRow = {
  label: string;
  time: string;
  dir: number;
  deviation: number;
  speedKn: number;
};

export function WindShiftChart({ hours, pointName, overlays, model }: WindShiftChartProps) {
  const cc = useChartColors();

  const cardStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-card)",
    boxShadow: "var(--shadow-card)",
  };

  if (hours.length < 3) {
    return (
      <div
        className="flex h-56 items-center justify-center rounded-xl text-sm"
        style={{ ...cardStyle, color: "var(--text-muted)" }}
      >
        Insufficient data for shift analysis.
      </div>
    );
  }

  const dirs = hours.map((h) => h.windDirectionDeg);
  const medianDir = circularMeanDeg(dirs);

  const multiDay = spansMultipleDays(hours.map((h) => h.time));
  const dateRange = formatDateRange(hours.map((h) => h.time));
  const rows: ShiftRow[] = hours.map((h) => ({
    label: chartLabel(h.time, multiDay),
    time: h.time,
    dir: Math.round(h.windDirectionDeg),
    deviation: Math.round(angleDelta(medianDir, h.windDirectionDeg)),
    speedKn: Math.round(h.windSpeedKn * 10) / 10,
  }));

  const timeMap = new Map<string, Record<string, number>>();
  for (const ov of overlays ?? []) {
    for (const h of ov.hours) {
      const existing = timeMap.get(h.time) ?? {};
      existing[`${ov.model}_dev`] = Math.round(angleDelta(medianDir, h.windDirectionDeg));
      existing[`${ov.model}_dir`] = Math.round(h.windDirectionDeg);
      timeMap.set(h.time, existing);
    }
  }

  const mergedRows = rows.map((row) => ({
    ...row,
    ...(timeMap.get(row.time) ?? {}),
  }));

  let maxDev = Math.max(...rows.map((r) => Math.abs(r.deviation)));
  for (const ov of overlays ?? []) {
    for (const h of ov.hours) {
      const dev = Math.abs(angleDelta(medianDir, h.windDirectionDeg));
      if (dev > maxDev) maxDev = dev;
    }
  }
  const yDomain = [
    -Math.ceil(maxDev / 5) * 5 - 5,
    Math.ceil(maxDev / 5) * 5 + 5,
  ];

  const tickInterval = hours.length > 72 ? 11 : hours.length > 36 ? 5 : 2;

  return (
    <section className="rounded-2xl p-5 backdrop-blur" style={cardStyle}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent-emerald)" }}
          >
            Wind Direction
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            {pointName}
          </p>
          {dateRange && (
            <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-faint)" }}>
              {dateRange}
            </p>
          )}
          {model && !overlays?.length && (
            <div className="mt-1">
              <SourceBadge model={model} />
            </div>
          )}
          {overlays && overlays.length > 0 && (
            <div className="mt-1">
              <SourceBadge label="Open-Meteo Multi-Model" />
            </div>
          )}
        </div>
        <div
          className="flex flex-wrap items-center gap-3 text-xs"
          style={{ color: "var(--text-muted)" }}
        >
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Veered (CW)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-400" />
            Backed (CCW)
          </span>
          {overlays?.map((ov) => (
            <span key={ov.model} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: ov.color, opacity: 0.7 }}
              />
              {ov.label}
            </span>
          ))}
          <span
            className="ml-2 rounded-full px-2 py-0.5 text-[10px]"
            style={{
              border: "1px solid var(--border-card)",
              color: "var(--text-faint)",
            }}
          >
            Median {Math.round(medianDir)}&deg; {toCompass16(medianDir)} &middot; deviation from mean
          </span>
        </div>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={mergedRows}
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
              unit={"\u00b0"}
            />
            <ReferenceLine
              y={0}
              stroke={cc.refLine}
              strokeWidth={1.5}
              label={{
                value: `${Math.round(medianDir)}\u00b0`,
                fill: cc.tick,
                fontSize: 9,
                position: "right",
              }}
            />
            <Tooltip
              content={
                <ShiftTooltip
                  medianDir={medianDir}
                  colors={cc}
                  overlays={overlays}
                />
              }
            />
            <Line
              type="monotone"
              dataKey="deviation"
              stroke="url(#shiftGradient)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            {overlays?.map((ov) => (
              <Line
                key={ov.model}
                type="monotone"
                dataKey={`${ov.model}_dev`}
                stroke={ov.color}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                connectNulls
                opacity={0.7}
              />
            ))}
            <defs>
              <linearGradient id="shiftGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#f87171" />
              </linearGradient>
            </defs>
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ShiftStats rows={rows} medianDir={medianDir} />
    </section>
  );
}

function ShiftStats({
  rows,
  medianDir,
}: {
  rows: ShiftRow[];
  medianDir: number;
}) {
  const maxVeer = Math.max(...rows.map((r) => r.deviation));
  const maxBack = Math.abs(Math.min(...rows.map((r) => r.deviation)));
  const amplitude = Math.max(maxVeer, maxBack);

  let crossings = 0;
  for (let i = 1; i < rows.length; i++) {
    if (
      Math.sign(rows[i].deviation) !== Math.sign(rows[i - 1].deviation) &&
      Math.abs(rows[i - 1].deviation) > 2
    ) {
      crossings++;
    }
  }
  const periodMin =
    crossings > 1 ? Math.round((rows.length / crossings) * 60) : null;

  return (
    <div
      className="mt-3 flex flex-wrap gap-4 pt-3 text-xs"
      style={{
        borderTop: "1px solid var(--border-inner)",
        color: "var(--text-muted)",
      }}
    >
      <StatPill
        label="Median"
        value={`${Math.round(medianDir)}\u00b0 ${toCompass16(medianDir)}`}
      />
      <StatPill
        label="Max veer"
        value={`+${maxVeer.toFixed(0)}\u00b0`}
        color="var(--accent-emerald)"
      />
      <StatPill
        label="Max back"
        value={`-${maxBack.toFixed(0)}\u00b0`}
        color="var(--badge-high-text)"
      />
      <StatPill label="Amplitude" value={`\u00b1${amplitude.toFixed(0)}\u00b0`} />
      {periodMin && <StatPill label="Shift cycle" value={`~${periodMin}min`} />}
    </div>
  );
}

function StatPill({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div>
      <span
        className="uppercase tracking-[0.12em]"
        style={{ color: "var(--text-faint)" }}
      >
        {label}{" "}
      </span>
      <span
        className="font-medium"
        style={{ color: color ?? "var(--text-body)" }}
      >
        {value}
      </span>
    </div>
  );
}

function ShiftTooltip({
  active,
  payload,
  medianDir,
  colors,
  overlays,
}: {
  active?: boolean;
  payload?: Array<{ payload: ShiftRow & Record<string, number | undefined> }>;
  medianDir: number;
  colors: ReturnType<typeof useChartColors>;
  overlays?: ModelOverlay[];
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const isVeer = row.deviation >= 0;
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
      <p className="mt-1" style={{ color: colors.body }}>
        {row.dir}&deg; {toCompass16(row.dir)}
      </p>
      <p
        style={{
          color: isVeer ? "var(--accent-emerald)" : "var(--badge-high-text)",
        }}
      >
        {isVeer ? "Veered" : "Backed"} {Math.abs(row.deviation)}&deg; from{" "}
        {Math.round(medianDir)}&deg; median
      </p>
      <p style={{ color: colors.muted }}>{row.speedKn} kn</p>
      {overlays?.map((ov) => {
        const dir = row[`${ov.model}_dir`];
        const dev = row[`${ov.model}_dev`];
        if (dir == null || dev == null) return null;
        return (
          <p key={ov.model} style={{ color: ov.color }}>
            {ov.label} {dir}&deg; {toCompass16(dir)} ({dev >= 0 ? "+" : ""}{dev}&deg;)
          </p>
        );
      })}
    </div>
  );
}
