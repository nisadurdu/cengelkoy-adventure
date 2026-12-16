/**
 * ============================================================================
 * ÇENGELKÖY – KULELİ STREET LAYOUT (shoreline-anchored)
 *
 * Every street, terrace, lot and landmark is positioned relative to the
 * Bosphorus shoreline `getCoastlineX(z)`, so nothing can end up in the water
 * or on a hill by accident. World axes: +X east (inland), -Z north.
 *
 *   sea ← | seawall | promenade | waterfront shelf | AVENUE | bazaar rows | hill →
 *         0         ~11        ~12-70            ~78       ~90-110        110+
 * ============================================================================
 */

import { getCoastlineX } from "./terrainLoader.js";

export const AVENUE_OFFSET = 78; // avenue centre-line, metres inland of the seawall
export const PROMENADE_WIDTH = 11.5; // stone promenade between seawall and waterfront shelf
export const PROMENADE_TOP = 0.9; // absolute y of the promenade surface (sea level = 0)
export const SIDEWALK = 2.2; // sidewalk strip each side of an asphalt road
export const GUZELTEPE_OFFSET = 190; // Güzeltepe Cd. centre-line, metres inland of the seawall

const C = getCoastlineX;

/**
 * A smooth curve x = f(z). `at(z, lateral)` returns the world point `lateral` metres
 * to the right (+X / inland) of the curve together with a yaw that makes a local +Z axis
 * run along the curve – ideal for aligning rows of buildings with a street.
 */
export function makeCurve(xOfZ) {
  return {
    xOfZ,
    at(z, lateral = 0) {
      const slope = xOfZ(z + 0.5) - xOfZ(z - 0.5);
      const yaw = Math.atan(slope);
      return {
        x: xOfZ(z) + Math.cos(yaw) * lateral,
        z: z - Math.sin(yaw) * lateral,
        yaw
      };
    }
  };
}

export const SHORE = makeCurve((z) => C(z));
export const avenueX = (z) => C(z) + AVENUE_OFFSET + 4 * Math.sin(z * 0.02);
export const AVE = makeCurve(avenueX);
export const guzeltepeX = (z) => C(z) + GUZELTEPE_OFFSET + 3 * Math.sin(z * 0.017 + 1);
export const GUZEL = makeCurve(guzeltepeX);

/** Metres from the shoreline (seawall) to a world point. */
export const inland = (x, z) => x - C(z);

// ----------------------------------------------------------------------------
// STREET NETWORK (world-space polylines with per-point half-widths)
// ----------------------------------------------------------------------------
function avenueWidth(z) {
  // Wider, divided carriageway around the Çengelköy / Kuleli junction plaza
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  if (z > 75) return 14;
  if (z > 55) return lerp(17, 14, (z - 55) / 20);
  if (z > -6) return 17;
  if (z > -34) return lerp(11.5, 17, (z + 34) / 28);
  return 11.5;
}

function sampleZ(z0, z1, step, extra = []) {
  const out = new Set(extra);
  const dir = z1 >= z0 ? 1 : -1;
  for (let z = z0; dir > 0 ? z <= z1 : z >= z1; z += dir * step) out.add(z);
  out.add(z1);
  return [...out].sort((a, b) => (dir > 0 ? a - b : b - a));
}

function polyline(zs, fn, widthFn) {
  return zs.map((z) => {
    const p = fn(z);
    return { x: p.x, z: p.z, w: widthFn(z) };
  });
}

/** Z of the junctions (used by several zones). */
export const JUNCTION_Z = {
  nameChange: 20, // Çengelköy Cd. becomes Kuleli Cd.
  plazaIsland: 14,
  dereKayigi: 60,
  gorgec: 113,
  tahirpasa: 236
};

function lineXZ(x0, z0, x1, z1, w, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, w });
  }
  return pts;
}

/**
 * Terrace and lot rectangles are defined first because side streets end at them.
 */
