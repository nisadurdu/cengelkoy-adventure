/**
 * ============================================================================
 * Zone 2: Tahirpaşa Sk. & Güzeltepe Cd. — hillside backstreets
 *   white restored Ottoman timber houses (ahşap konaklar) with flower boxes,
 *   stone retaining walls with iron railings, CARREFOURSA, TANTUNİ CAN,
 *   KORNER PLAYSTATION (+ OTOPARK GİRİŞ), and terraced hillside housing.
 * ============================================================================
 */

import * as THREE from "three";
import { AVE } from "../../geo/layout.js";
import { createShopSignMesh } from "../textures.js";
import { createDetailedShopBuilding } from "../propHelpers.js";
import { resample, buildRoadsideWall } from "./zoneRoads.js";

/** Position + orientation of a frontage building beside a street at arc-length s. */
function frontage(samples, s, side, across, along, gap = 0.7) {
  let i = 0;
  while (i < samples.length - 2 && samples[i + 1].s < s) i++;
  const a = samples[i];
  const b = samples[i + 1];
  const t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const hw = (a.w + (b.w - a.w) * t) / 2;
  const off = hw + 2.2 + gap + across / 2;
  // l = (-tz, tx) is the street's lateral axis; a house at +side faces back toward the street
  return {
    x: x + -tz * side * off,
    z: z + tx * side * off,
    yaw: Math.atan2(tx, tz),
    signSide: side > 0 ? 1 : -1
  };
}

function subStreet(street, s0, s1) {
  const samples = resample(street.pts, 4);
  return { pts: samples.filter((p) => p.s >= s0 && p.s <= s1).map((p) => ({ x: p.x, z: p.z, w: p.w })) };
}

export function buildBackstreets(ctx, textures) {
  const streets = Object.fromEntries(ctx.streets.map((s) => [s.id, s]));
  const tah = streets["osm-tahirpasa-sk"];
  const guz = streets["osm-guzeltepe-cd"];
  const gorgec = streets["osm-gorgec-sk"];

  // ---- TAHİRPAŞA SK. -----------------------------------------------------------------------
  const tSamples = resample(tah.pts, 3);
  const tLen = tSamples[tSamples.length - 1].s;
  const tahirSpecs = [
    { s: 36, side: -1, sign: "ÇİÇEKÇİ", bg: "#256d3d", fg: "#fff5d6", awning: "#2b8a4a" },
    { s: 54, side: -1, sign: "TAHİRPAŞA KONAK 3", bg: "#f4f1e8", fg: "#4a331d" },
    { s: 72, side: -1, sign: "TAHİRPAŞA KONAK 5", bg: "#f4f1e8", fg: "#4a331d" },
    { s: 90, side: -1, sign: "TAHİRPAŞA KONAK 7", bg: "#f4f1e8", fg: "#4a331d" },
    { s: 42, side: 1, sign: "TAHİRPAŞA KONAK 2", bg: "#f4f1e8", fg: "#4a331d" },
    { s: 62, side: 1, sign: "TAHİRPAŞA KONAK 4", bg: "#f4f1e8", fg: "#4a331d" }
  ];
  tahirSpecs.forEach((sp) => {
    if (sp.s > tLen - 10) return;
    const f = frontage(tSamples, sp.s, sp.side, 9, 10);
    const house = createDetailedShopBuilding({
      w: 9,
      d: 10,
      levels: 3,
      style: "ottoman-white",
      signText: sp.sign,
      signBg: sp.bg,
      signFg: sp.fg,
      signSide: f.signSide,
      awningColor: sp.awning || null,
      flowerBoxes: true
    });
    ctx.placeBuilding(house, f.x, f.z, 9, 10, f.yaw, { tag: "tahirpasa-house" });
  });
  // stone retaining wall + iron railing along the uphill side of the upper street
  buildRoadsideWall(ctx, textures, subStreet(tah, 76, tLen - 4), 1, 1, 1.8);

  // ---- GÜZELTEPE CD. -----------------------------------------------------------------------
  const gSamples = resample(guz.pts, 3);
  const gLen = gSamples[gSamples.length - 1].s;
  const junctions = [tah.pts[tah.pts.length - 1], gorgec.pts[gorgec.pts.length - 1]];
  const nearJunction = (p) => junctions.some((j) => Math.hypot(p.x - j.x, p.z - j.z) < 17);

  // shops on the uphill (east) side; the street runs south → north so +side is east
  const guzelSpecs = [
    { sign: "CARREFOURSA", w: 11, d: 14, style: "modern", wall: 0xf4f4f6, bg: "#0d4da1", fg: "#ffffff", awning: "#e63946", levels: 3 },
    { sign: "ÇENGELKÖY TEKSTİL", w: 9.5, d: 11, style: "modern", wall: 0xeee5d5, bg: "#4e342e", fg: "#ffe594", levels: 3 },
    { sign: "TXTSTAR", w: 9.5, d: 10.5, style: "modern", wall: 0xe3e7eb, bg: "#1c2541", fg: "#5bc0be", levels: 3 },
    { sign: "ORANN YAPI • APPLE SERVICE", w: 10, d: 11, style: "ottoman-ochre", bg: "#783f18", fg: "#ffffff", levels: 2 },
    { sign: "TANTUNİ CAN", w: 9, d: 10.5, style: "modern", wall: 0xf5ecd9, bg: "#c91c22", fg: "#ffd166", awning: "#d92525", levels: 3 },
    { sign: "KORNER PLAYSTATION", w: 10, d: 11, style: "modern", wall: 0x2f2938, bg: "#5a189a", fg: "#ffffff", levels: 3, garage: true },
    { sign: "DÖNER - SADECE TAVUK BUT", w: 9, d: 10.5, style: "modern", wall: 0xf0e0d6, bg: "#b5171e", fg: "#ffffff", awning: "#b5171e", levels: 3 }
  ];
  let s = 22;
  let gi = 0;
  const placedShops = [];
  while (s < gLen - 10 && gi < guzelSpecs.length) {
    const spec = guzelSpecs[gi];
    const f = frontage(gSamples, s + spec.d / 2, 1, spec.w, spec.d);
    if (nearJunction(f) || ctx.blocked(f.x, f.z, Math.max(spec.w, spec.d) * 0.55, 0.2)) {
      s += 7;
      continue;
    }
    const b = createDetailedShopBuilding({
      w: spec.w,
      d: spec.d,
      levels: spec.levels,
      style: spec.style,
      wallColor: spec.wall,
      signText: spec.sign,
      signBg: spec.bg,
      signFg: spec.fg,
      signSide: f.signSide,
      awningColor: spec.awning || null
    });
    if (spec.garage) {
      // OTOPARK GİRİŞ garage entrance + orange barrier arm on the street-side ground floor
      const og = createShopSignMesh("OTOPARK GİRİŞ", "#1d3557", "#ffbe0b", 4.4, 0.8);
      og.position.set(f.signSide * (spec.w / 2 + 0.2), 1.9, spec.d / 2 - 1.2);
      og.rotation.y = f.signSide > 0 ? Math.PI / 2 : -Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 3.6), new THREE.MeshStandardMaterial({ color: 0xf77f00 }));
      bar.position.set(f.signSide * (spec.w / 2 + 1.4), 1.1, spec.d / 2 - 2.8);
      bar.rotation.x = 0.25;
      b.add(og, bar);
    }
    ctx.placeBuilding(b, f.x, f.z, spec.w, spec.d, f.yaw, { tag: `guzeltepe-${spec.sign}` });
    placedShops.push(spec.sign);
    s += spec.d + 3;
    gi++;
  }

  // west side of Güzeltepe: restored white timber houses
  for (let ws = 26, k = 0; ws < gLen - 12; ws += 17, k++) {
    const f = frontage(gSamples, ws, -1, 9, 11);
    if (nearJunction(f) || ctx.blocked(f.x, f.z, 6.4, 0.2)) continue;
    const house = createDetailedShopBuilding({
      w: 9,
      d: 11,
      levels: 3,
      style: k % 3 === 2 ? "ottoman-ochre" : "ottoman-white",
      signText: "",
      signSide: f.signSide,
      flowerBoxes: k % 2 === 0
    });
    ctx.placeBuilding(house, f.x, f.z, 9, 11, f.yaw, { tag: "guzeltepe-house" });
  }
  buildRoadsideWall(ctx, textures, subStreet(guz, 0, gLen), 1, 3, 1.5);

  return { placedShops };
}

