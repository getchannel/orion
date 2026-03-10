const COMPASS_LABELS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"] as const;

export function toCompass16(deg: number): string {
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return COMPASS_LABELS[idx];
}

export function toCompass8(deg: number): string {
  const labels = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return labels[idx];
}

export function circularMeanDeg(directions: number[]): number {
  if (directions.length === 0) return 0;
  let x = 0;
  let y = 0;
  for (const d of directions) {
    const rad = (d * Math.PI) / 180;
    x += Math.cos(rad);
    y += Math.sin(rad);
  }
  const angle = (Math.atan2(y, x) * 180) / Math.PI;
  return (angle + 360) % 360;
}

/**
 * Signed angular difference (b - a), range [-180, 180].
 * Positive = clockwise shift (veer / right in Northern Hemisphere).
 */
export function angleDelta(a: number, b: number): number {
  const d = ((b - a + 540) % 360) - 180;
  return d;
}
