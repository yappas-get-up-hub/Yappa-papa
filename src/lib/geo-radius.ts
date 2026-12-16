/** Mean statute miles per degree of latitude (WGS84 approximation). */
const MILES_PER_DEGREE_LAT = 69.172;

/** Half-width / half-height of a square covering `radiusMiles` around `lat`. */
export function radiusCornerDeltas(
  lat: number,
  radiusMiles: number,
): { latDelta: number; lngDelta: number } {
  const latDelta = radiusMiles / MILES_PER_DEGREE_LAT;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const lngDelta = radiusMiles / (MILES_PER_DEGREE_LAT * Math.max(cosLat, 0.01));
  return { latDelta, lngDelta };
}
