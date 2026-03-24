import type { ForecastModel } from "@/lib/types/forecast";

const MODEL_SOURCE_LABELS: Record<ForecastModel, string> = {
  best: "Open-Meteo Best Match",
  gfs: "Open-Meteo GFS",
  ecmwf: "Open-Meteo ECMWF",
  icon: "Open-Meteo ICON",
};

type SourceBadgeProps = {
  label?: string;
  model?: ForecastModel;
};

export function SourceBadge({ label, model }: SourceBadgeProps) {
  const text = label ?? (model ? MODEL_SOURCE_LABELS[model] : null);
  if (!text) return null;
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[10px]"
      style={{
        border: "1px solid var(--border-subtle)",
        color: "var(--text-faint)",
      }}
    >
      {text}
    </span>
  );
}
