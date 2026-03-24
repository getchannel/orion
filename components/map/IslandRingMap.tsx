"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { toCompass8 } from "@/lib/utils/wind";
import { useTheme } from "@/components/ThemeProvider";
import type { PointForecast } from "@/lib/types/forecast";
import type { MarineResponse } from "@/lib/types/marine";

type IslandRingMapProps = {
  points: PointForecast[];
  marine: MarineResponse | null;
  selectedPointId: string;
  onSelectPoint: (id: string) => void;
};

const ST_BARTHS_CENTER: [number, number] = [17.9, -62.845];

const TILE_OCEAN_BASE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}";
const TILE_OCEAN_REF =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}";
const TILE_DARK =
  "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png";
const TILE_SEAMARK =
  "https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png";
const ATTR_ESRI =
  '&copy; <a href="https://www.esri.com">Esri</a>, GEBCO, NOAA, National Geographic';
const ATTR_CARTO =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const ATTR_SEAMARK =
  '&copy; <a href="https://www.openseamap.org">OpenSeaMap</a>';

function windColor(speedKn: number): string {
  if (speedKn < 10) return "#94a3b8";
  if (speedKn < 14) return "#22d3ee";
  if (speedKn < 20) return "#0891b2";
  if (speedKn < 25) return "#d97706";
  return "#e11d48";
}

function makeArrowIcon(
  windSpeedKn: number,
  windDirDeg: number,
  _label: string,
  isSelected: boolean,
  isDark: boolean,
): L.DivIcon {
  const color = windColor(windSpeedKn);
  const size = isSelected ? 48 : 40;
  const badgeBg = isDark ? "rgba(2,6,23,0.8)" : "rgba(255,255,255,0.9)";
  const badgeBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";

  const arrowSvg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40">
      <g transform="rotate(${windDirDeg}, 20, 20)">
        <polygon points="20,4 26,28 20,24 14,28" fill="${color}" opacity="${isSelected ? 1 : 0.9}"/>
        <line x1="20" y1="24" x2="20" y2="36" stroke="${color}" stroke-width="2"/>
      </g>
    </svg>
  `;
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
      ${arrowSvg}
      <span style="
        font-size:10px;
        font-weight:600;
        color:${color};
        background:${badgeBg};
        padding:1px 4px;
        border-radius:3px;
        white-space:nowrap;
        border: 1px solid ${badgeBorder};
      ">${Math.round(windSpeedKn)} kn</span>
    </div>
  `;
  return L.divIcon({
    html,
    className: "",
    iconSize: [size + 16, size + 24],
    iconAnchor: [(size + 16) / 2, (size + 24) / 2],
    popupAnchor: [0, -(size / 2)],
  });
}

function MapController({
  selectedPointId,
  points,
}: {
  selectedPointId: string;
  points: PointForecast[];
}) {
  const map = useMap();

  useEffect(() => {
    const pt = points.find((p) => p.point.id === selectedPointId);
    if (pt) {
      map.panTo([pt.point.latitude, pt.point.longitude], {
        animate: true,
        duration: 0.5,
      });
    }
  }, [selectedPointId, points, map]);

  return null;
}

export default function IslandRingMap({
  points,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  marine: _marine,
  selectedPointId,
  onSelectPoint,
}: IslandRingMapProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "",
      iconUrl: "",
      shadowUrl: "",
    });
  }, []);

  return (
    <MapContainer
      center={ST_BARTHS_CENTER}
      zoom={11}
      style={{
        width: "100%",
        height: "100%",
        background: isDark ? "#020617" : "#f1f5f9",
      }}
      zoomControl={true}
      scrollWheelZoom={false}
      attributionControl={false}
    >
      {isDark ? (
        <TileLayer url={TILE_DARK} attribution={ATTR_CARTO} />
      ) : (
        <>
          <TileLayer url={TILE_OCEAN_BASE} attribution={ATTR_ESRI} />
          <TileLayer url={TILE_OCEAN_REF} />
        </>
      )}
      <TileLayer url={TILE_SEAMARK} attribution={ATTR_SEAMARK} opacity={0.85} />
      <MapController selectedPointId={selectedPointId} points={points} />

      {points.map(({ point, hours }) => {
        if (hours.length === 0) return null;

        const avgDir =
          hours.reduce((sum, h) => sum + h.windDirectionDeg, 0) / hours.length;
        const avgSpeed =
          hours.reduce((sum, h) => sum + h.windSpeedKn, 0) / hours.length;
        const maxGust = Math.max(...hours.map((h) => h.windGustKn));
        const isSelected = point.id === selectedPointId;
        const icon = makeArrowIcon(
          avgSpeed,
          avgDir,
          point.name,
          isSelected,
          isDark,
        );

        return (
          <Marker
            key={point.id}
            position={[point.latitude, point.longitude]}
            icon={icon}
            eventHandlers={{ click: () => onSelectPoint(point.id) }}
            zIndexOffset={isSelected ? 1000 : 0}
          >
            <Popup>
              <div
                className="min-w-[140px] rounded-md p-2"
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-heading)",
                }}
              >
                <p className="font-semibold">{point.name}</p>
                <p className="mt-1 text-xs" style={{ color: "var(--text-body)" }}>
                  {Math.round(avgSpeed)} kn {toCompass8(avgDir)} &middot; gust{" "}
                  {Math.round(maxGust)} kn
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
