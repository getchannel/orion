"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { RaceWindowCard, type RaceWindowSummary } from "./RaceWindowCard";
import {
  ConditionsSummaryCard,
  ConditionsWarningBanner,
} from "./ConditionsSummaryCard";
import { RaceTableCard } from "./RaceTableCard";
import { OutlookCard } from "./OutlookCard";
import { SatelliteCard } from "./SatelliteCard";
import { WindTimelineChart } from "../charts/WindTimelineChart";
import { WindShiftChart } from "../charts/WindShiftChart";
import { EnsembleFanChart } from "../charts/EnsembleFanChart";
import { EnsembleSpreadChart } from "../charts/EnsembleSpreadChart";
import { MarineStateCard } from "./MarineStateCard";
import { BriefGeneratorCard } from "./BriefGeneratorCard";
import { ObservationsCard } from "./ObservationsCard";
import { TidalCard } from "./TidalCard";

import { SurfaceAnalysisCard } from "./SurfaceAnalysisCard";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { SourceBadge } from "./SourceBadge";

const WindMapCard = dynamic(
  () => import("./WindMapCard").then((m) => ({ default: m.WindMapCard })),
  { ssr: false },
);

import { ThemeToggle } from "../ThemeToggle";
import { TIME_PRESETS, FORECAST_WINDOWS } from "@/lib/config/presets";
import { scoreSquallRisk } from "@/lib/scoring/squallRisk";
import { buildConditionsSummary } from "@/lib/transforms/conditionsTransform";
import { toCompass16, circularMeanDeg } from "@/lib/utils/wind";
import type {
  ForecastModel,
  ForecastResponse,
  ForecastWindow,
  ModelOverlay,
  NhcWindBand,
} from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import type { OffshoreZoneForecast } from "@/lib/api/nhcOffshore";
import type { HireswForecast } from "@/lib/api/hiresw";

type DashboardShellProps = {
  initialForecast: ForecastResponse;
  initialMarine: MarineResponse | null;
};

const MODELS: { value: ForecastModel; label: string }[] = [
  { value: "best", label: "Best Match" },
  { value: "gfs", label: "GFS" },
  { value: "ecmwf", label: "ECMWF" },
];

const MODEL_OVERLAY_COLORS: Record<string, string> = {
  gfs: "#fb923c",
  ecmwf: "#a78bfa",
  icon: "#4ade80",
  hiresw: "#f97316",
};

const MODEL_OVERLAY_LABELS: Record<string, string> = {
  gfs: "GFS",
  ecmwf: "ECMWF",
  icon: "ICON",
  hiresw: "HIRESW 5km",
};