function makeTerrace() {
  // west edge overlaps the promenade so the deck is flush with it (no gutter)
  return { x: C(JUNCTION_Z.dereKayigi) + 23.5, z: JUNCTION_Z.dereKayigi, hw: 14, hd: 14, yaw: 0 };
}

function makeLot() {
  const c = SHORE.at(JUNCTION_Z.gorgec, 36);
  return { x: c.x, z: JUNCTION_Z.gorgec, hw: 16, hd: 22, yaw: 0 };
}

export const TERRACE = makeTerrace();
export const LOT = makeLot();

export function buildStreets() {
  const aveZs = sampleZ(500, -560, 20, [JUNCTION_Z.dereKayigi, JUNCTION_Z.gorgec, JUNCTION_Z.tahirpasa]);
  const south = aveZs.filter((z) => z >= JUNCTION_Z.nameChange);
  const north = aveZs.filter((z) => z <= JUNCTION_Z.nameChange);

  const streets = [];
  streets.push({
    id: "osm-cengelkoy-cd",
    name: "Çengelköy Cd.",
    highway: "secondary",
    kind: "avenue",
    lift: 0.14,
    sidewalkLift: 0.1,
    pts: polyline(south, (z) => AVE.at(z, 0), avenueWidth)
  });
  streets.push({
    id: "osm-kuleli-cd",
    name: "Kuleli Cd.",
    highway: "secondary",
    kind: "avenue",
    lift: 0.14,
    sidewalkLift: 0.1,
    pts: polyline(north, (z) => AVE.at(z, 0), avenueWidth)
  });

  // Dere Kayığı Sk.: avenue → end of street = Tarihi Çınaraltı terrace (beside the seawall)
  const dkZ = JUNCTION_Z.dereKayigi;
  streets.push({
    id: "osm-dere-kayigi-sk",
    name: "Dere Kayığı Sk.",
    highway: "residential",
    kind: "side",
    lift: 0.12,
    sidewalkLift: 0.08,
    pts: lineXZ(avenueX(dkZ), dkZ, TERRACE.x + TERRACE.hw - 1.5, dkZ, 7.5, 10)
  });

  // Görgeç Sk.: crosses the avenue; west leg → İSPARK waterfront lot, east leg → Güzeltepe
  const gZ = JUNCTION_Z.gorgec;
  const gWest = lineXZ(LOT.x + LOT.hw - 1, gZ, avenueX(gZ), gZ, 8.5, 6);
  const gEast = lineXZ(avenueX(gZ), gZ, guzeltepeX(gZ - 6), gZ - 6, 8.5, 14);
  streets.push({
    id: "osm-gorgec-sk",
    name: "Görgeç Sk.",
    highway: "residential",
    kind: "side",
    lift: 0.12,
    sidewalkLift: 0.08,
    pts: [...gWest, ...gEast.slice(1)]
  });

  // Tahirpaşa Sk.: climbs the hillside from the avenue to Güzeltepe Cd.
  const tZ = JUNCTION_Z.tahirpasa;
  const tPts = [];
  const tN = 14;
  const tEnd = { x: guzeltepeX(tZ - 12), z: tZ - 12 };
  for (let i = 0; i <= tN; i++) {
    const t = i / tN;
    tPts.push({
      x: avenueX(tZ) + (tEnd.x - avenueX(tZ)) * t,
      z: tZ + (tEnd.z - tZ) * t + Math.sin(t * Math.PI) * 4,
      w: 7
    });
  }
  streets.push({
    id: "osm-tahirpasa-sk",
    name: "Tahirpaşa Sk.",
    highway: "residential",
    kind: "side",
    lift: 0.12,
    sidewalkLift: 0.08,
    pts: tPts
  });

  // Güzeltepe Cd.: hillside commercial street parallel to the avenue
  const gzZs = sampleZ(430, -150, 20, [gZ - 6, tZ - 12]);
  streets.push({
    id: "osm-guzeltepe-cd",
    name: "Güzeltepe Cd.",
    highway: "tertiary",
    kind: "side",
    lift: 0.12,
    sidewalkLift: 0.08,
    pts: polyline(gzZs, (z) => GUZEL.at(z, 0), () => 8)
  });

  return streets;
}

