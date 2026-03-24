"use client";

import { useState, useMemo } from "react";
import type { ForecastResponse } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import {
  buildConditionsSummary,
  formatTempRangeC,
  cToF,
  type ConditionsSummary,
} from "@/lib/transforms/conditionsTransform";

export type { ConditionsSummary };

type ConditionsSummaryCardProps = {
  forecast: ForecastResponse;
  marine: MarineResponse | null;
};

export function ConditionsWarningBanner({ conditions }: { conditions: ConditionsSummary }) {
  if (conditions.warnings.length === 0) return null;
  return (
    <div
      className="rounded-xl px-4 py-3 text-sm font-medium"
      style={{
        background: "rgba(234, 179, 8, 0.12)",
        border: "1px solid rgba(234, 179, 8, 0.35)",
        color: "var(--text-heading)",
      }}
      role="alert"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
        Warning
      </p>
      <ul className="mt-1 list-inside list-disc space-y-1 text-[13px] font-normal leading-snug">
        {conditions.warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  );
}

export function ConditionsSummaryCard({ forecast, marine }: ConditionsSummaryCardProps) {
  const [useFahrenheit, setUseFahrenheit] = useState(false);
  const conditions = useMemo(
    () => buildConditionsSummary(forecast, marine),
    [forecast, marine],
  );

  const airLabel = useMemo(() => {
    if (conditions.airTempMinC == null && conditions.airTempMaxC == null) return "—";
    if (useFahrenheit) {
      if (
        conditions.airTempMinC != null &&
        conditions.airTempMaxC != null
      ) {
        const lo = cToF(conditions.airTempMinC);
        const hi = cToF(conditions.airTempMaxC);
        return `${Math.round(lo)}–${Math.round(hi)}°F`;
      }
      const c = conditions.airTempMinC ?? conditions.airTempMaxC;
      return c != null ? `${Math.round(cToF(c))}°F` : "—";
    }
    return formatTempRangeC(conditions.airTempMinC, conditions.airTempMaxC);
  }, [conditions, useFahrenheit]);

  const maxLandLabel = useMemo(() => {
    if (conditions.maxTempC == null) return "—";
    return useFahrenheit
      ? `${Math.round(cToF(conditions.maxTempC))}°F`
      : `${conditions.maxTempC.toFixed(0)}°C`;
  }, [conditions.maxTempC, useFahrenheit]);

  const sstLabel = useMemo(() => {
    if (conditions.sstMinC == null && conditions.sstMaxC == null) {
      return "SST: no marine data";
    }
    if (useFahrenheit) {
      if (conditions.sstMinC != null && conditions.sstMaxC != null) {
        return `${Math.round(cToF(conditions.sstMinC))}–${Math.round(cToF(conditions.sstMaxC))}°F`;
      }
      const c = conditions.sstMinC ?? conditions.sstMaxC;
      return c != null ? `${Math.round(cToF(c))}°F` : "—";
    }
    if (conditions.sstMinC != null && conditions.sstMaxC != null) {
      return `${conditions.sstMinC.toFixed(0)}–${conditions.sstMaxC.toFixed(0)}°C`;
    }
    const c = conditions.sstMinC ?? conditions.sstMaxC;
    return c != null ? `${c.toFixed(0)}°C` : "—";
  }, [conditions.sstMinC, conditions.sstMaxC, useFahrenheit]);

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
            Conditions
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Air temperature, SST, stability, and sky — aligned with pro briefs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUseFahrenheit(!useFahrenheit)}
          className="shrink-0 rounded-full px-3 py-1 text-[10px] font-medium transition-colors"
          style={{
            border: "1px solid var(--border-card)",
            color: "var(--text-muted)",
          }}
        >
          {useFahrenheit ? "°F" : "°C"}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CondRow label="Air temp (2 m)" value={airLabel} />
        <CondRow label="Peak 2 m temp (window)" value={maxLandLabel} />
        <CondRow label="Sea surface temp" value={sstLabel} />
        <CondRow
          label="Peak wind / gust"
          value={`${Math.round(conditions.maxWindKn)} kt / ${Math.round(conditions.maxGustKn)} kt`}
        />
      </div>

      <div
        className="mt-4 space-y-2 rounded-xl p-3 text-sm leading-relaxed"
        style={{
          background: "var(--bg-inner)",
          border: "1px solid var(--border-inner)",
          color: "var(--text-body)",
        }}
      >
        <p>{conditions.airMass}</p>
        <p>
          <span style={{ color: "var(--text-faint)" }}>Sky: </span>
          {conditions.sky}
        </p>
        <p className="text-xs" style={{ color: "var(--text-faint)" }}>
          Squall risk heuristic: {conditions.squallRisk}
        </p>
      </div>
    </section>
  );
}

function CondRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-lg px-3 py-2"
      style={{
        background: "var(--bg-inner)",
        border: "1px solid var(--border-inner)",
      }}
    >
      <p
        className="text-[10px] font-semibold uppercase tracking-wide"
        style={{ color: "var(--text-faint)" }}
      >
        {label}
      </p>
      <p className="mt-0.5 font-medium tabular-nums" style={{ color: "var(--text-heading)" }}>
        {value}
      </p>
    </div>
  );
}
