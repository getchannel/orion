"use client";

import { useMemo } from "react";
import type { ForecastResponse } from "@/lib/types/forecast";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import {
  buildRaceTable,
  formatTwsRangeCell,
} from "@/lib/transforms/raceTableTransform";
import { SourceBadge } from "./SourceBadge";

type RaceTableCardProps = {
  forecast: ForecastResponse;
  ensemble: EnsembleResponse | null;
};

export function RaceTableCard({ forecast, ensemble }: RaceTableCardProps) {
  const rows = useMemo(
    () => buildRaceTable(forecast, ensemble),
    [forecast, ensemble],
  );

  if (rows.length === 0) {
    return null;
  }

  return (
    <section
      className="rounded-2xl p-5 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Hourly race grid
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Cross-sector mean and range (all forecast points). TWS range shows
            sustained min–max and peak gust; ensemble P25–P75 at Gustavia when
            available.
          </p>
        </div>
        <SourceBadge model={forecast.model} />
      </div>

      <div
        className="overflow-x-auto rounded-xl"
        style={{
          border: "1px solid var(--border-inner)",
          background: "var(--bg-inner)",
        }}
      >
        <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--border-inner)",
                color: "var(--text-faint)",
              }}
            >
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                Time
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                TWD mean
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                TWD range
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                TWS mean
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                TWS range
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.time}
                style={{
                  borderBottom: "1px solid var(--border-inner)",
                  color: "var(--text-body)",
                }}
              >
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums">
                  {row.timeLabel}
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums">
                  {Math.round(row.twdMeanDeg)}°
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums">
                  {row.twdRangeLowDeg}–{row.twdRangeHighDeg}°
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono tabular-nums">
                  {Math.round(row.twsMeanKn)} kt
                </td>
                <td className="px-3 py-2 font-mono text-[11px] tabular-nums sm:text-sm">
                  {formatTwsRangeCell(row)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p
        className="mt-2 text-[10px]"
        style={{ color: "var(--text-faint)" }}
      >
        Times in America/Puerto_Rico. G = gust (max across sectors).
      </p>
    </section>
  );
}
