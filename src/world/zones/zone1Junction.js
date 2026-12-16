/**
 * ============================================================================
 * Zone 1: Çengelköy Cd. & Kuleli Cd. junction plaza
 *   divided avenue + zebra crossings, concrete bollards, landscaped triangle
 *   traffic island with the white teardrop monument, Tarihi Çengelköy Çeşmesi,
 *   Shell station at the Çengelköy Cd. × Görgeç Sk. corner with the white
 *   3-storey timber corner house, ÇENGELKÖY ORGANİK BOĞAZİÇİ MANAVI, HEEP'S COFFEE,
 *   AŞİYAN, bus stop, banners and billboard.
 * ============================================================================
 */

import * as THREE from "three";
import { AVE, JUNCTION_Z } from "../../geo/layout.js";
import { SHELF_HEIGHT } from "../../geo/terrainLoader.js";
import { createShopSignMesh, createShellPriceTotemTexture, createBillboardMesh } from "../textures.js";
import { createDetailedShopBuilding, createPedestrian, createVehicle, createConcreteBollard } from "../propHelpers.js";
import { buildCrosswalk, buildSideCrosswalk } from "./zoneRoads.js";

const SHELL_Z = 92;

export function shellPlatform() {
  const c = AVE.at(SHELL_Z, 20.5);
  return { id: "shell-pad", x: c.x, z: c.z, hw: 11.5, hd: 13, yaw: c.yaw, baseY: SHELF_HEIGHT, top: SHELF_HEIGHT + 0.12, soft: 0.5, margin: 3 };
}

