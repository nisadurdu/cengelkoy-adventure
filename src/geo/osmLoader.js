/**
 * ============================================================================
 * OpenStreetMap Overpass API Loader with Curated Fallback
 *
 * The street network is always the curated, shoreline-anchored one (so roads, landmarks
 * and the seawall always line up). When the live Overpass API answers, its building
 * footprints are used as extra background housing on the hillside.
 * ============================================================================
 */

import { GEO_BBOX, latLonToWorld } from "./projection.js";
import { FALLBACK_OSM_DATA } from "../data/cengelkoyOsmFallback.js";

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";

export async function loadOsmNeighborhood(timeoutMs = 2800) {
  const bboxStr = `${GEO_BBOX.minLat},${GEO_BBOX.minLon},${GEO_BBOX.maxLat},${GEO_BBOX.maxLon}`;
  const query = `
    [out:json][timeout:6];
    (
      way["building"](${bboxStr});
    );
    out body;
    >;
    out skel qt;
  `;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
    const osmJson = await res.json();
    const buildings = parseBuildings(osmJson);
    if (buildings.length >= 6) {
      return {
        source: "OpenStreetMap Overpass API (Live)",
        roads: FALLBACK_OSM_DATA.roads,
        buildings,
        parks: FALLBACK_OSM_DATA.parks
      };
    }
    throw new Error("Incomplete OSM payload");
  } catch {
    return {
      source: "Çengelköy OSM GeoJSON (Cached)",
      roads: FALLBACK_OSM_DATA.roads,
      buildings: [],
      parks: FALLBACK_OSM_DATA.parks
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Overpass ways → simple oriented-nothing boxes (centre, width, depth, levels) in world metres. */
function parseBuildings(data) {
  const nodes = new Map();
  for (const el of data.elements || []) {
    if (el.type === "node") nodes.set(el.id, latLonToWorld(el.lat, el.lon));
  }
  const out = [];
  for (const el of data.elements || []) {
    if (el.type !== "way" || !el.nodes || !el.tags || !el.tags.building) continue;
    const pts = el.nodes.map((id) => nodes.get(id)).filter(Boolean);
    if (pts.length < 3) continue;
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const w = Math.max(...xs) - Math.min(...xs);
    const d = Math.max(...zs) - Math.min(...zs);
    if (w < 5 || d < 5 || w > 26 || d > 26) continue;
    const levels = Math.min(5, Math.max(2, parseInt(el.tags["building:levels"] || "3", 10) || 3));
    out.push({
      id: `osm-bldg-${el.id}`,
      center: { x: (Math.max(...xs) + Math.min(...xs)) / 2, z: (Math.max(...zs) + Math.min(...zs)) / 2 },
      w: Math.min(13, w),
      d: Math.min(15, d),
      levels
    });
  }
  return out;
}
