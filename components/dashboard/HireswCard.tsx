"use client";

import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import type { HireswForecast, HireswHour } from "@/lib/api/hiresw";
import { toCompass16 } from "@/lib/utils/wind";
import { useChartColors } from "@/lib/hooks/useChartColors";
import { chartLabel, spansMultipleDays, formatDateRange } from "@/lib/utils/time";

type ChartRow = {
  label: string;
  speedKn: number;
  dir: number;
};

export function HireswCard() {
  const [data, setData] = useState<HireswForecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/hiresw?window=today")
      .then((r) => r.json())
      .then((d: HireswForecast | { error: string }) => {
        if ("error" in d) {
          setError((d as { error: string; detail?: string }).detail ?? d.error);
        } else {
          setData(d as HireswForecast);
        }
        setLoading(false);
      })
      .catch((e: Error) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  return (
    <section
      className="rounded-3xl p-5 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--accent-orange-border)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: "var(--accent-orange)" }}
            >
              HIRESW ARW 5km &mdash; Caribbean
            </p>
            <span
              className="rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
              style={{
                background: "var(--accent-orange-fill)",
                border: "1px solid var(--accent-orange-border)",
                color: "var(--accent-orange)",
              }}
            >
              Experimental
            </span>
          </div>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            WRF-ARW 5km mesoscale &middot; closest Caribbean equivalent to HRRR_CAR
          </p>
          {data && (
            <p className="mt-0.5 text-[11px]" style={{ color: "var(--text-faint)" }}>
              Run: {data.runTime} &middot; {data.hours.length} hours &middot; {formatDateRange(data.hours.map((h) => h.time))}
            </p>
          )}
        </div>
        <a
          href="https://nomads.ncep.noaa.gov/cgi-bin/filter_hirespr.pl"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full px-2.5 py-1 text-[10px] transition-colors"
          style={{
            border: "1px solid var(--border-card)",
            color: "var(--text-faint)",
          }}
        >
          NOMADS source &nearr;
        </a>
      </div>

      {loading && (
        <div
          className="flex h-48 items-center justify-center gap-2 text-sm"
          style={{ color: "var(--text-muted)" }}
        >
          <span
            className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--text-muted)", borderTopColor: "transparent" }}
          />
          Fetching HIRESW GRIB2 from NOMADS&hellip;
        </div>
      )}

      {!loading && error && (
        <div
          className="rounded-xl px-4 py-3 text-sm"
          style={{
            background: "var(--badge-high-bg)",
            border: "1px solid var(--badge-high-border)",
            color: "var(--badge-high-text)",
          }}
        >
          <p className="font-medium">HIRESW unavailable</p>
          <p className="mt-1 text-xs" style={{ opacity: 0.8 }}>{error}</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-faint)" }}>
            NOMADS may be temporarily offline or the run is not yet available.
          </p>
        </div>
      )}

      {!loading && !error && data && data.hours.length > 0 && (
        <>
          <SummaryStats hours={data.hours} />
          <WindChart hours={data.hours} />
          <ResearchNotice />
        </>
      )}

      {!loading && !error && (!data || data.hours.length === 0) && (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          No HIRESW data decoded for this window.
        </p>
      )}
    </section>
  );
}

function SummaryStats({ hours }: { hours: HireswHour[] }) {
  const speeds = hours.map((h) => h.windSpeedKn);
  const dirs = hours.map((h) => h.windDirectionDeg);
  const avgSpeed = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  const maxSpeed = Math.max(...speeds);
  const minSpeed = Math.min(...speeds);

  let x = 0,
    y = 0;
  for (const d of dirs) {
    x += Math.cos((d * Math.PI) / 180);
    y += Math.sin((d * Math.PI) / 180);
  }
  const avgDir = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

  return (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Stat label="Avg speed" value={`${avgSpeed.toFixed(0)} kn`} />
      <Stat label="Range" value={`${minSpeed.toFixed(0)}\u2013${maxSpeed.toFixed(0)} kn`} />
      <Stat label="Avg dir" value={`${Math.round(avgDir)}\u00b0 ${toCompass16(avgDir)}`} />
      <Stat label="Resolution" value="5 km" sub="WRF-ARW grid" />
    </div>
  );
}

