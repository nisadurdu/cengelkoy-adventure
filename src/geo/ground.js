/**
 * ============================================================================
 * GROUND MODEL — one source of truth for "how high is the floor at (x, z)?"
 *
 *  1. A regular heightfield is sampled once from the elevation model.
 *  2. Roads are carved into it (flat cross-section) and platforms (terrace,
 *     parking lot, forecourts) are stamped flat into it.
 *  3. The terrain mesh is built from exactly that heightfield with an explicit
 *     triangulation, and `terrainHeight(x, z)` uses the *same* triangles
 *     (barycentric interpolation) → the mesh and the query always agree.
 *  4. `height(x, z)` adds the things that sit on top of the terrain mesh:
 *     road/sidewalk surfaces, promenade, decks, piers.
 *
 * The player, the car, the camera and every prop use `height()`, so nothing can
 * sink into the green terrain or float above it.
 * ============================================================================
 */

import * as THREE from "three";
import { getCoastlineX, SHELF_HEIGHT } from "./terrainLoader.js";
import { PROMENADE_WIDTH, PROMENADE_TOP, SIDEWALK } from "./layout.js";

const smooth = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / len2 : 0;
  t = Math.min(1, Math.max(0, t));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), t, cx, cz };
}

/**
 * @param {object} opts
 * @param {{minX,maxX,minZ,maxZ}} opts.bounds
 * @param {number} opts.cell                grid cell size in metres
 * @param {(x,z)=>number} opts.sample       raw elevation model
 * @param {Array} opts.roads                [{pts:[{x,z,w}], lift, sidewalkLift}]
 * @param {Array} opts.platforms            [{x,z,hw,hd,yaw,top,baseY?,margin?,soft?,id}]
 */
