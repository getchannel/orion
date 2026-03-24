import type { RunDelta } from "@/lib/transforms/runDeltaTransform";

type RunDeltaCardProps = {
  delta: RunDelta | null;
};

/**
 * @deprecated The Run-to-Run Delta card has been removed from the dashboard.
 * This component is no longer rendered and will be deleted in a future cleanup.
 */
export function RunDeltaCard({ delta }: RunDeltaCardProps) {
  if (!delta) {
    return (
      <section
        className="rounded-2xl p-5 backdrop-blur"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-card)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--accent)" }}
        >
          Run-to-Run Delta
        </p>
        <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>
          No prior run stored. Deltas will appear after the next model refresh or
          page reload with fresh data.
        </p>
      </section>
    );
  }

  const prevDate = formatRunTime(delta.previousGeneratedAt);
  const currDate = formatRunTime(delta.currentGeneratedAt);

  return (
    <section
      className="rounded-2xl p-5 backdrop-blur"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-card)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: "var(--accent)" }}
          >
            Run-to-Run Delta
          </p>
          <p
            className="mt-1.5 text-sm font-medium"
            style={{ color: "var(--text-heading)" }}
          >
            {delta.summary}
          </p>
        </div>
        <div
          className="rounded-lg px-3 py-1.5 text-[10px]"
          style={{
            background: "var(--bg-inner)",
            border: "1px solid var(--border-inner)",
            color: "var(--text-muted)",
          }}
        >
          <span>{prevDate}</span>
          <span className="mx-1.5" style={{ color: "var(--text-faint)" }}>
            &rarr;
          </span>
          <span>{currDate}</span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] text-xs">
          <thead>
            <tr
              className="text-left text-[10px] uppercase tracking-[0.14em]"
              style={{ color: "var(--text-faint)" }}
            >
              <th className="pb-2 pr-4 font-normal">Point</th>
              <th className="pb-2 pr-4 font-normal">Speed &Delta;</th>
              <th className="pb-2 pr-4 font-normal">Dir &Delta;</th>
              <th className="pb-2 pr-4 font-normal">Gust &Delta;</th>
              <th className="pb-2 font-normal">Precip</th>
            </tr>
          </thead>
          <tbody
            className="divide-y"
            style={{
              // @ts-expect-error CSS custom property on style
              "--tw-divide-opacity": 1,
              borderColor: "var(--border-inner)",
            }}
          >
            {delta.points.map((pt) => (
              <tr key={pt.pointId} style={{ color: "var(--text-body)" }}>
                <td
                  className="py-1.5 pr-4 font-medium"
                  style={{ color: "var(--text-heading)" }}
                >
                  {pt.pointName}
                </td>
                <td
                  className="py-1.5 pr-4"
                  style={{ color: deltaColor(pt.speedDeltaKn) }}
                >
                  {formatDelta(pt.speedDeltaKn, "kn")}
                </td>
                <td
                  className="py-1.5 pr-4"
                  style={{ color: dirColor(pt.dirDeltaDeg) }}
                >
                  {formatDirDelta(pt.dirDeltaDeg)}
                </td>
                <td
                  className="py-1.5 pr-4"
                  style={{ color: deltaColor(pt.gustDeltaKn) }}
                >
                  {formatDelta(pt.gustDeltaKn, "kn")}
                </td>
                <td
                  className="py-1.5"
                  style={{ color: precipColor(pt.precipShift) }}
                >
                  {pt.precipShift}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function deltaColor(v: number): string {
  if (v > 1.5) return "var(--badge-low-text)";
  if (v < -1.5) return "var(--badge-high-text)";
  return "var(--text-muted)";
}

function dirColor(v: number): string {
  if (Math.abs(v) < 5) return "var(--text-muted)";
  return "var(--accent-amber)";
}

function precipColor(v: "earlier" | "later" | "unchanged"): string {
  if (v === "unchanged") return "var(--text-faint)";
  return "var(--accent-amber)";
}

function formatDelta(v: number, unit: string): string {
  if (Math.abs(v) < 0.05) return "\u2014";
  return `${v > 0 ? "+" : ""}${v.toFixed(1)} ${unit}`;
}

function formatDirDelta(v: number): string {
  if (Math.abs(v) < 3) return "\u2014";
  return `${v > 0 ? "+" : ""}${v.toFixed(0)}\u00b0 ${v > 0 ? "R" : "L"}`;
}

function formatRunTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch {
    return iso;
  }
}
