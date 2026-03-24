"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import Map, {
  Source,
  Layer,
  Marker,
  NavigationControl,
} from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import { generateWindTexture } from "maplibre-gl-wind";
import type { WindTextureResult } from "maplibre-gl-wind";
import { format, parseISO } from "date-fns";
import type { WindGridSnapshot } from "@/lib/api/windGrid";
import type { ForecastWindow } from "@/lib/types/forecast";
import type { PointForecast } from "@/lib/types/forecast";
import {
  BBOX_ARRAY,
  BBOX_IMAGE_COORDS,
  BBOX_CENTER,
  ST_BARTHS_BBOX,
} from "@/lib/config/boundingBox";
import { useTheme } from "@/components/ThemeProvider";
import "maplibre-gl/dist/maplibre-gl.css";

// ─── Wind speed color ramp (Windy-inspired, Beaufort-ish) ───────────────────

const COLOR_STOPS: Array<[number, [number, number, number]]> = [
  [0, [14, 60, 110]],
  [5, [0, 120, 190]],
  [10, [0, 180, 160]],
  [15, [80, 200, 80]],
  [20, [230, 220, 40]],
  [25, [240, 130, 20]],
  [30, [210, 40, 40]],
  [40, [160, 0, 200]],
];

function speedToRgb(speedKn: number): [number, number, number] {
  const stops = COLOR_STOPS;
  if (speedKn <= stops[0][0]) return stops[0][1];
  if (speedKn >= stops[stops.length - 1][0]) return stops[stops.length - 1][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [s0, c0] = stops[i];
    const [s1, c1] = stops[i + 1];
    if (speedKn >= s0 && speedKn <= s1) {
      const t = (speedKn - s0) / (s1 - s0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * t),
        Math.round(c0[1] + (c1[1] - c0[1]) * t),
        Math.round(c0[2] + (c1[2] - c0[2]) * t),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

function speedToHex(speedKn: number, alpha = 1): string {
  const [r, g, b] = speedToRgb(speedKn);
  const a = Math.round(alpha * 255);
  return `rgba(${r},${g},${b},${a / 255})`;
}

// ─── Wind heatmap image generator ───────────────────────────────────────────

function generateWindColorDataUrl(field: WindTextureResult): string {
  const { canvas: srcCanvas, imageData, uMin, uMax, vMin, vMax } = field;
  const w = srcCanvas.width;
  const h = srcCanvas.height;

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  const outData = ctx.createImageData(w, h);

  const uRange = uMax - uMin || 1;
  const vRange = vMax - vMin || 1;

  for (let i = 0; i < w * h; i++) {
    const r = imageData.data[i * 4];
    const g = imageData.data[i * 4 + 1];
    const u = (r / 255) * uRange + uMin;
    const v = (g / 255) * vRange + vMin;
    const speed = Math.sqrt(u * u + v * v);
    const [cr, cg, cb] = speedToRgb(speed);
    outData.data[i * 4] = cr;
    outData.data[i * 4 + 1] = cg;
    outData.data[i * 4 + 2] = cb;
    outData.data[i * 4 + 3] = 170; // ~67% opacity
  }

  ctx.putImageData(outData, 0, 0);
  return out.toDataURL();
}

// ─── Particle animation constants ───────────────────────────────────────────

const NUM_PARTICLES = 3000;
const MAX_AGE = 120;
// Degrees per knot per frame — tuned so 15kn gives ~25px/s at zoom 10
const SPEED_FACTOR_BASE = 0.000038;
const FADE_ALPHA = 0.04;

type Particle = {
  normLon: number; // 0-1 within bbox
  normLat: number; // 0-1 within bbox
  age: number;
};

function randomParticle(): Particle {
  return {
    normLon: Math.random(),
    normLat: Math.random(),
    age: Math.floor(Math.random() * MAX_AGE),
  };
}

// ─── Wind particle canvas overlay ───────────────────────────────────────────

type WindParticleCanvasProps = {
  mapRef: React.RefObject<MapRef | null>;
  windField: WindTextureResult | null;
};

function WindParticleCanvas({ mapRef, windField }: WindParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const windFieldRef = useRef<WindTextureResult | null>(windField);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  // Keep wind field ref current without restarting animation
  useEffect(() => {
    windFieldRef.current = windField;
  }, [windField]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    // Explicitly typed to preserve non-null narrowing inside closures
    const canvas: HTMLCanvasElement = el;

    // Initialize particles
    particlesRef.current = Array.from({ length: NUM_PARTICLES }, randomParticle);

    function getWindAt(
      normLon: number,
      normLat: number,
      field: WindTextureResult,
    ): { u: number; v: number; speed: number } {
      const { canvas: tex, imageData, uMin, uMax, vMin, vMax } = field;
      const tx = Math.round(normLon * (tex.width - 1));
      const ty = Math.round((1 - normLat) * (tex.height - 1));
      const cx = Math.max(0, Math.min(tex.width - 1, tx));
      const cy = Math.max(0, Math.min(tex.height - 1, ty));
      const idx = (cy * tex.width + cx) * 4;
      const rCh = imageData.data[idx];
      const gCh = imageData.data[idx + 1];
      const uRange = uMax - uMin || 1;
      const vRange = vMax - vMin || 1;
      const uRaw = (rCh / 255) * uRange + uMin;
      const vRaw = (gCh / 255) * vRange + vMin;
      // Negate: meteorological "from" direction → downwind "toward" direction
      return { u: -uRaw, v: -vRaw, speed: Math.sqrt(uRaw * uRaw + vRaw * vRaw) };
    }

    function resetAllParticles() {
      particlesRef.current.forEach((p) => {
        p.normLon = Math.random();
        p.normLat = Math.random();
        p.age = 0;
      });
    }

    function resize() {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext("2d");
      ctx?.scale(dpr, dpr);
      resetAllParticles();
    }

    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);
    resize();

    function frame() {
      const ctx = canvas.getContext("2d");
      const mapInstance = mapRef.current;
      const field = windFieldRef.current;
      if (!ctx || !mapInstance || !field) {
        rafRef.current = requestAnimationFrame(frame);
        return;
      }

      const zoom = mapInstance.getZoom() ?? 10;
      const speedFactor = SPEED_FACTOR_BASE / Math.pow(2, zoom - 10);

      const lonSpan = ST_BARTHS_BBOX.east - ST_BARTHS_BBOX.west;
      const latSpan = ST_BARTHS_BBOX.north - ST_BARTHS_BBOX.south;

      // Fade existing trails
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = FADE_ALPHA;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1.0;

      for (const p of particlesRef.current) {
        const lon = ST_BARTHS_BBOX.west + p.normLon * lonSpan;
        const lat = ST_BARTHS_BBOX.south + p.normLat * latSpan;

        const { u, v, speed } = getWindAt(p.normLon, p.normLat, field);

        if (speed < 0.1) {
          p.age++;
          if (p.age > MAX_AGE) {
            p.normLon = Math.random();
            p.normLat = Math.random();
            p.age = 0;
          }
          continue;
        }

        const from = mapInstance.project([lon, lat] as [number, number]);
        const newLon = lon + u * speedFactor;
        const newLat = lat + v * speedFactor;
        const to = mapInstance.project([newLon, newLat] as [number, number]);

        ctx.strokeStyle = speedToHex(speed, 0.85);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();

        p.normLon = (newLon - ST_BARTHS_BBOX.west) / lonSpan;
        p.normLat = (newLat - ST_BARTHS_BBOX.south) / latSpan;
        p.age++;

        const oob =
          p.normLon < 0 || p.normLon > 1 || p.normLat < 0 || p.normLat > 1;
        if (p.age > MAX_AGE || oob) {
          p.normLon = Math.random();
          p.normLat = Math.random();
          p.age = 0;
        }
      }

      rafRef.current = requestAnimationFrame(frame);
    }

    // Clear and reset on map pan/zoom to avoid stale trail artifacts
    const rawMap = mapRef.current?.getMap?.();
    function onMapMove() {
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      resetAllParticles();
    }
    rawMap?.on("movestart", onMapMove);

    rafRef.current = requestAnimationFrame(frame);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      rawMap?.off("movestart", onMapMove);
    };
  // mapRef is a stable ref object — intentionally not in the dep array
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        pointerEvents: "none",
        zIndex: 2,
      }}
    />
  );
}