// ----------------------------------------------------------------------------
// LANDMARK ANCHORS
// ----------------------------------------------------------------------------
export const PIER_TOP = PROMENADE_TOP;

/** Wooden piers (extend west from the seawall over the water). */
export const PIERS = [
  { id: "cinaralti", z: JUNCTION_Z.dereKayigi, hw: 2.2, length: 20 },
  { id: "kuleli-1", z: -240, hw: 1.4, length: 13 },
  { id: "kuleli-2", z: -300, hw: 1.4, length: 14 },
  { id: "kuleli", z: -366, hw: 2.0, length: 17 },
  { id: "kuleli-3", z: -440, hw: 1.4, length: 13 },
  { id: "kuleli-4", z: -500, hw: 1.4, length: 12 }
];

export const KULELI_Z = -366;

export function getAnchors() {
  const terrace = TERRACE;
  const lot = LOT;
  const kuleliCenter = SHORE.at(KULELI_Z, 36);
  const kuleliFront = SHORE.at(KULELI_Z, 16);

  const start = AVE.at(304, -7.5);
  const waffles = AVE.at(150, 9.8);

  return {
    start: { x: start.x, z: start.z, yaw: 0 },
    cinaralti: { x: terrace.x + 2, z: terrace.z + 3, deckHW: terrace.hw, deckHD: terrace.hd },
    waffles: { x: waffles.x, z: waffles.z },
    ispark: {
      x: lot.x,
      z: lot.z,
      gate: { x: lot.x + lot.hw - 0.5, z: lot.z },
      carSpawn: { x: lot.x - 5, z: lot.z + 3, yaw: -Math.PI / 2 },
      parkingBay: { x: lot.x + 12, z: lot.z - 15, yaw: 0, tolerance: 5.0 }
    },
    kuleli: {
      x: kuleliFront.x,
      z: kuleliFront.z,
      building: { x: kuleliCenter.x, z: kuleliCenter.z, yaw: kuleliCenter.yaw }
    }
  };
}

export const ANCHORS = getAnchors();

/** Ten hidden cucumbers (x, z only; height comes from the ground model). */
export function getCucumberSpots() {
  const lot = LOT;
  const T = TERRACE;
  const p = (c, spot, id) => ({ id, x: c.x, z: c.z, spot });
  return [
    p(SHORE.at(300, 7), "56 Çengelköy St. coastal planter", "cuc-1"),
    p(AVE.at(228, 10.5), "Tahirpaşa St. corner", "cuc-2"),
    p(AVE.at(143, 14), "Beside Granny's Waffles terrace", "cuc-3"),
    { id: "cuc-4", x: T.x - 5.5, z: T.z + 6, spot: "Under the Tarihi Çınaraltı plane tree" },
    { id: "cuc-5", x: getCoastlineX(T.z) - 9, z: T.z, spot: "Çınaraltı Bosphorus pier" },
    { id: "cuc-6", x: lot.x + lot.hw - 4, z: lot.z + 8, spot: "Behind the İSPARK entrance gate" },
    { id: "cuc-7", x: lot.x - lot.hw + 3, z: lot.z + lot.hd - 3, spot: "Back corner of İSPARK lot" },
    p(SHORE.at(-165, 24), "Kuleli Coastal Park bench", "cuc-8"),
    p(SHORE.at(-300, 6), "Kuleli Waterfront promenade", "cuc-9"),
    { id: "cuc-10", x: getCoastlineX(KULELI_Z) - 11, z: KULELI_Z, spot: "Kuleli Military High School pier" }
  ];
}

/** Kuleli Coastal Park (lawn between promenade and avenue). */
export function getKuleliPark() {
  const c = SHORE.at(-165, 32);
  return { x: c.x, z: c.z, yaw: c.yaw, hw: 20, hd: 34 };
}
