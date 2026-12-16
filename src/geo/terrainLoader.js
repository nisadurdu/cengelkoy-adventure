/**
 * ============================================================================
 * Mapzen Terrain Tiles (AWS Terrarium DEM) Loader + Coastal Heightmap
 * Tile Source: https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png
 * Terrarium Formula: elevation_meters = (R * 256 + G + B / 256) - 32768
 * ============================================================================
 */

import { GEO_BBOX, latLonToTileFrac, latLonToWorld, worldToLatLon } from "./projection.js";

const TERRARIUM_ZOOM = 14;
const TERRARIUM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

/**
 * Approximates the real curving Bosphorus shoreline X (meters) at world Z.
 * West of shorelineX(z) is the Bosphorus Strait (y <= 0).
 */
export function getCoastlineX(z) {
  // Real Çengelköy -> Kuleli coastline angles slightly NNE as Z goes North (-Z)
  return -95 - z * 0.27 + Math.sin(z * 0.012) * 14;
}

/** Elevation (m) of the flat stone-paved coastal shelf, relative to sea level (y = 0). */
export const SHELF_HEIGHT = 0.65;

/**
 * Inland width (m) of the flat coastal shelf that carries the promenade, the avenue and
 * the bazaar rows. It is wide in the Çengelköy bazaar section and narrows towards Kuleli,
 * where the hillside comes close to the road (hillside retaining walls).
 */
export function getShelfWidth(z) {
  const t = Math.min(1, Math.max(0, (20 - z) / 200)); // 0 at z >= 20 ... 1 at z <= -180
  const s = t * t * (3 - 2 * t);
  return 112 - 22 * s;
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Terrain rising behind the shelf (Güzeltepe hillside). `t` = metres inland of the shelf edge.
 * North of Çengelköy a short cut-slope step is added so the hillside retaining wall has
 * something to retain.
 */
function hillside(t, x, z) {
  const ridge = Math.sin(z * 0.016) * 2.8 + Math.cos(x * 0.022 + z * 0.014) * 2.2;
  const cut = z < -60 ? 1.5 * smoothstep(0, 3, t) * Math.min(1, (-60 - z) / 60) : 0;
  return SHELF_HEIGHT + t * 0.16 + ridge * Math.min(1, t / 45) + cut;
}

/** Sea floor in front of the seawall. */
function seaFloor(off) {
  return Math.max(-8, SHELF_HEIGHT + off * 0.45);
}

/**
 * Procedural Anatolian coastal elevation model used as an instant fallback
 * if AWS Terrarium tiles are unreachable/offline.
 */
function proceduralElevation(x, z) {
  const off = x - getCoastlineX(z);
  if (off < 0) return seaFloor(off);
  const band = getShelfWidth(z);
  if (off <= band) return SHELF_HEIGHT;
  return hillside(off - band, x, z);
}

/**
 * Fetches Mapzen Terrarium PNG tiles covering GEO_BBOX and exposes sampleElevation(x, z).
 */
export async function loadTerrainElevation(timeoutMs = 2800) {
  const nw = latLonToTileFrac(GEO_BBOX.maxLat, GEO_BBOX.minLon, TERRARIUM_ZOOM);
  const se = latLonToTileFrac(GEO_BBOX.minLat, GEO_BBOX.maxLon, TERRARIUM_ZOOM);

  const minTX = Math.floor(nw.x);
  const maxTX = Math.floor(se.x);
  const minTY = Math.floor(nw.y);
  const maxTY = Math.floor(se.y);

  const tileCache = new Map();

  async function fetchTileImageData(tx, ty) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${TERRARIUM_URL}/${TERRARIUM_ZOOM}/${tx}/${ty}.png`, {
        mode: "cors",
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const bmp = await createImageBitmap(blob);
      const cvs = document.createElement("canvas");
      cvs.width = 256;
      cvs.height = 256;
      const ctx = cvs.getContext("2d");
      ctx.drawImage(bmp, 0, 0);
      return ctx.getImageData(0, 0, 256, 256).data;
    } finally {
      clearTimeout(timer);
    }
  }

  let usedLiveDEM = false;
  try {
    const jobs = [];
    for (let tx = minTX; tx <= maxTX; tx++) {
      for (let ty = minTY; ty <= maxTY; ty++) {
        jobs.push(
          fetchTileImageData(tx, ty).then((data) => {
            tileCache.set(`${tx}_${ty}`, data);
          })
        );
      }
    }
    await Promise.all(jobs);
    usedLiveDEM = tileCache.size > 0;
  } catch {
    usedLiveDEM = false;
  }

  function decodeTerrariumPixel(lat, lon) {
    const frac = latLonToTileFrac(lat, lon, TERRARIUM_ZOOM);
    const tx = Math.floor(frac.x);
    const ty = Math.floor(frac.y);
    const data = tileCache.get(`${tx}_${ty}`);
    if (!data) return null;

    const px = Math.min(255, Math.max(0, Math.floor((frac.x - tx) * 256)));
    const py = Math.min(255, Math.max(0, Math.floor((frac.y - ty) * 256)));
    const idx = (py * 256 + px) * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r * 256 + g + b / 256 - 32768;
  }

  function sampleElevation(x, z) {
    const coastX = getCoastlineX(z);
    const off = x - coastX;
    if (off < 0) return seaFloor(off);

    const band = getShelfWidth(z);
    if (off <= band) return SHELF_HEIGHT; // flat promenade / avenue shelf

    if (usedLiveDEM) {
      const { lat, lon } = worldToLatLon(x, z);
      const rawH = decodeTerrariumPixel(lat, lon);
      if (rawH !== null && Number.isFinite(rawH)) {
        const t = off - band;
        const blend = smoothstep(0, 30, t);
        const proc = hillside(t, x, z);
        const live = Math.max(SHELF_HEIGHT, rawH);
        // Blend the real DEM in gradually behind the shelf; keep the cut-slope step.
        return proc + (live - proc) * blend * 0.65;
      }
    }

    return proceduralElevation(x, z);
  }

  return {
    source: usedLiveDEM ? "Mapzen Terrarium DEM (Live)" : "Çengelköy Coastal DEM (Fallback)",
    sampleElevation
  };
}
