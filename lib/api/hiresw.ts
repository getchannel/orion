/**
 * HIRESW ARW 5km Puerto Rico/Caribbean — NOMADS GRIB2 client
 *
 * This is the closest publicly available equivalent to the experimental
 * HRRR_CAR model. HIRESW ARW 5km covers the eastern Caribbean including
 * St. Barths at 5km resolution, updated every 6 hours (00Z/06Z/12Z/18Z),
 * 60-hour forecast range.
 *
 * Data source: NOAA NOMADS HIRESW grib filter
 * https://nomads.ncep.noaa.gov/cgi-bin/filter_hirespr.pl
 *
 * The HRRR_CAR experimental model at rapidrefresh.noaa.gov/hrrr/CARIBBEAN/
 * runs on NOAA's internal "jet" cluster and its raw GRIB2 data is not
 * publicly accessible via HTTP. HIRESW ARW is its operational-track equivalent.
 */

import type { ForecastWindow } from "@/lib/types/forecast";

const NOMADS_FILTER = "https://nomads.ncep.noaa.gov/cgi-bin/filter_hirespr.pl";

/**
 * St. Barths subregion — tight bounding box to keep downloads small (~2KB/file).
 * HIRESW ARW uses 0-360 longitude convention (lo1≈283°), so coordinates must
 * use 0-360 here or the NOMADS filter returns 0 bytes.
 */
const SUBREGION = { left: 296.5, right: 298.0, top: 18.5, bottom: 17.0 };

export type HireswHour = {
  time: string;
  windSpeedKn: number;
  windDirectionDeg: number;
  fcstHour: number;
  runTime: string;
};

export type HireswForecast = {
  runTime: string;
  generatedAt: string;
  hours: HireswHour[];
  experimental: true;
  source: "hiresw_arw_5km_pr";
  note: string;
};

/** Fetch HIRESW 5km ARW forecast for a lat/lon point. */
export async function getHireswForecast(
  lat: number,
  lon: number,
  window: ForecastWindow = "today",
): Promise<HireswForecast> {
  const runInfo = await findLatestRun();
  if (!runInfo) {
    throw new Error("No HIRESW run found on NOMADS");
  }

  // HIRESW runs to 60 hours; use the full range for longer windows
  const maxHour =
    window === "next6h" ? 6 :
    window === "today" ? 24 :
    window === "tomorrow" ? 48 :
    60; // regatta / 7d — full HIRESW range
  const fcstHours = Array.from({ length: maxHour + 1 }, (_, i) => i);

  const results = await throttledFetch(
    fcstHours,
    async (fh) => {
      try {
        const buf = await fetchGrib2(runInfo.dateStr, runInfo.cycleZ, fh);
        const wind = parseGrib2WindAtPoint(buf, lat, lon);
        if (!wind) return null;
        return { fh, wind };
      } catch {
        return null;
      }
    },
    4,
  );

  const runDt = new Date(`${runInfo.dateStr.slice(0, 4)}-${runInfo.dateStr.slice(4, 6)}-${runInfo.dateStr.slice(6, 8)}T${String(runInfo.cycleZ).padStart(2, "0")}:00:00Z`);

  const hours: HireswHour[] = results
    .filter((r): r is { fh: number; wind: { speedMs: number; dirDeg: number } } => r !== null)
    .map(({ fh, wind }) => {
      const dt = new Date(runDt.getTime() + fh * 3600_000);
      return {
        time: dt.toISOString().slice(0, 16),
        windSpeedKn: Math.round(wind.speedMs * 1.944 * 10) / 10,
        windDirectionDeg: Math.round(wind.dirDeg),
        fcstHour: fh,
        runTime: `${runInfo.dateStr} ${String(runInfo.cycleZ).padStart(2, "0")}Z`,
      };
    });

  return {
    runTime: `${runInfo.dateStr} ${String(runInfo.cycleZ).padStart(2, "0")}Z`,
    generatedAt: new Date().toISOString(),
    hours,
    experimental: true,
    source: "hiresw_arw_5km_pr",
    note: "HIRESW WRF-ARW 5km Caribbean (NOAA NOMADS). Publicly available research-grade 5km model — closest Caribbean equivalent to HRRR_CAR.",
  };
}

// ────────────────────── NOMADS discovery ──────────────────────

type RunInfo = { dateStr: string; cycleZ: number };

async function findLatestRun(): Promise<RunInfo | null> {
  const now = new Date();
  const utcHour = now.getUTCHours();

  const cycles = [18, 12, 6, 0];
  const availableCycles = cycles.filter((c) => c <= utcHour - 2);

  for (const cycle of availableCycles) {
    const dateStr = formatDateStr(now);
    if (await runExists(dateStr, cycle)) {
      return { dateStr, cycleZ: cycle };
    }
  }

  // Try yesterday's 18Z
  const yesterday = new Date(now.getTime() - 86400_000);
  const ydStr = formatDateStr(yesterday);
  if (await runExists(ydStr, 18)) {
    return { dateStr: ydStr, cycleZ: 18 };
  }

  return null;
}

