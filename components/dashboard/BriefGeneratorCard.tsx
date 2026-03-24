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
    const utcTime = new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
      hour12: false,
    });
    const localTime = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/Puerto_Rico",
    });
    const guidanceLine = ensemble
      ? `${forecast.model.toUpperCase()} primary, ensemble consensus, marine guidance`
      : `${forecast.model.toUpperCase()} primary, marine guidance`;

    lines.push("ST. BARTHS MARINE BRIEF");
    lines.push(dateLabel);
    lines.push(`Local ${localTime} (America/Puerto_Rico) / ${utcTime} UTC`);
    lines.push(`Window: ${TIME_PRESETS[forecast.window].label}`);
    lines.push(`Guidance: ${guidanceLine}`);
    lines.push("");
    lines.push("SYNOPTIC / PRESSURE");
    lines.push(briefing.synopticPattern);
    lines.push("");
    lines.push("GRADIENT WIND (OFFSHORE SECTORS)");
    lines.push(briefing.gradientWind);
    lines.push("");
    lines.push("WIND SUMMARY");
    lines.push(briefing.overview);
    lines.push(briefing.twsRangeLine);
    lines.push("");
    lines.push("CONDITIONS");
    lines.push(briefing.conditionsLine);
    lines.push("");
    lines.push("WIND TREND");
    briefing.keyShifts.forEach((s) => lines.push(`- ${s}`));
    lines.push("");
    lines.push("GEOGRAPHIC / LOCAL EFFECTS");
    if (briefing.geographicFacts.length > 0) {
      briefing.geographicFacts.forEach((g, i) => lines.push(`${i + 1}. ${g}`));
    } else {
      lines.push("(No geographic notes.)");
    }
    lines.push("");
    lines.push("HAZARDS");
    briefing.riskFlags.forEach((f) => lines.push(`- ${f}`));
    lines.push("");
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

  const keyFacts = useMemo(
    () => [
      briefing.overview,
      ...briefing.keyShifts.slice(0, 2),
      ...briefing.geographicFacts.slice(0, 2),
      briefing.conditionsLine,
      briefing.confidence,
      briefing.twsRangeLine,
    ],
    [briefing],
  );

  return (
    <section
      className="rounded-2xl p-6 backdrop-blur"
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
            Marine Brief
          </p>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Structured brief: synoptic, gradient wind, conditions, key facts, seas,
            and ensemble confidence.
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
        <BriefSection title="Synoptic / pressure" body={briefing.synopticPattern} />
        <BriefSection title="Gradient wind (offshore)" body={briefing.gradientWind} />
        <BriefSection title="Wind summary" body={briefing.overview} />
        <BriefSection title="TWS envelope" body={briefing.twsRangeLine} />
        <BriefSection title="Conditions" body={briefing.conditionsLine} />

        {briefing.keyShifts.length > 0 && (
          <BriefSection title="Wind trend">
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

        {briefing.geographicFacts.length > 0 && (
          <BriefSection title="Geographic / local effects">
            <ol
              className="list-inside list-decimal space-y-1"
              style={{ color: "var(--text-body)" }}
            >
              {briefing.geographicFacts.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ol>
          </BriefSection>
        )}

        <BriefSection title="Key facts (quick scan)">
          <ol
            className="list-inside list-decimal space-y-1"
            style={{ color: "var(--text-body)" }}
          >
            {keyFacts.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </BriefSection>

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
