export const ST_BARTHS_BBOX = {
  north: 18.05,
  south: 17.75,
  east: -62.65,
  west: -63.05,
} as const;

/** [west, south, east, north] — format expected by generateWindTexture */
export const BBOX_ARRAY: [number, number, number, number] = [
  ST_BARTHS_BBOX.west,
  ST_BARTHS_BBOX.south,
  ST_BARTHS_BBOX.east,
  ST_BARTHS_BBOX.north,
];

/**
 * MapLibre image source corner coordinates:
 * [topLeft, topRight, bottomRight, bottomLeft]
 */
export const BBOX_IMAGE_COORDS: [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
] = [
  [ST_BARTHS_BBOX.west, ST_BARTHS_BBOX.north],
  [ST_BARTHS_BBOX.east, ST_BARTHS_BBOX.north],
  [ST_BARTHS_BBOX.east, ST_BARTHS_BBOX.south],
  [ST_BARTHS_BBOX.west, ST_BARTHS_BBOX.south],
];

/** Center of the bounding box */
export const BBOX_CENTER: [number, number] = [
  (ST_BARTHS_BBOX.west + ST_BARTHS_BBOX.east) / 2,
  (ST_BARTHS_BBOX.south + ST_BARTHS_BBOX.north) / 2,
];

/**
 * Generate a regular lat/lon grid of points covering the bounding box.
 * Defaults to 0.05° spacing → 7 × 9 = 63 points.
 */
export function generateGridPoints(
  bbox = ST_BARTHS_BBOX,
  latStep = 0.05,
  lonStep = 0.05,
): { latitude: number; longitude: number }[] {
  const points: { latitude: number; longitude: number }[] = [];
  for (let lat = bbox.south; lat <= bbox.north + 0.0001; lat += latStep) {
    for (let lon = bbox.west; lon <= bbox.east + 0.0001; lon += lonStep) {
      points.push({
        latitude: Math.round(lat * 10000) / 10000,
        longitude: Math.round(lon * 10000) / 10000,
      });
    }
  }
  return points;
}
