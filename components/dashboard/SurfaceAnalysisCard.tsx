"use client";

import { useState } from "react";
import { SourceBadge } from "./SourceBadge";

const SURFACE_ANALYSIS_URL =
  "https://www.nhc.noaa.gov/tafb_latest/CAR_latest.gif";

export function SurfaceAnalysisCard() {
  const [imgError, setImgError] = useState(false);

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
            NOAA Surface Analysis
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-body)" }}>
            TAFB Caribbean surface analysis &mdash; fronts, pressure centers, wind barbs
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SourceBadge label="NHC / TAFB" />
          <a
            href="https://www.nhc.noaa.gov/tafb/"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full px-2.5 py-1 text-[10px] transition-colors"
            style={{
              border: "1px solid var(--border-card)",
              color: "var(--text-faint)",
            }}
          >
            TAFB &nearr;
          </a>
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
            Surface analysis chart temporarily unavailable.
          </div>
        ) : (
          <img
            src={`${SURFACE_ANALYSIS_URL}?t=${cacheBust()}`}
            alt="NOAA TAFB Caribbean Surface Analysis"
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
          Caribbean tropical surface analysis. Updated ~4&times;/day (00Z, 06Z,
          12Z, 18Z).
        </div>
      </div>
    </section>
  );
}

function cacheBust(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}${d.getUTCMonth()}${d.getUTCDate()}${Math.floor(d.getUTCHours() / 6)}`;
}