export function buildJunction(ctx, textures) {
  const { scene, ground } = ctx;

  // ---- zebra crossings --------------------------------------------------------------------
  buildCrosswalk(ctx, 76, 7.5);
  buildCrosswalk(ctx, -9, 8.5);
  buildCrosswalk(ctx, 146, 7);
  const gx = AVE.at(JUNCTION_Z.gorgec, 0).x;
  buildSideCrosswalk(ctx, gx + 13, JUNCTION_Z.gorgec, 4.25);
  buildSideCrosswalk(ctx, gx - 13, JUNCTION_Z.gorgec, 4.25);
  const dk = AVE.at(JUNCTION_Z.dereKayigi, 0).x;
  buildSideCrosswalk(ctx, dk - 13, JUNCTION_Z.dereKayigi, 3.75);

  // ---- landscaped triangle traffic island + white teardrop monument ------------------------
  const isl = AVE.at(JUNCTION_Z.plazaIsland, 0);
  const islandGrp = new THREE.Group();
  const triShape = new THREE.Shape();
  triShape.moveTo(-3.6, -14);
  triShape.lineTo(3.6, -14);
  triShape.lineTo(0, 15);
  triShape.closePath();
  // shape (x, y) -> after rotateX(+90°) y maps to +z; extrude depth goes down, so lift back up
  const curbGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.32, bevelEnabled: false });
  curbGeo.rotateX(Math.PI / 2);
  curbGeo.translate(0, 0.32, 0);
  const curb = new THREE.Mesh(curbGeo, new THREE.MeshStandardMaterial({ color: 0xbdb7aa, roughness: 0.9 }));
  curb.receiveShadow = true;
  islandGrp.add(curb);
  const lawnShape = new THREE.Shape();
  lawnShape.moveTo(-3.0, -13.2);
  lawnShape.lineTo(3.0, -13.2);
  lawnShape.lineTo(0, 13.4);
  lawnShape.closePath();
  const lawnGeo = new THREE.ExtrudeGeometry(lawnShape, { depth: 0.1, bevelEnabled: false });
  lawnGeo.rotateX(Math.PI / 2);
  lawnGeo.translate(0, 0.4, 0);
  islandGrp.add(new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ color: 0x3e8c4e, roughness: 0.92 })));

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 2.4), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }));
  plinth.position.set(0, 1.0, -7.5);
  plinth.castShadow = true;
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * (1 - t * 0.55) * 1.2, t * 4.4));
  }
  const teardrop = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.3 }));
  teardrop.position.set(0, 1.6, -7.5);
  teardrop.castShadow = true;
  islandGrp.add(plinth, teardrop);
  for (let i = 0; i < 6; i++) {
    const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 6), new THREE.MeshStandardMaterial({ color: 0x2f7a40, flatShading: true }));
    shrub.position.set(((i % 2) - 0.5) * 2.0, 0.7, -2 + i * 2.6);
    shrub.scale.y = 0.7;
    islandGrp.add(shrub);
  }
  ctx.placeBuilding(islandGrp, isl.x, isl.z, 7.2, 29, isl.yaw, { tag: "traffic-island" });

  [-14.5, 15.5].forEach((dz) => {
    const p = AVE.at(JUNCTION_Z.plazaIsland + dz, 0);
    const b = createConcreteBollard();
    b.position.set(p.x, ground.height(p.x, p.z), p.z);
    scene.add(b);
  });

  // ---- Tarihi Çengelköy Çeşmesi (historic fountain) at the plaza corner ----------------------
  const fp = AVE.at(40, 13.4);
  const fountain = createOttomanFountain();
  ctx.place(fountain, fp.x, fp.z, { yaw: fp.yaw - Math.PI / 2 }); // basin side faces the avenue
  ctx.addCollider({ x: fp.x, z: fp.z, w: 3.4, d: 3.4, yaw: fp.yaw, tag: "fountain" });

  // ---- Shell station at the corner of Çengelköy Cd. and Görgeç Sk. -----------------------------
  const sp = AVE.at(SHELL_Z, 20.5);
  const shell = createShellStation();
  ctx.placeBuilding(shell, sp.x, sp.z, 23, 26, sp.yaw, { collider: false });
  const store = AVE.at(SHELL_Z, 28.2);
  ctx.addCollider({ x: store.x, z: store.z, w: 7.4, d: 12.4, yaw: sp.yaw, tag: "shell-store" });
  [-3, 3].forEach((dz) => {
    const pp = AVE.at(SHELL_Z + dz, 17.4);
    ctx.addCollider({ x: pp.x, z: pp.z, w: 1.2, d: 3.6, yaw: sp.yaw, tag: "shell-pump" });
  });
  const tot = AVE.at(SHELL_Z - 10.6, 11);
  ctx.addCollider({ x: tot.x, z: tot.z, w: 1.0, d: 1.0, yaw: sp.yaw, tag: "shell-totem" });

  // white three-storey historic timber corner house, adjacent to Shell on the Görgeç Sk. corner
  const hp = AVE.at(129, 17.5);
  const house = createDetailedShopBuilding({
    w: 10,
    d: 13,
    levels: 3,
    style: "ottoman-white",
    signText: "ÇENGELKÖY KONAĞI",
    signBg: "#153d30",
    signFg: "#ffe594",
    signSide: -1,
    flowerBoxes: true
  });
  ctx.placeBuilding(house, hp.x, hp.z, 10, 13, hp.yaw, { tag: "timber-corner-house" });

  // ---- ÇENGELKÖY ORGANİK BOĞAZİÇİ MANAVI, HEEP'S COFFEE, AŞİYAN -------------------------------
  const mp = AVE.at(-12, 14.6);
  const manavi = new THREE.Group();
  manavi.add(
    createDetailedShopBuilding({
      w: 9,
      d: 13,
      levels: 3,
      style: "modern",
      wallColor: 0xf4ead8,
      signText: "ÇENGELKÖY ORGANİK BOĞAZİÇİ MANAVI",
      signBg: "#135294",
      signFg: "#ffffff",
      signSide: -1,
      awningColor: "#1967b5"
    })
  );
  [0xe63946, 0xf77f00, 0x2a9d4e, 0xffd166, 0xc1121f].forEach((col, i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.3), new THREE.MeshStandardMaterial({ color: 0x8d5b32 }));
    crate.position.set(-5.9, 0.35, -5 + i * 2.4);
    const fruit = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.3, 1.16), new THREE.MeshStandardMaterial({ color: col }));
    fruit.position.set(-5.9, 0.82, -5 + i * 2.4);
    manavi.add(crate, fruit);
  });
  ctx.placeBuilding(manavi, mp.x, mp.z, 9, 13, mp.yaw, { tag: "manavi" });

  const hpPos = AVE.at(-33, 14.2);
  const heeps = createDetailedShopBuilding({
    w: 8.5,
    d: 12,
    levels: 2,
    style: "modern",
    wallColor: 0x22262b,
    signText: "HEEP'S COFFEE",
    signBg: "#c91c22",
    signFg: "#ffffff",
    signSide: -1,
    awningColor: "#c91c22"
  });
  ctx.placeBuilding(heeps, hpPos.x, hpPos.z, 8.5, 12, hpPos.yaw, { tag: "heeps" });

  const ap = AVE.at(-54, 14.4);
  const asiyan = createDetailedShopBuilding({
    w: 9,
    d: 12,
    levels: 3,
    style: "ottoman-ochre",
    signText: "AŞİYAN",
    signBg: "#263c2d",
    signFg: "#ffe594",
    signSide: -1
  });
  ctx.placeBuilding(asiyan, ap.x, ap.z, 9, 12, ap.yaw, { tag: "asiyan" });

  // MESA ÇENGELKÖY directional sign on a post
  const mesaPos = AVE.at(-44, 9.6);
  const my = ground.height(mesaPos.x, mesaPos.z);
  const mesaPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.0, 6), new THREE.MeshStandardMaterial({ color: 0x555555 }));
  mesaPost.position.set(mesaPos.x, my + 1.5, mesaPos.z);
  const mesa = createShopSignMesh("MESA ÇENGELKÖY →", "#ffffff", "#173c5c", 3.4, 0.8);
  mesa.position.set(mesaPos.x - 0.2, my + 2.9, mesaPos.z);
  mesa.rotation.y = mesaPos.yaw - Math.PI / 2;
  scene.add(mesaPost, mesa);

  // "BOŞ" sign + e-scooters by the manavi
  const bos = createShopSignMesh("BOŞ", "#198754", "#ffffff", 1.5, 0.8);
  const bp = AVE.at(-3, 9.9);
  bos.position.set(bp.x, ground.height(bp.x, bp.z) + 2.4, bp.z);
  bos.rotation.y = bp.yaw - Math.PI / 2;
  scene.add(bos);
  [0, 1.1].forEach((off, i) => {
    const sc = AVE.at(-1 + off, 9.6);
    ctx.place(createVehicle("scooter", i === 0 ? 0x2ec4b6 : 0x212529), sc.x, sc.z, { yaw: sc.yaw + 0.3 });
  });

  // ---- bus stop on Kuleli Cd., clothing-donation bin, billboard -----------------------------------
  const busP = AVE.at(-74, 8.8);
  ctx.place(createBusStop(), busP.x, busP.z, { yaw: busP.yaw + Math.PI });
  ctx.addCollider({ x: busP.x, z: busP.z, w: 1.8, d: 5, yaw: busP.yaw, tag: "bus-stop" });
  const binP = AVE.at(-80, 9.4);
  const bin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.7, 1.1), new THREE.MeshStandardMaterial({ color: 0x1b6ca8, roughness: 0.5 }));
  bin.position.set(binP.x, ground.height(binP.x, binP.z) + 0.85, binP.z);
  bin.rotation.y = binP.yaw;
  bin.castShadow = true;
  scene.add(bin);
  ctx.addCollider({ x: binP.x, z: binP.z, w: 1.5, d: 1.3, yaw: binP.yaw, tag: "bin" });

  const armani = createBillboardMesh("GIORGIO ARMANI", "Sì — BOSPHORUS", "#161618", "#f7d5dc", 5.4, 2.8);
  const ab = AVE.at(-68, 12.5);
  const abY = ground.height(ab.x, ab.z);
  const abPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 6), new THREE.MeshStandardMaterial({ color: 0x444444 }));
  abPole.position.set(ab.x + 0.3, abY + 1.8, ab.z);
  armani.position.set(ab.x, abY + 4.6, ab.z);
  armani.rotation.y = ab.yaw - Math.PI / 2;
  scene.add(abPole, armani);
  ctx.addCollider({ x: ab.x, z: ab.z, w: 0.6, d: 0.6, tag: "billboard" });

  // ---- red/blue triangular pennants strung across the avenue --------------------------------------
  for (let i = -6; i <= 6; i++) {
    const p = AVE.at(66, i * 1.25);
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.85, 3), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xd92525 : 0x185cb8 }));
    tri.position.set(p.x, ground.height(p.x, p.z) + 6.6, p.z);
    tri.rotation.x = Math.PI;
    scene.add(tri);
  }
}

