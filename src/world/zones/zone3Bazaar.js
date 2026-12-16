/**
 * ============================================================================
 * Zone 3: Çengelköy Bazaar Avenue (Çengelköy Cd.)
 *   continuous storefronts on both sides with crisp canvas shop signs,
 *   Granny's Waffles & Kumpir (magenta-pink timber corner shop) and CREMERIA MIL.
 * ============================================================================
 */

import * as THREE from "three";
import { AVE, JUNCTION_Z } from "../../geo/layout.js";
import { createShopSignMesh, createStripedAwningTexture, createTimberTexture } from "../textures.js";
import { createDetailedShopBuilding } from "../propHelpers.js";

const EAST = -1; // buildings east of the avenue face west → sign on their -X face
const WEST = 1;

// z, along-street depth d, name … (east side = inland / hill side)
const EAST_SHOPS = [
  { z: 412, d: 14, sign: "ÇENGELKÖY KOKOREÇÇİSİ", bg: "#8c2419", fg: "#ffe178", style: "modern", wall: 0xf0e2cd },
  { z: 396, d: 14, sign: "PROFİTEROL", bg: "#4e2a1e", fg: "#ffe7c2", style: "modern", wall: 0xe8d5c3, awning: "#8b5a34" },
  { z: 380, d: 15, sign: "İŞ BANKASI", bg: "#0a3a8f", fg: "#ffffff", style: "modern", wall: 0xe3e7eb, levels: 4 },
  { z: 364, d: 14, sign: "ECZANE", bg: "#d92525", fg: "#ffffff", style: "modern", wall: 0xf4f4f6, awning: "#d92525" },
  { z: 349, d: 14, sign: "TURKCELL", bg: "#0a2a66", fg: "#ffc72c", style: "modern", wall: 0xdfe7ef },
  { z: 334, d: 15, sign: "GRATIS", bg: "#4a1b6d", fg: "#ffd8f0", style: "modern", wall: 0xf2e4d3 },
  { z: 318, d: 14, sign: "POLAR OPTİK", bg: "#1c2a3a", fg: "#ffffff", style: "modern", wall: 0xdce4d7 },
  { z: 301, d: 15, sign: "56 ÇENGELKÖY ST.", bg: "#153d30", fg: "#ffe594", style: "ottoman-white", levels: 3, flowerBoxes: true },
  { z: 283, d: 15, sign: "DÖNERCİ CELAL USTA", bg: "#a8321b", fg: "#fff5d6", style: "modern", wall: 0xf0e0d6, awning: "#a8321b" },
  { z: 267, d: 14, sign: "BARTO'S BURGER PLACE", bg: "#2b2d42", fg: "#ffd166", style: "modern", wall: 0xe5e0d6, awning: "#c1121f" },
  { z: 252, d: 14, sign: "ŞOK", bg: "#f7d117", fg: "#d61a21", style: "modern", wall: 0xf8f4ea },
  // Tahirpaşa Sk. mouth at z≈236
  { z: 219, d: 14, sign: "ÇENGELKÖY EKMEK FIRINI", bg: "#7a4b25", fg: "#ffe9c4", style: "ottoman-ochre" },
  { z: 205, d: 14, sign: "ÇENGELKÖY KIRTASİYE", bg: "#1d6f5f", fg: "#ffffff", style: "modern", wall: 0xe8d5c3 },
  { z: 192, d: 14, sign: "KUAFÖR ŞENOL", bg: "#364156", fg: "#f4d35e", style: "ottoman-white", flowerBoxes: true },
  { z: 180, d: 9, sign: "MANAV HASAN", bg: "#2a7f3e", fg: "#ffffff", style: "modern", wall: 0xf3ead8 }
];

