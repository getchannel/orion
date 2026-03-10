import type { ForecastPoint } from "@/lib/types/common";

export const ST_BARTHS_POINTS: ForecastPoint[] = [
  {
    id: "gustavia",
    name: "Gustavia",
    latitude: 17.896,
    longitude: -62.852,
    kind: "start",
  },
  {
    id: "north",
    name: "North Offshore",
    latitude: 17.98,
    longitude: -62.84,
    kind: "north",
  },
  {
    id: "east",
    name: "East Offshore",
    latitude: 17.91,
    longitude: -62.74,
    kind: "east",
  },
  {
    id: "south",
    name: "South Offshore",
    latitude: 17.82,
    longitude: -62.84,
    kind: "south",
  },
  {
    id: "west",
    name: "West Leeward",
    latitude: 17.9,
    longitude: -62.95,
    kind: "west",
  },
  {
    id: "ne",
    name: "Northeast Sector",
    latitude: 17.98,
    longitude: -62.76,
    kind: "offshore",
  },
  {
    id: "se",
    name: "Southeast Sector",
    latitude: 17.83,
    longitude: -62.76,
    kind: "offshore",
  },
  {
    id: "nw",
    name: "Northwest Sector",
    latitude: 17.98,
    longitude: -62.92,
    kind: "offshore",
  },
];