async function runExists(dateStr: string, cycleZ: number): Promise<boolean> {
  const cycleStr = String(cycleZ).padStart(2, "0");
  const testFile = `hiresw.t${cycleStr}z.arw_5km.f01.pr.grib2`;
  const url = buildFilterUrl(dateStr, testFile, 1, true);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5_000);
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

// ────────────────────── NOMADS fetch ──────────────────────

async function fetchGrib2(
  dateStr: string,
  cycleZ: number,
  fcstHour: number,
): Promise<Buffer> {
  const cycleStr = String(cycleZ).padStart(2, "0");
  const fhStr = String(fcstHour).padStart(2, "0");
  const filename = `hiresw.t${cycleStr}z.arw_5km.f${fhStr}.pr.grib2`;
  const url = buildFilterUrl(dateStr, filename, fcstHour, false);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`NOMADS ${res.status} for ${filename}`);
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  } finally {
    clearTimeout(timeout);
  }
}

function buildFilterUrl(
  dateStr: string,
  filename: string,
  _fcstHour: number,
  headOnly: boolean,
): string {
  const url = new URL(NOMADS_FILTER);
  // Pass literal "/" so URLSearchParams encodes it to "%2F" (not double-encoded "%252F")
  url.searchParams.set("dir", `/hiresw.${dateStr}`);
  url.searchParams.set("file", filename);

  if (!headOnly) {
    url.searchParams.set("var_UGRD", "on");
    url.searchParams.set("var_VGRD", "on");
    url.searchParams.set("lev_10_m_above_ground", "on");
    url.searchParams.set("subregion", "");
    url.searchParams.set("leftlon", String(SUBREGION.left));
    url.searchParams.set("rightlon", String(SUBREGION.right));
    url.searchParams.set("toplat", String(SUBREGION.top));
    url.searchParams.set("bottomlat", String(SUBREGION.bottom));
  }

  return url.toString();
}

// ────────────────────── GRIB2 simple-packing decoder ──────────────────────

type GridDef = {
  ni: number;
  nj: number;
  la1: number;
  lo1: number;
  di: number;
  dj: number;
};

type DataRep = {
  refValue: number;
  binaryScale: number;
  decimalScale: number;
  nbits: number;
};

type Grib2Message = {
  paramCategory: number;
  paramNumber: number;
  grid: GridDef;
  rep: DataRep;
  data: Float64Array;
};

type WindAtPoint = { speedMs: number; dirDeg: number } | null;

/**
 * Parse a GRIB2 buffer containing U and V wind components at 10m.
 * Returns wind speed (m/s) and direction (degrees from) at the nearest grid
 * point to the requested lat/lon.
 *
 * Supports only grid_simple packing (template 0), lat/lon grid (template 0).
 * This covers all HIRESW ARW surface wind files.
 */
export function parseGrib2WindAtPoint(
  buf: Buffer,
  lat: number,
  lon: number,
): WindAtPoint {
  const messages = parseGrib2Messages(buf);
  if (messages.length < 2) return null;

  // UGRD: discipline=0, category=2, parameter=2
  // VGRD: discipline=0, category=2, parameter=3
  const uMsg = messages.find((m) => m.paramCategory === 2 && m.paramNumber === 2);
  const vMsg = messages.find((m) => m.paramCategory === 2 && m.paramNumber === 3);
  if (!uMsg || !vMsg) return null;

  const grid = uMsg.grid;

  // Find nearest grid index
  const lonGrib = lon < 0 ? lon + 360 : lon;
  const colF = (lonGrib - grid.lo1) / grid.di;
  const rowF = (lat - grid.la1) / grid.dj;
  const col = Math.round(clamp(colF, 0, grid.ni - 1));
  const row = Math.round(clamp(rowF, 0, grid.nj - 1));
  const idx = row * grid.ni + col;

  if (idx < 0 || idx >= uMsg.data.length || idx >= vMsg.data.length) return null;

  const u = uMsg.data[idx];
  const v = vMsg.data[idx];

  if (!isFinite(u) || !isFinite(v)) return null;

  const speedMs = Math.sqrt(u * u + v * v);
  // Meteorological convention: direction wind is coming FROM.
  // atan2(u,v) gives the heading the wind is blowing *toward* (clockwise from N).
  // Adding 180° converts to the direction it is coming *from*.
  const dirDeg = ((Math.atan2(u, v) * (180 / Math.PI) + 180) + 360) % 360;

  return { speedMs, dirDeg };
}