export function createGround({ bounds, cell = 4, sample, roads = [], platforms = [] }) {
  const nx = Math.ceil((bounds.maxX - bounds.minX) / cell);
  const nz = Math.ceil((bounds.maxZ - bounds.minZ) / cell);
  const dx = (bounds.maxX - bounds.minX) / nx;
  const dz = (bounds.maxZ - bounds.minZ) / nz;
  const stride = nx + 1;
  const heights = new Float32Array((nx + 1) * (nz + 1));

  // ---- 1. raw heights -------------------------------------------------------
  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      heights[iz * stride + ix] = sample(bounds.minX + ix * dx, bounds.minZ + iz * dz);
    }
  }

  // ---- 2a. carve roads (flat cross-section following a smoothed centre-line) --
  const carve = new Float32Array(heights.length); // sum of weights
  const carveH = new Float32Array(heights.length); // sum of weight * height

  const roadModels = roads.map((road) => {
    // resample centre line every ~2.5 m and smooth its raw heights
    const samples = [];
    for (let i = 0; i < road.pts.length - 1; i++) {
      const a = road.pts[i];
      const b = road.pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(len / 2.5));
      for (let s = 0; s < n; s++) {
        const t = s / n;
        samples.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t });
      }
    }
    const last = road.pts[road.pts.length - 1];
    samples.push({ x: last.x, z: last.z, w: last.w });
    const raw = samples.map((s) => sample(s.x, s.z));
    const win = 5;
    samples.forEach((s, i) => {
      let sum = 0;
      let cnt = 0;
      for (let k = -win; k <= win; k++) {
        const j = i + k;
        if (j >= 0 && j < raw.length) {
          sum += raw[j];
          cnt++;
        }
      }
      s.h = sum / cnt;
    });
    return { road, samples };
  });

  for (const { samples } of roadModels) {
    const bestD = new Float32Array(heights.length).fill(1e9);
    const bestH = new Float32Array(heights.length);
    const bestHW = new Float32Array(heights.length);
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const reach = Math.max(a.w, b.w) * 0.5 + SIDEWALK + 6;
      const ixMin = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach - bounds.minX) / dx));
      const ixMax = Math.min(nx, Math.ceil((Math.max(a.x, b.x) + reach - bounds.minX) / dx));
      const izMin = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach - bounds.minZ) / dz));
      const izMax = Math.min(nz, Math.ceil((Math.max(a.z, b.z) + reach - bounds.minZ) / dz));
      for (let iz = izMin; iz <= izMax; iz++) {
        for (let ix = ixMin; ix <= ixMax; ix++) {
          const vx = bounds.minX + ix * dx;
          const vz = bounds.minZ + iz * dz;
          const r = distToSegment(vx, vz, a.x, a.z, b.x, b.z);
          const k = iz * stride + ix;
          if (r.d < bestD[k]) {
            bestD[k] = r.d;
            bestH[k] = a.h + (b.h - a.h) * r.t;
            bestHW[k] = (a.w + (b.w - a.w) * r.t) * 0.5;
          }
        }
      }
    }
    for (let k = 0; k < heights.length; k++) {
      if (bestD[k] > 1e8) continue;
      const full = bestHW[k] + SIDEWALK + 0.6;
      const blend = 5.5;
      const w = bestD[k] <= full ? 1 : 1 - smooth((bestD[k] - full) / blend);
      if (w <= 0) continue;
      carve[k] += w;
      carveH[k] += w * bestH[k];
    }
  }
  for (let k = 0; k < heights.length; k++) {
    if (carve[k] > 0) {
      const target = carveH[k] / carve[k];
      const mix = Math.min(1, carve[k]);
      heights[k] = heights[k] + (target - heights[k]) * mix;
    }
  }

  // ---- 2b. stamp platforms flat ---------------------------------------------
  const platformModels = platforms.map((p) => {
    const centerRaw = p.baseY ?? Math.max(SHELF_HEIGHT, sample(p.x, p.z));
    return {
      ...p,
      baseY: centerRaw,
      cos: Math.cos(p.yaw || 0),
      sin: Math.sin(p.yaw || 0),
      margin: p.margin ?? 5,
      soft: p.soft ?? 0.5,
      stamp: p.stamp !== false,
      r: Math.hypot(p.hw, p.hd)
    };
  });

  const toLocal = (p, x, z) => {
    const ddx = x - p.x;
    const ddz = z - p.z;
    return { lx: ddx * p.cos - ddz * p.sin, lz: ddx * p.sin + ddz * p.cos };
  };

  for (const p of platformModels) {
    if (!p.stamp) continue;
    const reach = p.r + p.margin + dx;
    const ixMin = Math.max(0, Math.floor((p.x - reach - bounds.minX) / dx));
    const ixMax = Math.min(nx, Math.ceil((p.x + reach - bounds.minX) / dx));
    const izMin = Math.max(0, Math.floor((p.z - reach - bounds.minZ) / dz));
    const izMax = Math.min(nz, Math.ceil((p.z + reach - bounds.minZ) / dz));
    for (let iz = izMin; iz <= izMax; iz++) {
      for (let ix = ixMin; ix <= ixMax; ix++) {
        const vx = bounds.minX + ix * dx;
        const vz = bounds.minZ + iz * dz;
        const { lx, lz } = toLocal(p, vx, vz);
        const ox = Math.max(Math.abs(lx) - p.hw, 0);
        const oz = Math.max(Math.abs(lz) - p.hd, 0);
        const out = Math.hypot(ox, oz);
        const w = out <= 0 ? 1 : 1 - smooth(out / p.margin);
        if (w <= 0) continue;
        const k = iz * stride + ix;
        heights[k] = heights[k] + (p.baseY - heights[k]) * w;
      }
    }
  }

  // ---- terrain triangle sampler (matches buildTerrainGeometry exactly) -----------
  function terrainHeight(x, z) {
    let fx = (x - bounds.minX) / dx;
    let fz = (z - bounds.minZ) / dz;
    fx = Math.min(nx - 1e-6, Math.max(0, fx));
    fz = Math.min(nz - 1e-6, Math.max(0, fz));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const u = fx - ix;
    const v = fz - iz;
    const k = iz * stride + ix;
    const ha = heights[k]; //           (0,0)
    const hb = heights[k + 1]; //       (1,0)
    const hc = heights[k + stride]; //  (0,1)
    const hd = heights[k + stride + 1]; // (1,1)
    // diagonal a–d: upper triangle (a,c,d) when v >= u, lower (a,d,b) otherwise
    if (v >= u) return ha + u * (hd - hc) + v * (hc - ha);
    return ha + u * (hb - ha) + v * (hd - hb);
  }

  // ---- surfaces that sit on top of the terrain ----------------------------------
  const roadSegs = [];
  for (const { road } of roadModels) {
    for (let i = 0; i < road.pts.length - 1; i++) {
      const a = road.pts[i];
      const b = road.pts[i + 1];
      roadSegs.push({
        ax: a.x,
        az: a.z,
        bx: b.x,
        bz: b.z,
        wa: a.w * 0.5,
        wb: b.w * 0.5,
        lift: road.lift,
        swLift: road.sidewalkLift,
        minX: Math.min(a.x, b.x) - a.w - 4,
        maxX: Math.max(a.x, b.x) + a.w + 4,
        minZ: Math.min(a.z, b.z) - a.w - 4,
        maxZ: Math.max(a.z, b.z) + a.w + 4
      });
    }
  }

  function roadLift(x, z) {
    let best = 0;
    for (const s of roadSegs) {
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      const r = distToSegment(x, z, s.ax, s.az, s.bx, s.bz);
      const hw = s.wa + (s.wb - s.wa) * r.t;
      let l = 0;
      if (r.d <= hw) l = s.lift;
      else if (r.d <= hw + SIDEWALK) l = s.swLift;
      else if (r.d <= hw + SIDEWALK + 0.15) l = s.swLift * (1 - (r.d - hw - SIDEWALK) / 0.15);
      if (l > best) best = l;
    }
    return best;
  }

  /** Full walkable / drivable floor height at (x, z). */
  function height(x, z) {
    let h = terrainHeight(x, z) + roadLift(x, z);

    // stone promenade strip along the seawall (hard edges, exactly like the rendered slab + curb)
    const off = x - getCoastlineX(z);
    if (off > -0.6 && off <= PROMENADE_WIDTH + 0.45) h = Math.max(h, PROMENADE_TOP);

    // decks / pads / piers: flat tops with vertical edges, matching the rendered boxes exactly
    for (const p of platformModels) {
      const ddx = x - p.x;
      const ddz = z - p.z;
      if (ddx * ddx + ddz * ddz > (p.r + 2) * (p.r + 2)) continue;
      const { lx, lz } = toLocal(p, x, z);
      if (Math.abs(lx) > p.hw || Math.abs(lz) > p.hd) continue;
      h = Math.max(h, p.top);
    }
    return h;
  }

  /** Lowest floor under an oriented footprint (centre + 4 corners) – for grounding buildings. */
  function minUnder(x, z, w, d, yaw = 0) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    let m = height(x, z);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ]) {
      const lx = (sx * w) / 2;
      const lz = (sz * d) / 2;
      m = Math.min(m, height(x + lx * c + lz * s, z - lx * s + lz * c));
    }
    return m;
  }

  /** Surface normal of the full ground (central differences). */
  function normal(x, z, out = new THREE.Vector3()) {
    const e = 0.8;
    const hx = height(x + e, z) - height(x - e, z);
    const hz = height(x, z + e) - height(x, z - e);
    return out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
  }

  /** Build the terrain mesh geometry from the very same heightfield / triangles. */
  function buildTerrainGeometry(colorFn) {
    const count = (nx + 1) * (nz + 1);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let iz = 0; iz <= nz; iz++) {
      for (let ix = 0; ix <= nx; ix++) {
        const k = iz * stride + ix;
        const x = bounds.minX + ix * dx;
        const z = bounds.minZ + iz * dz;
        pos[k * 3] = x;
        pos[k * 3 + 1] = heights[k];
        pos[k * 3 + 2] = z;
        const c = colorFn(x, z, heights[k]);
        col[k * 3] = c.r;
        col[k * 3 + 1] = c.g;
        col[k * 3 + 2] = c.b;
      }
    }
    const idx = new Uint32Array(nx * nz * 6);
    let n = 0;
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const a = iz * stride + ix;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        // diagonal a–d (same as terrainHeight): (a,c,d) and (a,d,b), both facing +Y
        idx[n++] = a;
        idx[n++] = c;
        idx[n++] = d;
        idx[n++] = a;
        idx[n++] = d;
        idx[n++] = b;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    return geo;
  }

  return {
    bounds,
    cell: { dx, dz },
    terrainHeight,
    roadLift,
    height,
    minUnder,
    normal,
    buildTerrainGeometry,
    platforms: platformModels
  };
}
