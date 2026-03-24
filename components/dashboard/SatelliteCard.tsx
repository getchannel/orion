"use client";

import { useState, useEffect, useMemo } from "react";
import { SourceBadge } from "./SourceBadge";

type Band = "geocolor" | "ir" | "wv";

const BAND_URL: Record<Band, string> = {
  geocolor:
    "https://cdn.star.nesdis.noaa.gov/GOES16/ABI/SECTOR/car/GEOCOLOR/latest.jpg",
  ir: "https://cdn.star.nesdis.noaa.gov/GOES16/ABI/SECTOR/car/13/latest.jpg",
  wv: "https://cdn.star.nesdis.noaa.gov/GOES16/ABI/SECTOR/car/9/latest.jpg",
};

const TIMEZONE = "America/Puerto_Rico";

function isLocalNighttime(): boolean {
  const h = new Date().toLocaleString("en-US", {
    timeZone: TIMEZONE,
    hour: "numeric",
    hour12: false,
  });
  const hour = parseInt(h, 10);
  if (Number.isNaN(hour)) return false;
  return hour < 6 || hour >= 18;
}

function cacheBust(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}${d.getUTCMonth()}${d.getUTCDate()}${Math.floor(d.getUTCHours() / 3)}`;
}

export function SatelliteCard() {
  const [band, setBand] = useState<Band>("geocolor");
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setBand(isLocalNighttime() ? "ir" : "geocolor");
  }, []);

  const src = useMemo(
    () => `${BAND_URL[band]}?t=${cacheBust()}`,
    [band],
  );

  return (
    <section
      className="rounded-3xl p-5 backdrop-blur"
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
            Satellite
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            GOES-East Caribbean sector — visible, infrared, and water vapor
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <SourceBadge label="NOAA STAR / GOES-16" />
          <div
            className="flex overflow-hidden rounded-md text-[10px]"
            style={{ border: "1px solid var(--border-card)" }}
          >
            {(
              [
                ["geocolor", "Visible"],
                ["ir", "IR"],
                ["wv", "WV"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setBand(key);
                  setImgError(false);
                }}
                className="px-2.5 py-1 transition-colors"
                style={{
                  background:
                    band === key ? "var(--accent-fill)" : "transparent",
                  color:
                    band === key ? "var(--accent)" : "var(--text-muted)",
                  fontWeight: band === key ? 600 : 400,
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className="overflow-hidden rounded-2xl"
        style={{
          background: "var(--bg-inner)",
          border: "1px solid var(--border-inner)",
        }}
      >
        {imgError ? (
          <div
            className="flex h-48 items-center justify-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Satellite imagery temporarily unavailable.
          </div>
        ) : (
          <img
            src={src}
            alt={`GOES-East Caribbean ${band}`}
            className="w-full"
            style={{ maxHeight: 520, objectFit: "contain" }}
            onError={() => setImgError(true)}
          />
        )}
        <div
          className="px-3 py-2 text-[10px]"
          style={{
            color: "var(--text-faint)",
            borderTop: "1px solid var(--border-inner)",
          }}
        >
          Auto-starts IR overnight (local {TIMEZONE}). Updates frequently from
          NOAA CDN.
        </div>
      </div>
    </section>
  );
}