// ─── Time label formatter ────────────────────────────────────────────────────

function formatSnapshotTime(iso: string): string {
  try {
    return format(parseISO(iso), "EEE d MMM HH:mm");
  } catch {
    return iso;
  }
}

// ─── Legend ──────────────────────────────────────────────────────────────────

function WindLegend() {
  const stops = [0, 5, 10, 15, 20, 25, 30];
  return (
    <div className="flex items-center gap-3">
      <span
        className="text-[10px] uppercase tracking-widest"
        style={{ color: "var(--text-faint)" }}
      >
        Wind (kn)
      </span>
      <div className="flex h-3 w-40 overflow-hidden rounded-full">
        {stops.slice(0, -1).map((s, i) => {
          const [r, g, b] = speedToRgb(s + 2.5);
          return (
            <div
              key={i}
              style={{ flex: 1, background: `rgb(${r},${g},${b})` }}
            />
          );
        })}
      </div>
      <div className="flex gap-2 text-[10px]" style={{ color: "var(--text-muted)" }}>
        {stops.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────

type WindMapCardProps = {
  window: ForecastWindow;
  forecastPoints: PointForecast[];
};

export function WindMapCard({ window, forecastPoints }: WindMapCardProps) {
  const mapRef = useRef<MapRef>(null);
  const [snapshots, setSnapshots] = useState<WindGridSnapshot[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windField, setWindField] = useState<WindTextureResult | null>(null);
  const [windColorUrl, setWindColorUrl] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Fetch wind grid whenever the forecast window changes
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSnapshots([]);
    setSelectedIdx(0);

    fetch(`/api/wind-grid?window=${window}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Wind grid: ${r.status}`);
        return r.json() as Promise<WindGridSnapshot[]>;
      })
      .then((data) => {
        if (!cancelled) {
          setSnapshots(data);
          setSelectedIdx(0);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [window]);

  // Generate IDW wind field texture when snapshot changes
  useEffect(() => {
    const snap = snapshots[selectedIdx];
    if (!snap) return;

    const field = generateWindTexture(
      snap.points.map((p) => ({
        lat: p.lat,
        lon: p.lon,
        speed: p.speed,
        direction: p.direction,
      })),
      { width: 128, height: 64, bounds: BBOX_ARRAY },
    );
    setWindField(field);
    setWindColorUrl(generateWindColorDataUrl(field));
  }, [snapshots, selectedIdx]);

  // Auto-play: advance snapshot every 1.5 seconds
  useEffect(() => {
    if (!playing || snapshots.length === 0) return;
    const interval = setInterval(() => {
      setSelectedIdx((i) => (i + 1) % snapshots.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [playing, snapshots.length]);

  const handleSlider = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSelectedIdx(Number(e.target.value));
      setPlaying(false);
    },
    [],
  );

  const currentTime = snapshots[selectedIdx]?.time ?? null;

  // Compute wind speed at Gustavia for the selected snapshot
  const gustaviaSnap = useMemo(() => {
    const snap = snapshots[selectedIdx];
    if (!snap) return null;
    const pt = snap.points.find(
      (p) => Math.abs(p.lat - 17.896) < 0.03 && Math.abs(p.lon - -62.852) < 0.03,
    );
    return pt ?? snap.points[Math.floor(snap.points.length / 2)];
  }, [snapshots, selectedIdx]);

  const { theme } = useTheme();
  const mapStyle = theme === "dark"
    ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
    : "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json";

  return (
    <div
      className="overflow-hidden rounded-xl"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      {/* ── Card header ── */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-full"
            style={{ background: "var(--accent-fill)" }}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
            >
              <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
              <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
              <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--text-heading)" }}>
              Wind Map
            </p>
            <p className="text-[10px] uppercase tracking-widest" style={{ color: "var(--text-faint)" }}>
              GFS &middot; St. Barths
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {gustaviaSnap && (
            <div
              className="flex items-center gap-1.5 rounded-full px-3 py-1"
              style={{ border: "1px solid var(--border-card)" }}
            >
              <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>Gustavia</span>
              <span
                className="text-xs font-semibold"
                style={{ color: `rgb(${speedToRgb(gustaviaSnap.speed).join(",")})` }}
              >
                {gustaviaSnap.speed.toFixed(0)} kn
              </span>
            </div>
          )}
          {currentTime && (
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              {formatSnapshotTime(currentTime)}
            </span>
          )}
        </div>
      </div>

      {/* ── Map ── */}
      <div className="relative" style={{ height: 460 }}>
        {(loading || !mapLoaded) && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center"
            style={{ background: "var(--bg-overlay)" }}
          >
            <div className="flex flex-col items-center gap-3">
              <div
                className="h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"
                style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
              />
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {loading ? "Fetching GFS wind grid\u2026" : "Loading map\u2026"}
              </p>
            </div>
          </div>
        )}

        {error && !loading && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center"
            style={{ background: "var(--bg-overlay)" }}
          >
            <p className="text-sm" style={{ color: "var(--badge-high-text)" }}>{error}</p>
          </div>
        )}

        <Map
          ref={mapRef}
          mapStyle={mapStyle}
          initialViewState={{
            longitude: BBOX_CENTER[0],
            latitude: BBOX_CENTER[1],
            zoom: 10.2,
          }}
          style={{ position: "absolute", inset: 0 }}
          onLoad={() => setMapLoaded(true)}
          attributionControl={false}
        >
          {/* Wind speed heatmap image layer */}
          {windColorUrl && (
            <Source
              id="wind-color"
              type="image"
              url={windColorUrl}
              coordinates={BBOX_IMAGE_COORDS}
            >
              <Layer
                id="wind-color-layer"
                type="raster"
                paint={{ "raster-opacity": 0.65 }}
              />
            </Source>
          )}

          {/* OpenSeaMap nautical seamark overlay */}
          <Source
            id="openseamap"
            type="raster"
            tiles={["https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png"]}
            tileSize={256}
          >
            <Layer
              id="openseamap-layer"
              type="raster"
              paint={{ "raster-opacity": 0.7 }}
            />
          </Source>

          {/* Named forecast point markers */}
          {forecastPoints.map(({ point, hours }) => {
            const latestHour = hours[0];
            const speed = latestHour?.windSpeedKn ?? 0;
            return (
              <Marker
                key={point.id}
                longitude={point.longitude}
                latitude={point.latitude}
                anchor="center"
              >
                <div
                  className="flex flex-col items-center gap-0.5 cursor-default"
                  title={`${point.name}: ${speed.toFixed(0)} kn`}
                >
                  <div
                    className="rounded-full border border-white/30 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-lg"
                    style={{
                      background: `rgba(${speedToRgb(speed).join(",")}, 0.85)`,
                    }}
                  >
                    {speed.toFixed(0)}
                  </div>
                  <div className="text-[9px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    {point.name.split(" ")[0]}
                  </div>
                </div>
              </Marker>
            );
          })}

          {/* Animated wind particle canvas */}
          <WindParticleCanvas mapRef={mapRef} windField={windField} />

          <NavigationControl
            position="top-right"
            style={{ marginTop: 8, marginRight: 8 }}
          />
        </Map>
      </div>

      {snapshots.length > 1 && (
        <div className="px-4 py-3" style={{ borderTop: "1px solid var(--border-subtle)" }}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setPlaying((p) => !p)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors"
              style={{
                background: "var(--bg-inner)",
                border: "1px solid var(--border-card)",
                color: "var(--text-body)",
              }}
              aria-label={playing ? "Pause" : "Play"}
            >
              {playing ? (
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
                  <rect x="3" y="2" width="3.5" height="12" rx="1" />
                  <rect x="9.5" y="2" width="3.5" height="12" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
                  <path d="M3 2l11 6-11 6z" />
                </svg>
              )}
            </button>

            {/* Slider */}
            <div className="relative flex-1">
              <input
                type="range"
                min={0}
                max={snapshots.length - 1}
                value={selectedIdx}
                onChange={handleSlider}
                className="w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-cyan-400"
                style={{ height: 4 }}
              />
              {/* Tick marks */}
              {snapshots.length <= 24 && (
                <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between px-px">
                  {snapshots.map((_, i) => (
                    <div
                      key={i}
                      className="h-1 w-px"
                    style={{
                      background: i === selectedIdx ? "var(--accent)" : "var(--border-card)",
                    }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div
              className="flex shrink-0 gap-1 text-[10px]"
              style={{ color: "var(--text-faint)" }}
            >
              <span>{snapshots[0] ? format(parseISO(snapshots[0].time), "EEE d · HH:mm") : ""}</span>
              <span>–</span>
              <span>
                {snapshots[snapshots.length - 1]
                  ? format(parseISO(snapshots[snapshots.length - 1].time), "EEE d · HH:mm")
                  : ""}
              </span>
            </div>
          </div>
        </div>
      )}

      <div
        className="flex items-center justify-between px-4 py-2.5"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <WindLegend />
        <span className="text-[10px]" style={{ color: "var(--text-faint)" }}>
          GFS &middot; Open-Meteo &middot; OpenSeaMap
        </span>
      </div>
    </div>
  );
}
