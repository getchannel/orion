"use client";

import { useMemo } from "react";
import type { ForecastResponse } from "@/lib/types/forecast";
import { buildOutlookRows } from "@/lib/transforms/outlookTransform";
import { SourceBadge } from "./SourceBadge";

type OutlookCardProps = {
  forecast: ForecastResponse;
};

export function OutlookCard({ forecast }: OutlookCardProps) {
  const rows = useMemo(() => buildOutlookRows(forecast), [forecast]);

  if (rows.length === 0) return null;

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
            Multi-day outlook
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Daily wind envelope and conditions from the active forecast window
            (local America/Puerto_Rico).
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
        <table className="w-full min-w-[400px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--border-inner)",
                color: "var(--text-faint)",
              }}
            >
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                Day
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                Winds
              </th>
              <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">
                Conditions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.dayKey}
                style={{
                  borderBottom: "1px solid var(--border-inner)",
                  color: "var(--text-body)",
                }}
              >
                <td className="whitespace-nowrap px-3 py-2 font-medium">
                  {row.dayLabel}
                </td>
                <td className="px-3 py-2">{row.windSummary}</td>
                <td className="px-3 py-2">{row.conditions}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