const WEST_SHOPS = [
  { z: 396, d: 15, sign: "BOĞAZ SİMİT SARAYI", bg: "#a05a1e", fg: "#fff0cf", style: "ottoman-brown", deep: 9 },
  { z: 364, d: 17, sign: "ŞEN BALIK LOKANTASI", bg: "#0f4c81", fg: "#ffffff", style: "ottoman-white", levels: 2, deep: 10 },
  { z: 336, d: 14, sign: "ÇENGELKÖY ÇAY BAHÇESİ", bg: "#1f6f43", fg: "#fff3c2", style: "ottoman-ochre", levels: 2, deep: 9 },
  { z: 304, d: 14, sign: "DENİZ KEBAP", bg: "#7b2d26", fg: "#ffe2b8", style: "modern", wall: 0xf0e2cd, levels: 2, deep: 9 },
  { z: 262, d: 16, sign: "ÇENGELKÖY KOKOREÇÇİSİ", bg: "#8c2419", fg: "#ffe178", style: "ottoman-brown", levels: 2, deep: 9 },
  { z: 228, d: 14, sign: "BOĞAZİÇİ BÜFE", bg: "#2b6cb0", fg: "#ffffff", style: "modern", wall: 0xdce4d7, levels: 2, deep: 8 },
  { z: 196, d: 15, sign: "ŞEN BALIK RESTAURANT", bg: "#124a6b", fg: "#ffe9a8", style: "ottoman-white", levels: 2, deep: 9 }
];

export function buildBazaar(ctx, textures) {
  const { ground } = ctx;
  const placed = [];

  // east side (inland)
  for (const spec of EAST_SHOPS) {
    const across = 10.5;
    const p = AVE.at(spec.z, 7.0 + 2.2 + 1.3 + across / 2);
    if (ctx.blocked(p.x, p.z, Math.min(spec.d, across) * 0.5, -0.3)) continue;
    const b = createDetailedShopBuilding({
      w: across,
      d: spec.d - 0.8,
      levels: spec.levels || 3,
      style: spec.style,
      wallColor: spec.wall,
      signText: spec.sign,
      signBg: spec.bg,
      signFg: spec.fg,
      signSide: EAST,
      awningColor: spec.awning || null,
      flowerBoxes: !!spec.flowerBoxes
    });
    ctx.placeBuilding(b, p.x, p.z, across, spec.d - 0.8, p.yaw, { tag: `shop-${spec.sign}` });
    placed.push(spec.sign);
  }

  // west side (waterfront): restaurants and tea gardens between the avenue and the promenade
  for (const spec of WEST_SHOPS) {
    const across = spec.deep + 1;
    const p = AVE.at(spec.z, -(7.0 + 2.2 + 3.5 + across / 2));
    if (ctx.blocked(p.x, p.z, Math.min(spec.d, across) * 0.5, -0.3)) continue;
    const b = createDetailedShopBuilding({
      w: across,
      d: spec.d - 1,
      levels: spec.levels || 2,
      style: spec.style,
      wallColor: spec.wall,
      signText: spec.sign,
      signBg: spec.bg,
      signFg: spec.fg,
      signSide: WEST,
      awningColor: spec.awning || null
    });
    ctx.placeBuilding(b, p.x, p.z, across, spec.d - 1, p.yaw, { tag: `shop-w-${spec.sign}` });
    placed.push(spec.sign);
    // terrace tables on the avenue side
    for (let k = -1; k <= 1; k += 2) {
      const tp = AVE.at(spec.z + k * 4, -(7.0 + 2.2 + 1.6));
      const t = createBistroTable();
      ctx.place(t, tp.x, tp.z, { yaw: tp.yaw });
    }
  }

  buildGrannys(ctx, textures);
  buildCremeria(ctx);
  return { placed };
}

function createBistroTable() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xfff1f6 }));
  top.position.y = 0.8;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 6), new THREE.MeshStandardMaterial({ color: 0x333333 }));
  leg.position.y = 0.4;
  g.add(top, leg);
  [0, 1, 2, 3].forEach((i) => {
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), new THREE.MeshStandardMaterial({ color: 0xe8287b }));
    const a = (i * Math.PI) / 2 + 0.4;
    chair.position.set(Math.cos(a) * 0.95, 0.23, Math.sin(a) * 0.95);
    chair.rotation.y = -a;
    g.add(chair);
  });
  return g;
}

