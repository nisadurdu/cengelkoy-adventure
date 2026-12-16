/**
 * ============================================================================
 * WGS84 (Lat/Lon) <-> Local 3D World Metric Projection & Tile Math
 * Target Bounding Box: Lat 41.0460° N – 41.0565° N | Lon 29.0480° E – 29.0560° E
 * ============================================================================
 */

export const GEO_BBOX = {
  minLat: 41.0460,
  maxLat: 41.0565,
  minLon: 29.0480,
  maxLon: 29.0560
};

export const ORIGIN = {
  lat: 41.0512,
  lon: 29.0520
};

const METERS_PER_DEG_LAT = 111055.0;
const METERS_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN.lat * Math.PI) / 180);

/**
 * Converts geographic coordinates (lat, lon) into Three.js world (x, z) meters.
 * North is -Z, East is +X.
 */
export function latLonToWorld(lat, lon) {
  return {
    x: (lon - ORIGIN.lon) * METERS_PER_DEG_LON,
    z: -(lat - ORIGIN.lat) * METERS_PER_DEG_LAT
  };
}

/**
 * Converts Three.js world (x, z) meters back to geographic (lat, lon).
 */
export function worldToLatLon(x, z) {
  return {
    lat: ORIGIN.lat - z / METERS_PER_DEG_LAT,
    lon: ORIGIN.lon + x / METERS_PER_DEG_LON
  };
}

/**
 * Computes Web Mercator Slippy Tile fractional coordinates for (lat, lon, zoom).
 */
export function latLonToTileFrac(lat, lon, zoom) {
  const n = Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}