/** Terraced hillside housing between the bazaar and Güzeltepe (and above it). */
export function buildHillsideHousing(ctx, osmBuildings = []) {
  const styles = ["ottoman-white", "ottoman-ochre", "modern", "ottoman-brown", "modern"];
  const walls = [0xf0e2cd, 0xdce4d7, 0xf2e4d3, 0xd8e2e6, 0xe8d5c3];
  let n = 0;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (const L of [40, 60, 82, 142, 162]) {
    for (let z = 430; z > -150; z -= 17) {
      const w = 9 + rnd() * 3;
      const d = 10 + rnd() * 4;
      const jz = z + (rnd() - 0.5) * 6;
      const jl = L + (rnd() - 0.5) * 6;
      const p = AVE.at(jz, jl);
      if (ctx.blocked(p.x, p.z, Math.max(w, d) * 0.62, 0.8)) continue;
      const style = styles[n % styles.length];
      const b = createDetailedShopBuilding({
        w,
        d,
        levels: 2 + (n % 3),
        style,
        wallColor: walls[n % walls.length],
        signText: "",
        signSide: -1,
        flowerBoxes: n % 4 === 0
      });
      ctx.placeBuilding(b, p.x, p.z, w, d, p.yaw, { tag: "hillside-house" });
      n++;
    }
  }

  // live OpenStreetMap footprints (if the Overpass API answered): keep only those that fit the layout
  let live = 0;
  for (const bld of osmBuildings) {
    if (live >= 40) break;
    if (!bld.center) continue;
    const { x, z } = bld.center;
    if (ctx.blocked(x, z, 8, 1.0)) continue;
    const b = createDetailedShopBuilding({
      w: bld.w,
      d: bld.d,
      levels: bld.levels,
      style: styles[live % styles.length],
      wallColor: walls[live % walls.length],
      signText: "",
      signSide: -1
    });
    ctx.placeBuilding(b, x, z, bld.w, bld.d, 0, { tag: "osm-building" });
    live++;
  }
  return n + live;
}