function createOttomanFountain() {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.52 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7a766d, roughness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a83b, metalness: 0.72, roughness: 0.28 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 2.6), new THREE.MeshStandardMaterial({ color: 0xb9b2a3, roughness: 0.9 }));
  base.position.y = 0.25;
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 1.7), marble);
  body.position.set(0, 2.4, -0.3);
  body.castShadow = true;
  const niche = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.9, 0.2), new THREE.MeshStandardMaterial({ color: 0xcfc8b6 }));
  niche.position.set(0, 2.2, 0.58);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.75, 0.95), marble);
  basin.position.set(0, 0.88, 0.85);
  const water = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.65), new THREE.MeshStandardMaterial({ color: 0x3ac3cc }));
  water.position.set(0, 1.3, 0.85);
  const eaves = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.2, 4), roofMat);
  eaves.position.set(0, 4.95, -0.3);
  eaves.rotation.y = Math.PI / 4;
  const spigot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6), brass);
  spigot.rotation.x = Math.PI / 2;
  spigot.position.set(0, 1.95, 0.7);
  const plaque = createShopSignMesh("TARİHİ ÇENGELKÖY ÇEŞMESİ", "#ece5d5", "#3a2c1a", 2.5, 0.62, "#b09970");
  plaque.position.set(0, 3.55, 0.57);
  g.add(base, body, niche, basin, water, eaves, spigot, plaque);
  return g; // front (basin, plaque) faces local +Z
}

