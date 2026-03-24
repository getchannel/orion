"use client";

import { useState, useEffect } from "react";
import type { TidalResponse, TideExtreme, TidalObservation } from "@/lib/types/tidal";
import { toCompass16 } from "@/lib/utils/wind";
import { formatAge, formatShortDate } from "@/lib/utils/time";
import { SourceBadge } from "./SourceBadge";

export function TidalCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<TidalResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const bust = refreshKey ? `?_t=${Date.now()}` : "";
    fetch(`/api/tidal${bust}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: TidalResponse | null) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [refreshKey]);

  return (
    <section
      className="rounded-2xl p-5 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent-blue)" }}
        >
          Tides &mdash; Gustavia
        </p>
        <div className="flex items-center gap-2">
          <SourceBadge label="NOAA CO-OPS" />
          {data && (
            <span className="text-[10px]" style={{ color: "var(--text-faint)" }}>
              {formatAge(data.generatedAt)}
            </span>
          )}
        </div>
      </div>

      {loading && (
        <div className="mt-3 flex items-center gap-2 text-sm" style={{ color: "var(--text-muted)" }}>
          <span
            className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--text-muted)", borderTopColor: "transparent" }}
          />
          Loading tidal data\u2026
        </div>
      )}

      {!loading && (!data || data.extremes.length === 0) && (
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          Tidal data unavailable. Check NOAA CO-OPS station 9761115.
        </p>
      )}

      {!loading && data && data.extremes.length > 0 && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {data.extremes.slice(0, 4).map((e, i) => (
              <TideExtremeCard key={i} extreme={e} />
            ))}
          </div>

          {data.hourly.length > 0 && (
            <TideMiniChart hourly={data.hourly.slice(0, 24)} />
          )}

          {data.observations.length > 0 && (
            <div
              className="mt-4 pt-4"
              style={{ borderTop: "1px solid var(--border-inner)" }}
            >
              <p
                className="mb-2 text-xs uppercase tracking-[0.16em]"
                style={{ color: "var(--text-faint)" }}
              >
                CO-OPS Station Observations
              </p>
              <ObsTable obs={data.observations.slice(-3).reverse()} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

function TideExtremeCard({ extreme }: { extreme: TideExtreme }) {
  const isHigh = extreme.phase === "high";
  const timeStr = formatTime(extreme.time);
  const dateStr = formatShortDate(extreme.time);
  return (
    <div
      className="rounded-xl px-3 py-2.5"
      style={{
        background: isHigh ? "var(--accent-blue-fill)" : "var(--bg-inner)",
        border: isHigh
          ? "1px solid var(--accent-blue-border)"
          : "1px solid var(--border-inner)",
      }}
    >
      <p
        className="text-[10px] uppercase tracking-[0.16em]"
        style={{ color: "var(--text-faint)" }}
      >
        {isHigh ? "High Water" : "Low Water"}
      </p>
      <p
        className="mt-1 text-base font-semibold"
        style={{ color: "var(--text-heading)" }}
      >
        {timeStr}
      </p>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
        {extreme.heightM.toFixed(2)}m &middot; {dateStr}
      </p>
    </div>
  );
}

function TideMiniChart({
  hourly,
}: {
  hourly: Array<{ time: string; heightM: number; trend: string }>;
}) {
  const maxH = Math.max(...hourly.map((h) => h.heightM));
  const minH = Math.min(...hourly.map((h) => h.heightM));
  const range = maxH - minH || 0.1;

  const width = 360;
  const height = 48;
  const pts = hourly.map((h, i) => {
    const x = (i / (hourly.length - 1)) * width;
    const y = height - ((h.heightM - minH) / range) * height * 0.85 - 2;
    return `${x},${y}`;
  });

  const polyline = pts.join(" ");

  return (
    <div className="mt-4">
      <p
        className="mb-1 text-[10px] uppercase tracking-[0.16em]"
        style={{ color: "var(--text-faint)" }}
      >
        24h tide curve &middot; {formatShortDate(hourly[0]?.time)}
      </p>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-12 w-full"
        preserveAspectRatio="none"
      >
        <polyline
          points={polyline}
          fill="none"
          stroke="var(--accent-blue)"
          strokeWidth="1.5"
        />
      </svg>
      <div className="flex justify-between text-[9px]" style={{ color: "var(--text-faint)" }}>
        <span>{formatTime(hourly[0]?.time)}</span>
        <span>{formatTime(hourly[11]?.time)}</span>
        <span>{formatTime(hourly[23]?.time)}</span>
      </div>
    </div>
  );
}

function ObsTable({ obs }: { obs: TidalObservation[] }) {
  return (
    <div className="space-y-1">
      {obs.map((o, i) => (
        <div
          key={i}
          className="flex flex-wrap items-center gap-x-4 gap-y-0.5 rounded-lg px-3 py-1.5 text-xs"
          style={{
            background: "var(--bg-inner)",
            border: "1px solid var(--border-inner)",
          }}
        >
          <span style={{ color: "var(--text-faint)" }}>{formatShortDate(o.time)} {formatTime(o.time)}</span>
          {o.windSpeedKn !== undefined && o.windDirectionDeg !== undefined && (
            <span className="font-medium" style={{ color: "var(--text-body)" }}>
              {o.windDirectionDeg}\u00b0 {toCompass16(o.windDirectionDeg)}{" "}
              {o.windSpeedKn.toFixed(0)} kn
              {o.windGustKn ? ` / ${o.windGustKn.toFixed(0)} kn gust` : ""}
            </span>
          )}
          {o.pressureMslHpa !== undefined && (
            <span style={{ color: "var(--text-muted)" }}>
              {o.pressureMslHpa.toFixed(1)} hPa
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function formatTime(timeStr: string): string {
  if (!timeStr) return "\u2014";
  const t = timeStr.includes("T") ? timeStr.split("T")[1] : timeStr.slice(11);
  if (!t) return timeStr.slice(0, 10);
  return t.slice(0, 5);
}