export function DashboardShell({ initialForecast, initialMarine }: DashboardShellProps) {
  const [forecast, setForecast] = useState(initialForecast);
  const [marine, setMarine] = useState<MarineResponse | null>(initialMarine);
  const [model, setModel] = useState<ForecastModel>(initialForecast.model);
  const [window, setWindow] = useState<ForecastWindow>(initialForecast.window);
  const [selectedPointId, setSelectedPointId] = useState(
    initialForecast.points[0]?.point.id ?? "",
  );
  const [loading, setLoading] = useState(false);
  const [windChartTab, setWindChartTab] = useState<"speed" | "direction">("speed");
  const [showAllModels, setShowAllModels] = useState(true);
  const [allModelForecasts, setAllModelForecasts] = useState<Record<string, ForecastResponse>>({});
  const [hireswForecast, setHireswForecast] = useState<HireswForecast | null>(null);
  const [showNhcOffshore, setShowNhcOffshore] = useState(true);
  const [nhcOffshore, setNhcOffshore] = useState<OffshoreZoneForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ensemble, setEnsemble] = useState<EnsembleResponse | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(async (m: ForecastModel, w: ForecastWindow, bustCache = false) => {
    setLoading(true);
    setError(null);
    const headers: HeadersInit = bustCache
      ? { "Cache-Control": "no-cache", Pragma: "no-cache" }
      : {};
    const bust = bustCache ? `&_t=${Date.now()}` : "";
    try {
      const [fRes, mRes, eRes] = await Promise.all([
        fetch(`/api/forecast?model=${m}&window=${w}${bust}`, { headers }).then(async (r) => {
          if (!r.ok) throw new Error(`Forecast: ${r.status}`);
          return r.json();
        }),
        fetch(`/api/marine?window=${w}${bust}`, { headers })
          .then(async (r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/ensemble?window=${w}${bust}`, { headers })
          .then(async (r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      if (fRes.error) {
        setError(fRes.detail ?? fRes.error);
      } else {
        setForecast(fRes);
      }
      setMarine(mRes);
      setEnsemble(eRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refetch failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    setRefreshKey((k) => k + 1);
    refetch(model, window, true);
    const bust = `_t=${Date.now()}`;
    fetch(`/api/offshore-forecast?${bust}`, {
      headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: OffshoreZoneForecast | null) => setNhcOffshore(d))
      .catch(() => null);
  }, [refetch, model, window]);

  useEffect(() => {
    fetch(`/api/ensemble?window=${window}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EnsembleResponse | null) => setEnsemble(d))
      .catch(() => null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!showNhcOffshore) return;
    fetch("/api/offshore-forecast")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: OffshoreZoneForecast | null) => setNhcOffshore(d))
      .catch(() => null);
  }, [showNhcOffshore]);

  useEffect(() => {
    if (model !== initialForecast.model || window !== initialForecast.window) {
      refetch(model, window);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, window]);

  useEffect(() => {
    if (!showAllModels) return;
    const bust = refreshKey ? `&_t=${Date.now()}` : "";
    const models = ["gfs", "ecmwf", "icon"] as const;
    Promise.all(
      models.map((m) =>
        fetch(`/api/forecast?model=${m}&window=${window}${bust}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ),
    ).then((results) => {
      const map: Record<string, ForecastResponse> = {};
      models.forEach((m, i) => {
        if (results[i] && !results[i].error) map[m] = results[i];
      });
      setAllModelForecasts(map);
    });

    fetch(`/api/hiresw?window=${window}${bust}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HireswForecast | { error: string } | null) => {
        if (d && !("error" in d)) setHireswForecast(d);
        else setHireswForecast(null);
      })
      .catch(() => setHireswForecast(null));
  }, [showAllModels, window, refreshKey]);

  const summary = useMemo(() => buildSummary(forecast, window), [forecast, window]);
  const conditions = useMemo(
    () => buildConditionsSummary(forecast, marine),
    [forecast, marine],
  );
  const selectedPoint =
    forecast.points.find((p) => p.point.id === selectedPointId) ?? forecast.points[0];

  const freshness = useMemo(() => {
    const d = new Date(forecast.generatedAt);
    const ago = Math.round((Date.now() - d.getTime()) / 60_000);
    return ago < 2 ? "just now" : `${ago}m ago`;
  }, [forecast.generatedAt]);

  const overlays = useMemo<ModelOverlay[] | undefined>(() => {
    if (!showAllModels || !selectedPoint) return undefined;
    const result: ModelOverlay[] = [];
    for (const m of ["gfs", "ecmwf", "icon"] as const) {
      if (m === model) continue;
      const f = allModelForecasts[m];
      if (!f) continue;
      const pt = f.points.find((p) => p.point.id === selectedPointId);
      if (!pt || pt.hours.length === 0) continue;
      result.push({
        model: m,
        label: MODEL_OVERLAY_LABELS[m],
        color: MODEL_OVERLAY_COLORS[m],
        hours: pt.hours,
      });
    }
    if (hireswForecast && hireswForecast.hours.length > 0) {
      result.push({
        model: "hiresw",
        label: MODEL_OVERLAY_LABELS["hiresw"],
        color: MODEL_OVERLAY_COLORS["hiresw"],
        hours: hireswForecast.hours.map((h) => ({
          time: h.time,
          windSpeedKn: h.windSpeedKn,
          windDirectionDeg: h.windDirectionDeg,
          windGustKn: 0,
        })),
      });
    }
    return result;
  }, [showAllModels, allModelForecasts, model, selectedPointId, selectedPoint, hireswForecast]);

  const nhcBands = useMemo<NhcWindBand[] | undefined>(() => {
    if (!showNhcOffshore || !nhcOffshore || !selectedPoint) return undefined;
    const hrs = selectedPoint.hours;
    if (hrs.length === 0) return undefined;
    const chartStart = hrs[0].time;
    const chartEnd = hrs[hrs.length - 1].time;
    return nhcOffshore.periods
      .filter(
        (p) =>
          p.windSpeedMinKn != null &&
          p.windSpeedMaxKn != null &&
          p.endTime > chartStart &&
          p.startTime <= chartEnd,
      )
      .map((p) => ({
        label: p.label,
        startTime: p.startTime,
        endTime: p.endTime,
        windMinKn: p.windSpeedMinKn!,
        windMaxKn: p.windSpeedMaxKn!,
        dirStr: p.windDirStr ?? "",
      }));
  }, [showNhcOffshore, nhcOffshore, selectedPoint]);

  return (
    <main
      className="min-h-screen px-4 py-6 sm:px-6 lg:py-8"
      style={{ background: "var(--bg-gradient)" }}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5">

        {/* ── Top bar ── */}
        <header
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 backdrop-blur"
          style={{
            background: "var(--bg-header)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-3">
            <h1
              className="text-sm font-semibold tracking-tight sm:text-base"
              style={{ color: "var(--text-heading)" }}
            >
              St. Barths Navigator
            </h1>
            <span className="hidden text-xs sm:inline" style={{ color: "var(--text-faint)" }}>
              |
            </span>
            <span className="hidden text-xs sm:inline" style={{ color: "var(--text-muted)" }}>
              Bucket Race Weather
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Model picker */}
            <div
              className="flex overflow-hidden rounded-md text-xs"
              style={{ border: "1px solid var(--border-card)" }}
            >
              {MODELS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setModel(m.value)}
                  className="px-3 py-1.5 transition-colors"
                  style={{
                    background:
                      model === m.value ? "var(--accent-fill)" : "transparent",
                    color:
                      model === m.value
                        ? "var(--accent)"
                        : "var(--text-muted)",
                    fontWeight: model === m.value ? 600 : 400,
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Window picker */}
            <div
              className="flex overflow-hidden rounded-md text-xs"
              style={{ border: "1px solid var(--border-card)" }}
            >
              {FORECAST_WINDOWS.map((w) => (
                <button
                  key={w}
                  onClick={() => setWindow(w)}
                  className="px-2.5 py-1.5 transition-colors"
                  style={{
                    background:
                      window === w ? "var(--accent-fill)" : "transparent",
                    color:
                      window === w ? "var(--accent)" : "var(--text-muted)",
                    fontWeight: window === w ? 600 : 400,
                  }}
                >
                  {TIME_PRESETS[w].shortLabel}
                </button>
              ))}
            </div>

            {/* Freshness + Refresh */}
            <span
              className="rounded-full px-2.5 py-1 text-[10px]"
              style={{
                border: "1px solid var(--border-subtle)",
                color: "var(--text-faint)",
              }}
            >
              {loading ? "loading\u2026" : freshness}
            </span>

            <button
              onClick={refreshAll}
              disabled={loading}
              className="rounded-full p-1.5 transition-colors hover:opacity-80 disabled:opacity-40"
              style={{
                border: "1px solid var(--border-card)",
                color: "var(--text-muted)",
              }}
              title="Refresh all data"
            >
              <svg
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1.5 8a6.5 6.5 0 0 1 11.25-4.5M14.5 8a6.5 6.5 0 0 1-11.25 4.5" />
                <path d="M13.5 1v3.5H10M2.5 15v-3.5H6" />
              </svg>
            </button>

            {/* Ensemble confidence */}
            {ensemble && <ConfidenceBadge score={ensemble.agreementScore} />}

            {/* Theme toggle */}
            <ThemeToggle />
          </div>
        </header>

        {/* ── Loading overlay ── */}
        {loading && (
          <div
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-xs"
            style={{
              background: "var(--accent-fill)",
              border: "1px solid var(--accent-border)",
              color: "var(--accent)",
            }}
          >
            <span
              className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-t-transparent"
              style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
            />
            Fetching {model.toUpperCase()} / {TIME_PRESETS[window].label}&hellip;
          </div>
        )}

        {/* ── Error banner ── */}
        {error && !loading && (
          <div
            className="rounded-lg px-4 py-2.5 text-xs"
            style={{
              background: "var(--badge-high-bg)",
              border: "1px solid var(--badge-high-border)",
              color: "var(--badge-high-text)",
            }}
          >
            Failed to load {model.toUpperCase()}: {error}. Showing previous data.
          </div>
        )}

        <ConditionsWarningBanner conditions={conditions} />

        <ConditionsSummaryCard forecast={forecast} marine={marine} />

        {/* ── Race window summary ── */}
        <RaceWindowCard summary={summary} model={model} />

        {/* ── Wind chart (full-width, toggleable) ── */}
        {selectedPoint && (
          <div>
            <div className="mb-3 flex items-center gap-2">
              <div
                className="flex overflow-hidden rounded-md text-xs"
                style={{ border: "1px solid var(--border-card)" }}
              >
                <button
                  onClick={() => setWindChartTab("speed")}
                  className="px-3 py-1.5 transition-colors"
                  style={{
                    background:
                      windChartTab === "speed"
                        ? "var(--accent-fill)"
                        : "transparent",
                    color:
                      windChartTab === "speed"
                        ? "var(--accent)"
                        : "var(--text-muted)",
                    fontWeight: windChartTab === "speed" ? 600 : 400,
                  }}
                >
                  Wind Speed
                </button>
                <button
                  onClick={() => setWindChartTab("direction")}
                  className="px-3 py-1.5 transition-colors"
                  style={{
                    background:
                      windChartTab === "direction"
                        ? "var(--accent-fill)"
                        : "transparent",
                    color:
                      windChartTab === "direction"
                        ? "var(--accent)"
                        : "var(--text-muted)",
                    fontWeight: windChartTab === "direction" ? 600 : 400,
                  }}
                >
                  Wind Direction
                </button>
              </div>

              <button
                onClick={() => setShowAllModels(!showAllModels)}
                className="ml-auto flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors"
                style={{
                  background: showAllModels
                    ? "var(--accent-fill)"
                    : "transparent",
                  border: `1px solid ${showAllModels ? "var(--accent-border)" : "var(--border-card)"}`,
                  color: showAllModels
                    ? "var(--accent)"
                    : "var(--text-muted)",
                  fontWeight: showAllModels ? 600 : 400,
                }}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full transition-colors"
                  style={{
                    background: showAllModels
                      ? "var(--accent)"
                      : "var(--text-faint)",
                  }}
                />
                All Models
              </button>

              <button
                onClick={() => setShowNhcOffshore(!showNhcOffshore)}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors"
                style={{
                  background: showNhcOffshore
                    ? "rgba(219,39,119,0.10)"
                    : "transparent",
                  border: `1px solid ${showNhcOffshore ? "rgba(219,39,119,0.25)" : "var(--border-card)"}`,
                  color: showNhcOffshore
                    ? "#db2777"
                    : "var(--text-muted)",
                  fontWeight: showNhcOffshore ? 600 : 400,
                }}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full transition-colors"
                  style={{
                    background: showNhcOffshore
                      ? "#db2777"
                      : "var(--text-faint)",
                  }}
                />
                NHC Offshore
              </button>
            </div>
            {windChartTab === "speed" ? (
              <WindTimelineChart
                hours={selectedPoint.hours}
                pointName={selectedPoint.point.name}
                overlays={overlays}
                model={model}
                nhcBands={nhcBands}
              />
            ) : (
              <WindShiftChart
                hours={selectedPoint.hours}
                pointName={selectedPoint.point.name}
                overlays={overlays}
                model={model}
              />
            )}
          </div>
        )}

        <RaceTableCard forecast={forecast} ensemble={ensemble} />

        {/* ── Ensemble charts (full width) ── */}
        <EnsembleFanChart refreshKey={refreshKey} />
        {ensemble && ensemble.hours.length > 0 && (
          <EnsembleSpreadChart hours={ensemble.hours} generatedAt={ensemble.generatedAt} />
        )}

        {/* ── Point grid ── */}
        <section>
          <div className="mb-3 flex items-center gap-3">
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: "var(--text-faint)" }}
            >
              Sector snapshots &mdash; click to chart
            </p>
            <SourceBadge model={model} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {forecast.points.map(({ point, hours }) => {
              if (hours.length === 0) return null;

              const winds = hours.map((h) => h.windSpeedKn);
              const minW = Math.min(...winds);
              const maxW = Math.max(...winds);
              const maxG = Math.max(...hours.map((h) => h.windGustKn));
              const avgDir = circularMeanDeg(hours.map((h) => h.windDirectionDeg));
              const precipPeak = Math.max(
                ...hours.map((h) => h.precipitationProbability ?? h.precipitationMm ?? 0),
              );

              const isSelected = point.id === selectedPointId;

              return (
                <button
                  key={point.id}
                  onClick={() => setSelectedPointId(point.id)}
                  className="rounded-xl p-4 text-left transition-all"
                  style={{
                    background: isSelected
                      ? "var(--accent-fill)"
                      : "var(--bg-surface)",
                    border: isSelected
                      ? "1px solid var(--accent-border)"
                      : "1px solid var(--border-subtle)",
                    boxShadow: "var(--shadow-card)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className="truncate text-sm font-medium"
                        style={{ color: "var(--text-heading)" }}
                      >
                        {point.name}
                      </p>
                      <p
                        className="text-[10px] uppercase tracking-[0.16em]"
                        style={{ color: "var(--text-faint)" }}
                      >
                        {point.kind}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        border: "1px solid var(--border-card)",
                        color: "var(--text-body)",
                      }}
                    >
                      {toCompass16(avgDir)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <PointStat label="Wind" value={`${minW.toFixed(0)}\u2013${maxW.toFixed(0)} kn`} />
                    <PointStat label="Gust" value={`${maxG.toFixed(0)} kn`} />
                    <PointStat label="Dir" value={`${toCompass16(avgDir)} (${Math.round(avgDir)}\u00b0)`} />
                    <PointStat label="Rain" value={`${precipPeak.toFixed(0)}%`} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Animated wind map ── */}
        <WindMapCard window={window} forecastPoints={forecast.points} />

        <OutlookCard forecast={forecast} />

        {/* ── Live observations + tides ── */}
        <div className="grid gap-5 lg:grid-cols-2">
          <ObservationsCard
            modelWindKn={selectedPoint?.hours[0]?.windSpeedKn}
            modelWindDir={selectedPoint?.hours[0]?.windDirectionDeg}
            refreshKey={refreshKey}
          />
          <TidalCard refreshKey={refreshKey} />
        </div>

        {/* ── Marine ── */}
        <MarineStateCard marine={marine} />

        {/* ── NOAA Surface Analysis + NHC Offshore Forecast ── */}
        <SurfaceAnalysisCard />

        <SatelliteCard />

        {/* ── Briefing ── */}
        <BriefGeneratorCard forecast={forecast} marine={marine} ensemble={ensemble} />

        {/* ── Footer ── */}
        <footer
          className="mt-4 flex items-center justify-center gap-1.5 py-6 text-xs"
          style={{ color: "var(--text-faint)" }}
        >
          <span>Made by Peter McGrath</span>
          <span style={{ color: "var(--border-card)" }}>&middot;</span>
          <a
            href="https://mcgrathracing.com"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:underline"
            style={{ color: "var(--accent)" }}
          >
            mcgrathracing.com
          </a>
        </footer>
      </div>
    </main>
  );
}

function buildSummary(data: ForecastResponse, windowKey: ForecastWindow): RaceWindowSummary {
  const hours = data.points.flatMap((p) => p.hours);
  if (hours.length === 0) {
    return {
      avgWindKn: 0,
      minWindKn: 0,
      maxWindKn: 0,
      maxGustKn: 0,
      dominantDir: "\u2014",
      precipRiskPct: 0,
      squallRisk: "Low",
      pointsCovered: 0,
      windowLabel: TIME_PRESETS[windowKey].label,
    };
  }

  const winds = hours.map((h) => h.windSpeedKn);
  return {
    avgWindKn: winds.reduce((a, b) => a + b, 0) / winds.length,
    minWindKn: Math.min(...winds),
    maxWindKn: Math.max(...winds),
    maxGustKn: Math.max(...hours.map((h) => h.windGustKn)),
    dominantDir: toCompass16(circularMeanDeg(hours.map((h) => h.windDirectionDeg))),
    precipRiskPct: Math.max(
      ...hours.map((h) => h.precipitationProbability ?? h.precipitationMm ?? 0),
    ),
    squallRisk: scoreSquallRisk(hours),
    pointsCovered: data.points.length,
    windowLabel: TIME_PRESETS[windowKey].label,
  };
}

function PointStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p
        className="text-[10px] uppercase tracking-[0.12em]"
        style={{ color: "var(--text-faint)" }}
      >
        {label}
      </p>
      <p className="mt-0.5 font-medium" style={{ color: "var(--text-body)" }}>
        {value}
      </p>
    </div>
  );
}
