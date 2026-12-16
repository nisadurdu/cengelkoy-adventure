/**
 * ============================================================================
 * Curated street network for Çengelköy – Kuleli (OpenStreetMap-style records)
 * Street names are the real OSM names; geometry is generated from the
 * shoreline-anchored layout in src/geo/layout.js so every road follows the
 * Bosphorus coast and lands exactly on its landmarks:
 *   Çengelköy Cd. → Kuleli Cd. (coastal avenue), Dere Kayığı Sk. (→ Çınaraltı terrace),
 *   Görgeç Sk. (→ İSPARK waterfront lot), Tahirpaşa Sk., Güzeltepe Cd.
 * ============================================================================
 */

import { buildStreets } from "../geo/layout.js";
import { worldToLatLon } from "../geo/projection.js";

export function createCuratedRoads() {
  return buildStreets().map((s) => ({
    id: s.id,
    name: s.name,
    highway: s.highway,
    kind: s.kind,
    lift: s.lift,
    sidewalkLift: s.sidewalkLift,
    width: s.pts.reduce((a, p) => a + p.w, 0) / s.pts.length,
    pts: s.pts,
    coords: s.pts.map((p) => {
      const ll = worldToLatLon(p.x, p.z);
      return [ll.lat, ll.lon];
    })
  }));
}

export const FALLBACK_OSM_DATA = {
  roads: createCuratedRoads(),
  parks: [],
  buildings: []
};
