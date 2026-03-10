"use client";

import { useState, useCallback, useMemo } from "react";
import type { ForecastResponse } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";
import type { EnsembleResponse } from "@/lib/types/ensemble";
import { TIME_PRESETS } from "@/lib/config/presets";
import { generateBriefing } from "@/lib/transforms/briefingTransform";

type BriefGeneratorCardProps = {
  forecast: ForecastResponse;
  marine: MarineResponse | null;
  ensemble: EnsembleResponse | null;
};

export function BriefGeneratorCard({
  forecast,
  marine,
  ensemble,
}: BriefGeneratorCardProps) {
  const [copied, setCopied] = useState(false);

  const briefing = useMemo(
    () => generateBriefing(forecast, marine, ensemble),
    [forecast, marine, ensemble],
  );

  const plainText = useMemo(() => {
    const lines: string[] = [];
    const dateLabel = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
    const guidanceLine = ensemble
      ? `${forecast.model.toUpperCase()} primary, ensemble consensus, marine guidance`
      : `${forecast.model.toUpperCase()} primary, marine guidance`;

    lines.push("ST. BARTHS MORNING MARINE BRIEF");
    lines.push(dateLabel);
    lines.push(`Window: ${TIME_PRESETS[forecast.window].label}`);
    lines.push(`Guidance: ${guidanceLine}`);
    lines.push("");
    lines.push("SYNOPSIS");
    lines.push(briefing.overview);
    lines.push("");
    if (briefing.keyShifts.length > 0) {
      lines.push("WIND TREND");
      briefing.keyShifts.forEach((s) => lines.push(`- ${s}`));
      lines.push("");
    }
    if (briefing.riskFlags.length > 0) {
      lines.push("HAZARDS");
      briefing.riskFlags.forEach((f) => lines.push(`- ${f}`));
      lines.push("");
    }
    lines.push("SEAS");
    lines.push(briefing.seaState);
    lines.push("");
    lines.push("CONFIDENCE");
    lines.push(briefing.confidence);
    return lines.join("\n");
  }, [briefing, ensemble, forecast.model, forecast.window]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = plainText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [plainText]);

  return (
    <section
      className="rounded-3xl p-6 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Morning Marine Brief
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Clean copy built from primary guidance, ensemble agreement, and marine state.
          </p>
        </div>
        <button
          onClick={handleCopy}
          className="shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-colors"
          style={{
            background: "var(--bg-inner)",
            border: "1px solid var(--border-card)",
            color: "var(--text-heading)",
          }}
        >
          {copied ? "Copied" : "Copy to clipboard"}
        </button>
      </div>

      <div className="mt-5 space-y-4 text-sm leading-6">
        <BriefSection title="Synopsis" body={briefing.overview} />

        {briefing.keyShifts.length > 0 && (
          <BriefSection title="Wind Trend">
            <ul
              className="list-inside list-disc space-y-1"
              style={{ color: "var(--text-body)" }}
            >
              {briefing.keyShifts.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </BriefSection>
        )}

        {briefing.riskFlags.length > 0 && (
          <BriefSection title="Hazards">
            <ul
              className="list-inside list-disc space-y-1"
              style={{ color: "var(--text-body)" }}
            >
              {briefing.riskFlags.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </BriefSection>
        )}

        <BriefSection title="Seas" body={briefing.seaState} />
        <BriefSection title="Confidence" body={briefing.confidence} />
      </div>
    </section>
  );
}

function BriefSection({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <p
        className="text-xs font-semibold uppercase tracking-[0.16em]"
        style={{ color: "var(--text-faint)" }}
      >
        {title}
      </p>
      {body && (
        <p className="mt-1" style={{ color: "var(--text-body)" }}>
          {body}
        </p>
      )}
      {children && <div className="mt-1">{children}</div>}
    </div>
  );
}
