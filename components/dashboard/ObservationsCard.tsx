"use client";

import { useState, useEffect } from "react";
import type { ObservationsResponse, WindObservation } from "@/lib/types/tidal";
import { toCompass16 } from "@/lib/utils/wind";
import { SourceBadge } from "./SourceBadge";

type ObservationsCardProps = {
  modelWindKn?: number;
  modelWindDir?: number;
  refreshKey?: number;
};

export function ObservationsCard({ modelWindKn, modelWindDir, refreshKey = 0 }: ObservationsCardProps) {
  const [data, setData] = useState<ObservationsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function load() {
      const bust = refreshKey ? `?_t=${Date.now()}` : "";
      fetch(`/api/observations${bust}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: ObservationsResponse | null) => {
          setData(d);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }

    setLoading(true);
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(interval);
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
      <div className="flex items-center justify-between gap-3">
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent-amber)" }}
        >
          Live Observations
        </p>
        <div className="flex items-center gap-2">
          <SourceBadge label="NDBC / TFFJ METAR / CO-OPS" />
          <span
            className="rounded-full px-2 py-0.5 text-[10px]"
            style={{ border: "1px solid var(--border-subtle)", color: "var(--text-faint)" }}
          >
            {loading ? "loading\u2026" : data ? formatAge(data.generatedAt) : "unavailable"}
          </span>
        </div>
      </div>

      {loading && (
        <div className="mt-3 flex items-center gap-2 text-sm" style={{ color: "var(--text-muted)" }}>
          <span
            className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--text-muted)", borderTopColor: "transparent" }}
          />
          Fetching station observations\u2026
        </div>
      )}

      {!loading && (!data || data.stations.length === 0) && (
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          No station observations available. TFFJ METAR and NDBC 41040 may be offline.
        </p>
      )}

      {!loading && data && data.stations.length > 0 && (
        <div className="mt-4 space-y-3">
          {data.stations.map((s) => (
            <StationCard
              key={s.stationId}
              obs={s}
              modelWindKn={modelWindKn}
              modelWindDir={modelWindDir}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function StationCard({
  obs,
  modelWindKn,
  modelWindDir,
}: {
  obs: WindObservation;
  modelWindKn?: number;
  modelWindDir?: number;
}) {
  const sourceBadge =
    obs.source === "asos"
      ? { label: "METAR", accent: "var(--accent-amber)" }
      : obs.source === "ndbc"
        ? { label: "NDBC Buoy", accent: "var(--accent)" }
        : { label: "CO-OPS", accent: "var(--accent-blue)" };

  const modelDelta =
    modelWindKn !== undefined && obs.source === "asos"
      ? obs.windSpeedKn - modelWindKn
      : null;

  const dirDelta =
    modelWindDir !== undefined && obs.source === "asos"
      ? angleDelta(modelWindDir, obs.windDirectionDeg)
      : null;

  return (
    <div
      className="rounded-xl p-3"
      style={{
        background: "var(--bg-inner)",
        border: "1px solid var(--border-inner)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium" style={{ color: "var(--text-heading)" }}>
            {obs.stationName}
          </p>
          <p className="text-[10px]" style={{ color: "var(--text-faint)" }}>
            {formatObsTime(obs.time)}
          </p>
        </div>
        <span
          className="rounded-full px-2 py-0.5 text-[10px] font-medium"
          style={{
            border: `1px solid color-mix(in srgb, ${sourceBadge.accent} 30%, transparent)`,
            color: sourceBadge.accent,
          }}
        >
          {sourceBadge.label}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <ObsStat
          label="Wind"
          value={`${obs.windDirectionDeg}\u00b0 ${toCompass16(obs.windDirectionDeg)}`}
        />
        <ObsStat label="Speed" value={`${obs.windSpeedKn.toFixed(0)} kn`} />
        {obs.windGustKn !== undefined && (
          <ObsStat label="Gust" value={`${obs.windGustKn.toFixed(0)} kn`} />
        )}
        {obs.pressureMslHpa !== undefined && (
          <ObsStat label="Pressure" value={`${obs.pressureMslHpa.toFixed(1)} hPa`} />
        )}
      </div>

      {(modelDelta !== null || dirDelta !== null) && (
        <div
          className="mt-2.5 flex flex-wrap gap-3 pt-2 text-[11px]"
          style={{ borderTop: "1px solid var(--border-inner)" }}
        >
          <span style={{ color: "var(--text-faint)" }}>vs model:</span>
          {modelDelta !== null && (
            <span
              style={{
                color:
                  Math.abs(modelDelta) > 5
                    ? "var(--accent-amber)"
                    : "var(--text-muted)",
              }}
            >
              Speed {modelDelta > 0 ? "+" : ""}
              {modelDelta.toFixed(0)} kn
            </span>
          )}
          {dirDelta !== null && (
            <span
              style={{
                color:
                  Math.abs(dirDelta) > 15
                    ? "var(--accent-amber)"
                    : "var(--text-muted)",
              }}
            >
              Dir {dirDelta > 0 ? "+" : ""}
              {Math.round(dirDelta)}\u00b0{" "}
              {dirDelta > 5
                ? "(obs right of model)"
                : dirDelta < -5
                  ? "(obs left of model)"
                  : "(match)"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ObsStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="uppercase tracking-[0.12em]" style={{ color: "var(--text-faint)" }}>
        {label}
      </p>
      <p className="mt-0.5 font-medium" style={{ color: "var(--text-body)" }}>
        {value}
      </p>
    </div>
  );
}

function formatAge(iso: string): string {
  const ago = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  return ago < 2 ? "live" : `${ago}m ago`;
}

function formatObsTime(timeStr: string): string {
  try {
    const d = new Date(timeStr);
    return (
      d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Puerto_Rico",
        hour12: false,
      }) + " AST"
    );
  } catch {
    return timeStr.slice(0, 16);
  }
}

function angleDelta(a: number, b: number): number {
  return ((b - a + 540) % 360) - 180;
}