/** Granny's Waffles & Kumpir: bright magenta-pink wooden paneling, pink/white signs, bistro tables. */
function buildGrannys(ctx, textures) {
  const z = 152;
  const p = AVE.at(z, 7.0 + 2.2 + 1.3 + 5.5);
  const w = 11;
  const d = 15;
  const grp = new THREE.Group();
  grp.name = "grannys-waffles";

  const pinkWood = createTimberTexture("#e0287f", "#a3125a");
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, 8.6, d), new THREE.MeshStandardMaterial({ map: pinkWood, roughness: 0.65 }));
  body.position.y = 4.3;
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // cream window frames on the avenue side
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfff6f0, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x6b8fa3, roughness: 0.15 });
  [-4.3, 0, 4.3].forEach((oz) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 3.0), winMat);
    frame.position.set(-w / 2 - 0.04, 1.9, oz);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 2.6), glassMat);
    glass.position.set(-w / 2 - 0.05, 1.9, oz);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 2.4), winMat);
    upper.position.set(-w / 2 - 0.04, 6.0, oz);
    grp.add(frame, glass, upper);
  });

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 3.0, 4), new THREE.MeshStandardMaterial({ color: 0xc22b6d, flatShading: true }));
  roof.position.y = 10.1;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  grp.add(roof);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.2, d - 1.2),
    new THREE.MeshStandardMaterial({ map: createStripedAwningTexture("#e8287b", "#ffffff"), roughness: 0.45 })
  );
  awning.position.set(-w / 2 - 1.3, 3.35, 0);
  awning.rotation.z = 0.24;
  grp.add(awning);

  const sign = createShopSignMesh("Granny's Waffles & Kumpir", "#d81b72", "#ffffff", 9.6, 1.5, "#ffffff");
  sign.position.set(-w / 2 - 0.2, 4.75, 0);
  sign.rotation.y = -Math.PI / 2;
  grp.add(sign);
  const sign2 = createShopSignMesh("WAFFLE • KUMPİR • SICAK ÇİKOLATA", "#ffffff", "#c91c68", 6.4, 0.7, "#c91c68");
  sign2.position.set(-w / 2 - 0.2, 7.0, 0);
  sign2.rotation.y = -Math.PI / 2;
  grp.add(sign2);
  // side-facing hanging sign toward the patio
  const sign3 = createShopSignMesh("Granny's", "#d81b72", "#ffffff", 2.6, 1.0, "#ffffff");
  sign3.position.set(-w / 2 + 1.4, 4.2, -d / 2 - 0.2);
  sign3.rotation.y = Math.PI;
  grp.add(sign3);

  ctx.placeBuilding(grp, p.x, p.z, w, d, p.yaw, { tag: "grannys" });

  // outdoor bistro patio in the gap to the south (z ≈ 133–144) and in front of the shop
  const patio = [
    [-w / 2 - 3.2, -3.6],
    [-w / 2 - 3.2, 3.6]
  ];
  const cosY = Math.cos(p.yaw);
  const sinY = Math.sin(p.yaw);
  patio.forEach(([lx, lz]) => {
    const tx = p.x + lx * cosY + lz * sinY;
    const tz = p.z - lx * sinY + lz * cosY;
    ctx.place(createBistroTable(), tx, tz, { yaw: p.yaw });
  });
  for (let k = 0; k < 3; k++) {
    const q = AVE.at(z - 14.5 + k * 2.8, 7.0 + 2.2 + 3.4 + (k % 2) * 1.2);
    ctx.place(createBistroTable(), q.x, q.z, { yaw: q.yaw + k });
  }
  // pink menu board
  const board = createShopSignMesh("WAFFLE 85 ₺", "#fff0f6", "#c91c68", 1.4, 1.8, "#e8287b");
  const bp = AVE.at(z - 8, 7.0 + 2.2 + 0.9);
  board.position.set(bp.x, ctx.ground.height(bp.x, bp.z) + 1.1, bp.z);
  board.rotation.y = bp.yaw - Math.PI / 2;
  ctx.scene.add(board);
}

/** CREMERIA MIL ice-cream shop next door. */
function buildCremeria(ctx) {
  const p = AVE.at(169, 7.0 + 2.2 + 1.3 + 4.5);
  const w = 9;
  const d = 12;
  const grp = new THREE.Group();
  grp.add(
    createDetailedShopBuilding({
      w,
      d,
      levels: 2,
      style: "modern",
      wallColor: 0xfdf4e3,
      signText: "CREMERIA MIL",
      signBg: "#27a2b5",
      signFg: "#ffffff",
      signSide: -1,
      awningColor: "#27a2b5"
    })
  );
  // giant ice-cream cone sign on the roof
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0xe3a857 }));
  cone.rotation.x = Math.PI;
  cone.position.set(-w / 2 + 1, 8.6, 0);
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff9ec4 }));
  scoop.position.set(-w / 2 + 1, 10.0, 0);
  const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff1d0 }));
  scoop2.position.set(-w / 2 + 1, 10.9, 0);
  grp.add(cone, scoop, scoop2);
  ctx.placeBuilding(grp, p.x, p.z, w, d, p.yaw, { tag: "cremeria-mil" });
}
