const AST_OFFSET = -4 * 60;

function toAST(iso: string): Date {
  const d = new Date(iso);
  const utcMs = d.getTime() + d.getTimezoneOffset() * 60_000;
  return new Date(utcMs + AST_OFFSET * 60_000);
}

/**
 * Produce a chart X-axis label from an ISO timestamp.
 * When the data spans multiple days, include the date prefix.
 */
export function chartLabel(iso: string, multiDay: boolean): string {
  const timePart = iso.includes("T")
    ? iso.split("T")[1].slice(0, 5)
    : iso.slice(11, 16);
  if (!multiDay) return timePart;
  const d = new Date(iso);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${timePart}`;
}

/** True if the hours array spans more than one UTC calendar day. */
export function spansMultipleDays(times: string[]): boolean {
  if (times.length < 2) return false;
  const first = times[0].slice(0, 10);
  const last = times[times.length - 1].slice(0, 10);
  return first !== last;
}

/** "3m ago", "just now", etc. */
export function formatAge(iso: string): string {
  const ago = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (ago < 2) return "just now";
  if (ago < 60) return `${ago}m ago`;
  return `${Math.floor(ago / 60)}h ${ago % 60}m ago`;
}

/** "Tue Mar 10, 14:32 AST" */
export function formatTimestamp(iso: string): string {
  const d = toAST(iso);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${days[d.getDay()]} ${months[d.getMonth()]} ${d.getDate()}, ${hh}:${mm} AST`;
}

/** "14:32 AST" — time only with zone. */
export function formatTimeAST(iso: string): string {
  const d = toAST(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} AST`;
}

/** "Mar 10" — short date without year. */
export function formatShortDate(iso: string): string {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const d = new Date(iso);
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Mar 10 – Mar 12" or "Mar 10" if same day. */
export function formatDateRange(times: string[]): string {
  if (times.length === 0) return "";
  const first = formatShortDate(times[0]);
  const last = formatShortDate(times[times.length - 1]);
  return first === last ? first : `${first} – ${last}`;
}