function parseGrib2Messages(buf: Buffer): Grib2Message[] {
  const messages: Grib2Message[] = [];
  let offset = 0;

  while (offset < buf.length - 16) {
    // Scan for GRIB magic bytes
    if (
      buf[offset] !== 0x47 ||
      buf[offset + 1] !== 0x52 ||
      buf[offset + 2] !== 0x49 ||
      buf[offset + 3] !== 0x42
    ) {
      offset++;
      continue;
    }

    if (buf[offset + 7] !== 2) {
      offset += 8;
      continue;
    }

    const hi = buf.readUInt32BE(offset + 8);
    const lo = buf.readUInt32BE(offset + 12);
    const totalLength = hi * 0x100000000 + lo;
    if (totalLength < 16 || totalLength > 10_000_000) {
      offset += 4;
      continue;
    }

    const msgEnd = offset + totalLength;
    let pos = offset + 16;

    let grid: GridDef | null = null;
    let rep: DataRep | null = null;
    let paramCategory = 0;
    let paramNumber = 0;

    while (pos < msgEnd - 4) {
      if (
        buf[pos] === 0x37 &&
        buf[pos + 1] === 0x37 &&
        buf[pos + 2] === 0x37 &&
        buf[pos + 3] === 0x37
      ) {
        break;
      }

      if (pos + 5 > msgEnd) break;
      const sLen = buf.readUInt32BE(pos);
      if (sLen < 5 || pos + sLen > msgEnd) break;
      const sNum = buf[pos + 4];

      switch (sNum) {
        case 3:
          grid = parseSection3(buf, pos);
          break;
        case 4:
          paramCategory = buf[pos + 9] ?? 0;
          paramNumber = buf[pos + 10] ?? 0;
          break;
        case 5:
          rep = parseSection5(buf, pos);
          break;
        case 7:
          if (rep && grid) {
            const data = parseSection7(buf, pos, rep, grid.ni * grid.nj);
            if (data) {
              messages.push({ paramCategory, paramNumber, grid, rep, data });
            }
          }
          break;
      }

      pos += sLen;
    }

    offset = msgEnd;
  }

  return messages;
}

function parseSection3(buf: Buffer, pos: number): GridDef | null {
  if (buf.length < pos + 72) return null;
  const tmpl = buf.readUInt16BE(pos + 12);
  if (tmpl !== 0) return null;

  const ni = buf.readUInt32BE(pos + 30);
  const nj = buf.readUInt32BE(pos + 34);
  const la1Raw = buf.readUInt32BE(pos + 46);
  const lo1Raw = buf.readUInt32BE(pos + 50);
  const diRaw = buf.readUInt32BE(pos + 63);
  const djRaw = buf.readUInt32BE(pos + 67);

  // Angles stored as micro-degrees (×1e6)
  const la1 = toSignedDeg(la1Raw);
  const lo1 = toSignedDeg(lo1Raw);
  const di = diRaw / 1_000_000;
  const dj = djRaw / 1_000_000;

  return { ni, nj, la1, lo1, di, dj };
}

function parseSection5(buf: Buffer, pos: number): DataRep | null {
  if (buf.length < pos + 21) return null;
  const tmpl = buf.readUInt16BE(pos + 9);
  if (tmpl !== 0) return null;

  const refValue = buf.readFloatBE(pos + 11);
  // GRIB2 scale factors use sign-magnitude encoding (bit 15 = sign, bits 0-14 = magnitude),
  // NOT two's complement. readInt16BE would misread e.g. 0x8004 as -32764 instead of -4.
  const binaryScale = readGrib2SignMag16(buf, pos + 15);
  const decimalScale = readGrib2SignMag16(buf, pos + 17);
  const nbits = buf[pos + 19];

  return { refValue, binaryScale, decimalScale, nbits };
}

/** GRIB2 signed 16-bit: bit 15 = sign flag, bits 0-14 = unsigned magnitude. */
function readGrib2SignMag16(buf: Buffer, offset: number): number {
  const raw = buf.readUInt16BE(offset);
  return (raw & 0x8000) ? -(raw & 0x7fff) : (raw & 0x7fff);
}

function parseSection7(
  buf: Buffer,
  pos: number,
  rep: DataRep,
  nPoints: number,
): Float64Array | null {
  if (rep.nbits === 0) return null;

  const dataStart = pos + 5;
  const { refValue, binaryScale, decimalScale, nbits } = rep;

  const scale = Math.pow(2, binaryScale) / Math.pow(10, decimalScale);
  const data = new Float64Array(nPoints);

  for (let i = 0; i < nPoints; i++) {
    const packed = extractBits(buf, dataStart, i * nbits, nbits);
    data[i] = refValue + packed * scale;
  }

  return data;
}

function extractBits(
  buf: Buffer,
  bufStart: number,
  bitOffset: number,
  nbits: number,
): number {
  let value = 0;
  for (let i = 0; i < nbits; i++) {
    const absbit = bufStart * 8 + bitOffset + i;
    const byteIdx = Math.floor(absbit / 8);
    const bitInByte = 7 - (absbit % 8);
    if (byteIdx < buf.length && (buf[byteIdx] >> bitInByte) & 1) {
      value |= 1 << (nbits - 1 - i);
    }
  }
  return value;
}

function toSignedDeg(raw: number): number {
  // GRIB2 stores lat/lon as signed integers in units of 1e-6 degrees
  // High bit set = negative
  if (raw & 0x80000000) {
    return -(((raw ^ 0xffffffff) + 1) / 1_000_000);
  }
  return raw / 1_000_000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(Math.max(v, min), max);
}

// ────────────────────── Throttled fetch ──────────────────────

async function throttledFetch<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function formatDateStr(d: Date): string {
  return (
    String(d.getUTCFullYear()) +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    String(d.getUTCDate()).padStart(2, "0")
  );
}