function createShellStation() {
  // Local frame: x across the street (−x toward the avenue), z along it. Origin = pad centre.
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xdd1d21, roughness: 0.45 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfbce07, roughness: 0.45 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f6f7, roughness: 0.6 });

  // concrete forecourt slab (its top is the pad surface)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(23, 0.3, 26), new THREE.MeshStandardMaterial({ color: 0xa9a9a4, roughness: 0.95 }));
  slab.position.set(0, -0.15, 0);
  slab.receiveShadow = true;
  g.add(slab);

  const cx = -4.3;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.9, 12.5), white);
  canopy.position.set(cx, 4.9, 0);
  canopy.castShadow = true;
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.5, 12.7), yellow);
  fascia.position.set(cx, 5.4, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.75, 0.22, 12.75), red);
  stripe.position.set(cx, 4.62, 0);
  g.add(canopy, fascia, stripe);

  const sign = createShopSignMesh("SHELL", "#fbce07", "#dd1d21", 6, 0.9, "#dd1d21");
  sign.position.set(cx - 5.45, 5.4, 0);
  sign.rotation.y = -Math.PI / 2;
  g.add(sign);

  [-4.6, 4.6].forEach((pz) => {
    [-1, 1].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.4, 0.6), white);
      col.position.set(cx + px * 4.6, 2.2, pz);
      col.castShadow = true;
      g.add(col);
    });
  });
  [-3, 3].forEach((pz) => {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 3.4), new THREE.MeshStandardMaterial({ color: 0xbfbfbf }));
    island.position.set(cx + 0.9, 0.11, pz);
    g.add(island);
    [-0.7, 0.7].forEach((o) => {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.6), red);
      pump.position.set(cx + 0.9, 1.0, pz + o);
      pump.castShadow = true;
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x1b1d1f }));
      screen.position.set(cx + 0.9, 1.4, pz + o);
      g.add(pump, screen);
    });
  });

  const totem = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.4, 0.6), new THREE.MeshStandardMaterial({ map: createShellPriceTotemTexture(), roughness: 0.4 }));
  totem.position.set(-9.4, 2.7, -10.6);
  totem.rotation.y = -Math.PI / 2;
  g.add(totem);

  const store = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.8, 12.2), new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.8 }));
  store.position.set(7.7, 1.9, 0);
  store.castShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.8, 12.4), red);
  band.position.set(7.7, 3.5, 0);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 9), new THREE.MeshStandardMaterial({ color: 0x4b6f82, roughness: 0.2 }));
  win.position.set(3.95, 1.9, 0);
  g.add(store, band, win);
  return g;
}

function createBusStop() {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x262b30, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xc2e6f0, transparent: true, opacity: 0.45 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.5, 4.6), glass);
  back.position.set(-0.6, 1.25, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 4.9), frame);
  roof.position.set(0, 2.55, 0);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 3.2), frame);
  bench.position.set(-0.2, 0.5, 0);
  const p1 = createPedestrian(0xd9485f);
  p1.position.set(0.3, 0, -0.9);
  const p2 = createPedestrian(0x284b63);
  p2.position.set(0.35, 0, 0.8);
  g.add(back, roof, bench, p1, p2);
  return g;
}
