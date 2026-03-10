type ConfidenceBadgeProps = {
  score: number;
};

export function ConfidenceBadge({ score }: ConfidenceBadgeProps) {
  const { label, prefix } = getLevel(score);

  return (
    <div
      className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em]"
      style={{
        background: `var(--badge-${prefix}-bg)`,
        color: `var(--badge-${prefix}-text)`,
        border: `1px solid var(--badge-${prefix}-border)`,
      }}
      title={`Ensemble agreement score: ${score}/100`}
    >
      <span className="hidden sm:inline">Confidence</span>
      <span>{label}</span>
      <span className="text-[10px] font-normal opacity-70">{score}</span>
    </div>
  );
}

function getLevel(score: number): { label: string; prefix: string } {
  if (score >= 80) return { label: "High", prefix: "low" };
  if (score >= 50) return { label: "Fair", prefix: "mod" };
  return { label: "Low", prefix: "high" };
}
