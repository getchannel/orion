/**
 * NHC Offshore Waters Forecast — Caribbean / Tropical N Atlantic.
 *
 * Product: FZNT23 KNHC / OFFNT3 (MIAOFFNT3)
 * Source:  NWS National Hurricane Center, Miami FL
 * URL:     https://www.nhc.noaa.gov/text/MIAOFFNT3.shtml
 *
 * St. Barths (17.9°N, 62.85°W) falls in zone AMZ051 —
 * Offshore Waters Leeward Islands.
 */

const NHC_OFFSHORE_URL =
  "https://www.nhc.noaa.gov/text/MIAOFFNT3.shtml";

const TARGET_ZONE = "AMZ051";

export type OffshorePeriod = {
  label: string;
  wind: string;
  seas: string;
  windSpeedMinKn: number | null;
  windSpeedMaxKn: number | null;
  windDirStr: string | null;
  startTime: string;
  endTime: string;
  extra?: string;
};

export type OffshoreZoneForecast = {
  zone: string;
  title: string;
  issuedAt: string;
  issuedIso: string;
  synopsis: string | null;
  periods: OffshorePeriod[];
  warnings: string[];
  raw: string;
};

export async function getOffshoreZoneForecast(): Promise<OffshoreZoneForecast | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(NHC_OFFSHORE_URL, {
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;

    const html = await res.text();
    return parseOffshoreProduct(html);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<pre[^>]*>/gi, "")
    .replace(/<\/pre>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\r/g, "");
}

function parseOffshoreProduct(html: string): OffshoreZoneForecast | null {
  const text = stripHtml(html);

  const zonePattern = new RegExp(
    `(${TARGET_ZONE}-\\d+-[\\s\\S]*?)(?=\\n\\$\\$)`,
  );
  const match = text.match(zonePattern);
  if (!match) return null;

  const block = match[1].trim();
  const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);

  const titleLines: string[] = [];
  let issuedAt = "";
  let bodyStart = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\d{3,4}\s+(AM|PM)\s+\w+\s+\w+\s+\w+\s+\d+/i.test(line)) {
      issuedAt = line;
      bodyStart = i + 1;
      break;
    }
    if (i > 0) titleLines.push(line);
  }

  const title =
    titleLines.join(" ").replace(/\s+/g, " ").trim() ||
    "Offshore Waters Leeward Islands";

  const issuedIso = parseIssuedTime(issuedAt);
  const issueDate = new Date(issuedIso);

  const warnings: string[] = [];
  const rawPeriods: { label: string; text: string }[] = [];

  const bodyLines = lines.slice(bodyStart);
  let currentLabel: string | null = null;
  let accum: string[] = [];

  for (const line of bodyLines) {
    if (/^\.{3}[A-Z\s]+\.{3}$/i.test(line)) {
      warnings.push(line.replace(/^\.{3}|\.{3}$/g, "").trim());
      continue;
    }

    const periodMatch = line.match(/^\.([A-Z][A-Z\s/]+)\.\.\./);
    if (periodMatch) {
      if (currentLabel) {
        rawPeriods.push({ label: currentLabel, text: accum.join(" ").replace(/\s+/g, " ").trim() });
      }
      currentLabel = periodMatch[1].trim();
      accum = [line.replace(/^\.[A-Z][A-Z\s/]+\.\.\./, "").trim()];
    } else if (currentLabel) {
      accum.push(line);
    }
  }
  if (currentLabel) {
    rawPeriods.push({ label: currentLabel, text: accum.join(" ").replace(/\s+/g, " ").trim() });
  }

  const periods = rawPeriods.map((rp, i) =>
    buildPeriod(rp.label, rp.text, issueDate, i),
  );

  const synopsisMatch = text.match(
    /\.SYNOPSIS\.\.\.([\s\S]*?)(?=\n\$\$|\nAMZ)/,
  );
  const synopsis = synopsisMatch
    ? synopsisMatch[1].replace(/\s+/g, " ").trim()
    : null;

  return {
    zone: TARGET_ZONE,
    title,
    issuedAt,
    issuedIso,
    synopsis,
    periods,
    warnings,
    raw: block,
  };
}

/**
 * Parse the NHC issue time string into an ISO 8601 timestamp.
 * e.g. "1050 AM EDT Tue Mar 10 2026" → "2026-03-10T14:50:00Z"
 */
