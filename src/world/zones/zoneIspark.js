/**
 * ============================================================================
 * İSPARK waterfront parking lot on Görgeç Sk.
 * Flat asphalt pad on the coastal shelf (y > 0), white-and-blue arched gate,
 * "TEK YÖN" sign, security booth, barrier arm, yellow-lined bays, parked cars.
 * ============================================================================
 */

import * as THREE from "three";
import { LOT } from "../../geo/layout.js";
import { SHELF_HEIGHT } from "../../geo/terrainLoader.js";
import { createShopSignMesh, createTekYonSign } from "../textures.js";
import { createVehicle } from "../propHelpers.js";
import { LANDMARKS } from "../../data/worldConfig.js";

export const LOT_LIFT = 0.12;

export function isparkPlatform() {
  return {
    id: "ispark-lot",
    x: LOT.x,
    z: LOT.z,
    hw: LOT.hw,
    hd: LOT.hd,
    yaw: 0,
    baseY: SHELF_HEIGHT,
    top: SHELF_HEIGHT + LOT_LIFT,
    soft: 0.5,
    margin: 4
  };
}

export function buildIspark(ctx, textures) {
  const { scene, ground } = ctx;
  const L = LOT;
  const top = ground.terrainHeight(L.x, L.z) + LOT_LIFT;
  const grp = new THREE.Group();
  grp.name = "ispark";

  // asphalt pad
  const asphalt = textures.asphalt.clone();
  asphalt.needsUpdate = true;
  asphalt.repeat.set(3, 3);
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(L.hw * 2, 0.2, L.hd * 2),
    new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92 })
  );
  pad.position.set(L.x, top - 0.1, L.z);
  pad.receiveShadow = true;
  grp.add(pad);

  // yellow/black painted curb on the south edge and waterfront (west) edge
  const yMat = new THREE.MeshStandardMaterial({ color: 0xf8d23a });
  const bMat = new THREE.MeshStandardMaterial({ color: 0x1b1e21 });
  for (let i = -L.hw + 1.4, k = 0; i <= L.hw - 1; i += 2.8, k++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 0.6), k % 2 ? bMat : yMat);
    c.position.set(L.x + i, top + 0.15, L.z + L.hd - 0.35);
    grp.add(c);
  }
  for (let i = -L.hd + 1.4, k = 0; i <= L.hd - 1; i += 2.8, k++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 2.8), k % 2 ? bMat : yMat);
    c.position.set(L.x - L.hw + 0.35, top + 0.15, L.z + i);
    grp.add(c);
  }
  // white/blue railing on the waterfront edge
  const railWhite = new THREE.MeshStandardMaterial({ color: 0xf5f7fa });
  const railBlue = new THREE.MeshStandardMaterial({ color: 0x154ea3 });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, L.hd * 2), railBlue);
  rail.position.set(L.x - L.hw + 0.7, top + 1.0, L.z);
  grp.add(rail);
  for (let i = -L.hd + 1; i <= L.hd - 1; i += 4) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), railWhite);
    post.position.set(L.x - L.hw + 0.7, top + 0.5, L.z + i);
    grp.add(post);
  }
  ctx.addCollider({ x: L.x - L.hw + 0.7, z: L.z, w: 0.5, d: L.hd * 2, tag: "ispark-rail" });

  // --- white & blue arched gate (approached from Görgeç Sk. in the east) ----------------
  const gx = L.x + L.hw - 0.5;
  const gz = L.z;
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x154ea3, roughness: 0.5 });
  const pillarH = 4.6;
  [-5, 5].forEach((dz) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, pillarH, 1.2), white);
    p.position.set(gx, top + pillarH / 2, gz + dz);
    p.castShadow = true;
    grp.add(p);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 1.5), blue);
    cap.position.set(gx, top + pillarH + 0.12, gz + dz);
    grp.add(cap);
    ctx.addCollider({ x: gx, z: gz + dz, w: 1.3, d: 1.3, tag: "ispark-pillar" });
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.55, 8, 28, Math.PI), blue);
  arch.rotation.y = Math.PI / 2; // spans along Z
  arch.position.set(gx, top + pillarH + 0.25, gz);
  arch.castShadow = true;
  grp.add(arch);
  const archInner = new THREE.Mesh(new THREE.TorusGeometry(5, 0.2, 6, 28, Math.PI), white);
  archInner.rotation.y = Math.PI / 2;
  archInner.position.set(gx + 0.3, top + pillarH + 0.25, gz);
  grp.add(archInner);

  [
    { dx: 0.62, ry: Math.PI / 2 }, // faces east (street side)
    { dx: -0.62, ry: -Math.PI / 2 } // faces west (lot side)
  ].forEach(({ dx, ry }) => {
    const s = createShopSignMesh("İSPARK", "#154ea3", "#ffffff", 5.2, 1.5, "rgba(255,216,77,0.9)");
    s.position.set(gx + dx, top + pillarH + 2.9, gz);
    s.rotation.y = ry;
    grp.add(s);
  });

  // security booth + raised barrier arm
  const booth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.7, 2.4), white);
  booth.position.set(gx - 1.6, top + 1.35, gz - 7.4);
  booth.castShadow = true;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 2.8), blue);
  boothRoof.position.set(gx - 1.6, top + 2.8, gz - 7.4);
  const boothWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 1.7), new THREE.MeshStandardMaterial({ color: 0x3b5c6e, roughness: 0.2 }));
  boothWin.position.set(gx - 0.38, top + 1.6, gz - 7.4);
  grp.add(booth, boothRoof, boothWin);
  ctx.addCollider({ x: gx - 1.6, z: gz - 7.4, w: 2.6, d: 2.6, tag: "ispark-booth" });

  const armBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), blue);
  armBase.position.set(gx - 0.6, top + 0.55, gz - 5.9);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 4.4), new THREE.MeshStandardMaterial({ color: 0xe63946 }));
  arm.position.set(gx - 0.6, top + 2.4, gz - 7.0);
  arm.rotation.x = 0.9; // raised – the lot is open
  grp.add(armBase, arm);

  // blue "TEK YÖN" one-way sign beside the entrance
  const tekPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0x666666 }));
  tekPole.position.set(gx + 1.8, top + 1.6, gz + 6.4);
  const tekBoard = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.1), new THREE.MeshStandardMaterial({ map: createTekYonSign() }));
  tekBoard.position.set(gx + 1.8, top + 3.1, gz + 6.4);
  tekBoard.rotation.y = Math.PI / 2; // facing east, toward arriving cars
  grp.add(tekPole, tekBoard);

  // --- bays -------------------------------------------------------------------------------
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf9d43c });
  const bw = 4.6;
  const bd = 7.6;
  const us = [-12, -6, 0, 6, 12];
  const rows = [
    { v: -15, open: 1 }, // north row, closed at its north end, nose toward -Z
    { v: 15, open: -1 } // south row, closed at its south end, nose toward +Z
  ];
  const bay = LANDMARKS.ispark.parkingBay;
  const parkedColors = [0xd9534f, 0xe9ecf0, 0x3b6fa8, 0x52b788, 0xf2c14e, 0x6c757d];
  let highlight = null;
  let ci = 0;

  rows.forEach((row) => {
    us.forEach((u) => {
      const bx = L.x + u;
      const bz = L.z + row.v;
      const y = top + 0.03;
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, bd), lineMat);
      l1.position.set(bx - bw / 2, y, bz);
      const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, bd), lineMat);
      l2.position.set(bx + bw / 2, y, bz);
      const l3 = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, 0.22), lineMat);
      l3.position.set(bx, y, bz - row.open * (bd / 2));
      grp.add(l1, l2, l3);

      const isTarget = Math.hypot(bx - bay.x, bz - bay.z) < 0.5;
      if (isTarget) {
        highlight = new THREE.Mesh(
          new THREE.PlaneGeometry(bw - 0.4, bd - 0.4),
          new THREE.MeshBasicMaterial({ color: 0xf9d43c, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        highlight.rotation.x = -Math.PI / 2;
        highlight.position.set(bx, top + 0.06, bz);
        grp.add(highlight);
        return;
      }
      // leave a couple of bays empty (and the aisle in front of the player's car free)
      ci++;
      if (ci % 4 === 0) return;
      const car = createVehicle("car", parkedColors[ci % parkedColors.length]);
      car.position.set(bx, top, bz);
      car.rotation.y = row.open > 0 ? 0 : Math.PI;
      grp.add(car);
      ctx.addCollider({ x: bx, z: bz, w: 2.3, d: 4.5, tag: "ispark-car" });
    });
  });

  // lot lamps
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 6), new THREE.MeshStandardMaterial({ color: 0x263433 }));
      pole.position.set(L.x + sx * (L.hw - 3), top + 2.7, L.z + sz * (L.hd - 3));
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xffe07d, emissiveIntensity: 0.75 })
      );
      globe.position.set(pole.position.x, top + 5.5, pole.position.z);
      grp.add(pole, globe);
    })
  );

  scene.add(grp);
  return { parkingBayHighlight: highlight, lotTop: top };
}