function WindChart({ hours }: { hours: HireswHour[] }) {
  const cc = useChartColors();
  const multiDay = spansMultipleDays(hours.map((h) => h.time));
  const rows: ChartRow[] = hours.map((h) => ({
    label: chartLabel(h.time, multiDay),
    speedKn: Math.round(h.windSpeedKn * 10) / 10,
    dir: h.windDirectionDeg,
  }));

  const maxSpeed = Math.max(...rows.map((r) => r.speedKn));
  const yMax = Math.ceil(maxSpeed / 5) * 5 + 5;
  const avgDir = circularMean(hours.map((h) => h.windDirectionDeg));
  const tickInterval = rows.length > 24 ? 5 : 2;

  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={cc.grid} />
          <XAxis
            dataKey="label"
            tick={{ fill: cc.tick, fontSize: 10 }}
            interval={tickInterval}
            axisLine={{ stroke: cc.axis }}
            tickLine={false}
          />
          <YAxis
            yAxisId="speed"
            domain={[0, yMax]}
            tick={{ fill: cc.tick, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            unit=" kn"
          />
          <YAxis
            yAxisId="dir"
            orientation="right"
            domain={[avgDir - 60, avgDir + 60]}
            tick={{ fill: cc.muted, fontSize: 9 }}
            axisLine={false}
            tickLine={false}
            unit="\u00b0"
            width={30}
          />
          <ReferenceLine
            yAxisId="dir"
            y={avgDir}
            stroke="var(--accent-orange-border)"
            strokeDasharray="4 2"
          />
          <Tooltip content={<HireswTooltip colors={cc} />} />
          <Line
            yAxisId="speed"
            type="monotone"
            dataKey="speedKn"
            stroke="#fb923c"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            name="Speed"
          />
          <Line
            yAxisId="dir"
            type="monotone"
            dataKey="dir"
            stroke="#f97316"
            strokeWidth={1}
            strokeDasharray="3 2"
            dot={false}
            isAnimationActive={false}
            name="Dir"
            opacity={0.6}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function ResearchNotice() {
  return (
    <div
      className="mt-3 rounded-xl px-3 py-2 text-[11px]"
      style={{
        background: "var(--accent-orange-fill)",
        border: "1px solid var(--accent-orange-border)",
        color: "var(--accent-orange)",
      }}
    >
      <span className="font-medium">Research-grade data.</span>{" "}
      HIRESW ARW 5km from NOAA NOMADS. 5km WRF-ARW mesoscale model with Caribbean
      domain &mdash; not HRRR_CAR itself (that model&apos;s GRIB2 is not publicly accessible),
      but the same physics framework at equivalent resolution.
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div
      className="rounded-xl px-3 py-2"
      style={{
        background: "var(--bg-inner)",
        border: "1px solid var(--border-inner)",
      }}
    >
      <p className="text-[10px] uppercase tracking-[0.12em]" style={{ color: "var(--text-faint)" }}>
        {label}
      </p>
      <p className="mt-1 font-semibold" style={{ color: "var(--text-heading)" }}>
        {value}
      </p>
      {sub && (
        <p className="text-[9px]" style={{ color: "var(--text-faint)" }}>
          {sub}
        </p>
      )}
    </div>
  );
}

type TPayload = { name?: string; value?: number; stroke?: string };

function HireswTooltip({
  active,
  payload,
  label,
  colors,
}: {
  active?: boolean;
  payload?: TPayload[];
  label?: string;
  colors: ReturnType<typeof useChartColors>;
}) {
  if (!active || !payload?.length) return null;
  const speed = payload.find((p) => p.name === "Speed");
  const dir = payload.find((p) => p.name === "Dir");
  return (
    <div
      className="rounded-xl px-3 py-2 text-xs shadow-lg backdrop-blur"
      style={{ background: colors.tooltipBg, border: `1px solid ${colors.tooltipBorder}` }}
    >
      <p className="font-medium" style={{ color: colors.heading }}>{label}</p>
      {speed?.value != null && (
        <p className="mt-1" style={{ color: "#fb923c" }}>{speed.value} kn</p>
      )}
      {dir?.value != null && (
        <p style={{ color: colors.muted }}>
          {Math.round(dir.value)}\u00b0 {toCompass16(dir.value)}
        </p>
      )}
    </div>
  );
}

function circularMean(dirs: number[]): number {
  if (dirs.length === 0) return 0;
  let x = 0,
    y = 0;
  for (const d of dirs) {
    x += Math.cos((d * Math.PI) / 180);
    y += Math.sin((d * Math.PI) / 180);
  }
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