function parseIssuedTime(raw: string): string {
  const m = raw.match(
    /(\d{3,4})\s+(AM|PM)\s+(\w+)\s+\w+\s+(\w+)\s+(\d+)\s+(\d{4})/i,
  );
  if (!m) return new Date().toISOString();

  const [, timeStr, ampm, tz, monthStr, dayStr, yearStr] = m;
  const months: Record<string, number> = {
    Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
    Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
  };

  const hhmm = timeStr.padStart(4, "0");
  let hours = parseInt(hhmm.slice(0, 2), 10);
  const mins = parseInt(hhmm.slice(2), 10);

  if (ampm.toUpperCase() === "PM" && hours < 12) hours += 12;
  if (ampm.toUpperCase() === "AM" && hours === 12) hours = 0;

  const tzOffsets: Record<string, number> = {
    EDT: -4, EST: -5, CDT: -5, CST: -6, AST: -4, AT: -4,
  };
  const offsetHours = tzOffsets[tz.toUpperCase()] ?? -4;

  const d = new Date(Date.UTC(
    parseInt(yearStr, 10),
    months[monthStr] ?? 0,
    parseInt(dayStr, 10),
    hours - offsetHours,
    mins,
  ));
  return d.toISOString();
}

/**
 * NHC forecast periods use AST (UTC-4). Day periods run 06:00–18:00 AST,
 * night periods 18:00–06:00 AST.
 *
 * Period sequencing: TODAY, TONIGHT, then named day/night pairs advancing
 * forward from the issue date.
 */
function periodTimeRange(
  label: string,
  issueDate: Date,
  index: number,
): { start: string; end: string } {
  const isNight = /NIGHT/i.test(label);
  const isToday = /^TODAY$/i.test(label);
  const isTonight = /^TONIGHT$/i.test(label);

  const issueUtcDate = new Date(Date.UTC(
    issueDate.getUTCFullYear(),
    issueDate.getUTCMonth(),
    issueDate.getUTCDate(),
  ));

  if (isToday) {
    const start = new Date(issueUtcDate.getTime() + 10 * 3600_000); // 06 AST = 10 UTC
    const end = new Date(issueUtcDate.getTime() + 22 * 3600_000);   // 18 AST = 22 UTC
    return { start: start.toISOString(), end: end.toISOString() };
  }

  if (isTonight) {
    const start = new Date(issueUtcDate.getTime() + 22 * 3600_000); // 18 AST = 22 UTC
    const end = new Date(issueUtcDate.getTime() + 34 * 3600_000);   // 06 AST next day = 10 UTC +1d
    return { start: start.toISOString(), end: end.toISOString() };
  }

  // Named periods: count day offsets from the issue date.
  // After TODAY/TONIGHT (index 0,1), each pair of day/night = 1 calendar day.
  const dayOffset = Math.floor((index - (isNight ? 1 : 0)) / 2) + 1;
  const baseMs = issueUtcDate.getTime() + dayOffset * 86_400_000;

  if (isNight) {
    const start = new Date(baseMs + 22 * 3600_000);
    const end = new Date(baseMs + 34 * 3600_000);
    return { start: start.toISOString(), end: end.toISOString() };
  }

  const start = new Date(baseMs + 10 * 3600_000);
  const end = new Date(baseMs + 22 * 3600_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

function parseWindSpeeds(text: string): {
  min: number | null;
  max: number | null;
  dir: string | null;
} {
  // Match patterns like "E winds 15 to 20 kt", "NE to E winds 10 kt",
  // "E winds 10 to 15 kt"
  const rangeMatch = text.match(
    /([NESW]{1,2}(?:\s+to\s+[NESW]{1,2})?)\s+winds?\s+(\d+)\s+to\s+(\d+)\s+kt/i,
  );
  if (rangeMatch) {
    return {
      dir: rangeMatch[1].trim(),
      min: parseInt(rangeMatch[2], 10),
      max: parseInt(rangeMatch[3], 10),
    };
  }

  // Single speed: "E winds 15 kt"
  const singleMatch = text.match(
    /([NESW]{1,2}(?:\s+to\s+[NESW]{1,2})?)\s+winds?\s+(\d+)\s+kt/i,
  );
  if (singleMatch) {
    const spd = parseInt(singleMatch[2], 10);
    return { dir: singleMatch[1].trim(), min: spd, max: spd };
  }

  return { min: null, max: null, dir: null };
}

function buildPeriod(
  label: string,
  text: string,
  issueDate: Date,
  index: number,
): OffshorePeriod {
  const windMatch = text.match(
    /([NESW]{1,2}(?:\s+to\s+[NESW]{1,2})?\s+winds?\s+\d[\d\s\w]+kt)/i,
  );
  const seasMatch = text.match(/seas?\s+(\d[\d\s\w]+ft)/i);
  const { min, max, dir } = parseWindSpeeds(text);
  const { start, end } = periodTimeRange(label, issueDate, index);

  return {
    label,
    wind: windMatch ? windMatch[1].trim() : text,
    seas: seasMatch ? `Seas ${seasMatch[1].trim()}` : "",
    windSpeedMinKn: min,
    windSpeedMaxKn: max,
    windDirStr: dir,
    startTime: start,
    endTime: end,
    extra:
      text.includes("showers") || text.includes("tstms")
        ? text
            .match(
              /(scattered|isolated|numerous)?\s*(showers|tstms|thunderstorms)/i,
            )?.[0]
            ?.trim()
        : undefined,
  };
}
