export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface LocalPoint {
  x: number;
  z: number;
}

/**
 * Scene origin. Chennai Central is roughly 2.5 km north-east of this point;
 * using the middle of the network keeps floating point precision comfortable
 * while still allowing 1 scene unit == 1 metre.
 */
export const CITY_ORIGIN: GeoPoint = { lat: 13.05, lon: 80.22 };

const METERS_PER_DEG_LAT = 110_574;
const METERS_PER_DEG_LON_AT_EQUATOR = 111_320;

export function metersPerDegreeLon(lat: number): number {
  return METERS_PER_DEG_LON_AT_EQUATOR * Math.cos((lat * Math.PI) / 180);
}

/** Project a WGS84 coordinate to local scene metres (north = -Z). */
export function projectToScene(point: GeoPoint, origin: GeoPoint = CITY_ORIGIN): LocalPoint {
  const x = (point.lon - origin.lon) * metersPerDegreeLon(origin.lat);
  const z = -(point.lat - origin.lat) * METERS_PER_DEG_LAT;
  return { x, z };
}

/** Inverse of {@link projectToScene}. */
export function unprojectFromScene(point: LocalPoint, origin: GeoPoint = CITY_ORIGIN): GeoPoint {
  const lat = origin.lat - point.z / METERS_PER_DEG_LAT;
  const lon = origin.lon + point.x / metersPerDegreeLon(origin.lat);
  return { lat, lon };
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = lat2 - lat1;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distance2D(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Compass bearing in degrees (0 = north, 90 = east) between two geo points. */
export function bearingDegrees(from: GeoPoint, to: GeoPoint): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLon = ((to.lon - from.lon) * Math.PI) / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function isWithinChennaiBounds(point: GeoPoint): boolean {
  return point.lat >= 12.7 && point.lat <= 13.4 && point.lon >= 79.9 && point.lon <= 80.5;
}
