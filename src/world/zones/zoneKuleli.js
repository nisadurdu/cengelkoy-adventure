/**
 * ============================================================================
 * Kuleli Military High School (Kuleli Askeri Lisesi) — monumental white neoclassical
 * facade ON the coastal avenue, directly behind the seawall promenade:
 *   • arched ground-floor colonnade
 *   • central Corinthian portico with triangular pediment + waving Turkish flag
 *   • twin tall conical-roofed towers
 * Plus the Kuleli Coastal Park lawn between the promenade and the avenue.
 * ============================================================================
 */

import * as THREE from "three";
import { ANCHORS, getKuleliPark, SHORE } from "../../geo/layout.js";
import { SHELF_HEIGHT } from "../../geo/terrainLoader.js";
import { createShopSignMesh } from "../textures.js";
import { createBench, createPlaneTree, createCypress } from "../propHelpers.js";

export function kuleliParkPlatform() {
  const p = getKuleliPark();
  return { id: "kuleli-park", x: p.x, z: p.z, hw: p.hw, hd: p.hd, yaw: p.yaw, baseY: SHELF_HEIGHT, top: SHELF_HEIGHT + 0.08, soft: 0.6, margin: 3 };
}

function createTurkishFlagTexture() {
  const W = 480;
  const H = 320;
  const cvs = document.createElement("canvas");
  cvs.width = W;
  cvs.height = H;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = "#e30a17";
  ctx.fillRect(0, 0, W, H);
  // crescent
  const cx = W * 0.37;
  const cy = H / 2;
  const R = H * 0.25;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e30a17";
  ctx.beginPath();
  ctx.arc(cx + R * 0.27, cy, R * 0.8, 0, Math.PI * 2);
  ctx.fill();
  // star
  const sx = W * 0.54;
  const sy = H / 2;
  const sr = R * 0.5;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? sr : sr * 0.4;
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.PI; // point toward the opening of the crescent
    const px = sx + Math.cos(a) * r;
    const py = sy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildKuleli(ctx) {
  const { scene, ground } = ctx;
  const B = ANCHORS.kuleli.building; // {x, z, yaw}
  const baseY = ground.minUnder(B.x, B.z, 24, 78, B.yaw);
  const g = new THREE.Group();
  g.name = "kuleli-askeri-lisesi";

  const white = new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 0.62, flatShading: true });
  const cream = new THREE.MeshStandardMaterial({ color: 0xe9e1cc, roughness: 0.7 });
  const spire = new THREE.MeshStandardMaterial({ color: 0x264345, roughness: 0.5, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x264454, roughness: 0.25 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xcfc7b4, roughness: 0.9 });

  const add = (mesh, x, y, z, shadow = true) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  // foundation reaching below grade so it never floats on the slope
  add(new THREE.Mesh(new THREE.BoxGeometry(18, 2.4, 76), stone), 0, -0.2, 0, false);

  // main wing
  add(new THREE.Mesh(new THREE.BoxGeometry(16, 15, 72), white), 0, 8.2, 0);
  // cornice + roof
  add(new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.7, 73.4), cream), 0, 15.9, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 70), new THREE.MeshStandardMaterial({ color: 0x8a5a4a, flatShading: true })), 0, 16.6, 0);

  // end pavilions
  [-1, 1].forEach((s) => {
    add(new THREE.Mesh(new THREE.BoxGeometry(19, 16.5, 12), cream), -1.5, 8.7, s * 31);
    add(new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.7, 13.2), white), -1.5, 17.2, s * 31);
  });

  // twin towers with tall conical roofs
  [-1, 1].forEach((s) => {
    add(new THREE.Mesh(new THREE.BoxGeometry(8.6, 25, 8.6), white), -4.5, 12.5, s * 38);
    add(new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.8, 9.4), cream), -4.5, 25.4, s * 38);
    add(new THREE.Mesh(new THREE.ConeGeometry(5.6, 12, 12), spire), -4.5, 31.8, s * 38);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd9a83b, metalness: 0.7, roughness: 0.3 })), -4.5, 38.2, s * 38, false);
    // tower windows
    [10, 16, 21].forEach((wy) => add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 1.4), dark), -8.9, wy, s * 38, false));
  });

  // arched ground-floor colonnade along the seaward facade (x = -8 … -11)
  const colX = -10.4;
  const span = 5;
  for (let z = -27.5; z <= 27.6; z += span) {
    // arch between two columns (centred on z)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(span / 2 - 0.45, 0.3, 8, 18, Math.PI), cream);
    arch.rotation.y = Math.PI / 2;
    add(arch, colX, 4.3, z, false);
    // dark recess behind each arch
    add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, span - 1.1), dark), -8.05, 2.5, z, false);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, span - 0.8), cream), -8.0, 4.9, z, false);
  }
  for (let z = -30; z <= 30.01; z += span) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.4, 10), white), colX, 2.4, z);
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 62), cream), -9.7, 5.0, 0); // gallery roof / balcony floor
  add(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 62), stone), -9.7, 0.2, 0, false); // gallery floor

  // upper-floor windows
  for (let z = -33; z <= 33.1; z += 4.4) {
    if (Math.abs(z) < 10.6) continue; // central block takes over
    [8.6, 12.4].forEach((wy) => {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.5, 1.5), dark), -8.1, wy, z, false);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 2.0), white), -8.2, wy + 1.4, z, false);
    });
  }

  // central block with grand Corinthian portico
  add(new THREE.Mesh(new THREE.BoxGeometry(19, 19.5, 21), cream), -1.5, 10.3, 0);
  const colMat = white;
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 0.6 });
  for (let i = -3; i <= 3; i++) {
    const z = i * 3.1;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 11.6, 14), colMat), -12.2, 6.4, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.62, 1.1, 12), capMat), -12.2, 12.65, z, false); // Corinthian capital (flared)
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.9), capMat), -12.2, 13.35, z, false);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 1.9), stone), -12.2, 0.55, z, false); // base
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.5, 22.4), cream), -11.4, 14.4, 0); // entablature
  add(new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.7, 23.2), white), -11.6, 15.5, 0); // cornice
  // portico floor + steps
  add(new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 23), stone), -11.8, 0.3, 0, false);
  [0.45, 0.28, 0.12].forEach((h, i) => add(new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 14), stone), -15.5 - i * 0.9, h / 2, 0, false));

  // triangular pediment
  const shape = new THREE.Shape();
  shape.moveTo(-11.5, 0);
  shape.lineTo(11.5, 0);
  shape.lineTo(0, 5);
  shape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(shape, { depth: 5, bevelEnabled: false });
  pedGeo.rotateY(Math.PI / 2); // span along Z, depth along X
  pedGeo.translate(-14, 0, 0);
  const ped = new THREE.Mesh(pedGeo, white);
  ped.position.set(0, 16.0, 0);
  ped.castShadow = true;
  g.add(ped);
  // tympanum relief panel
  add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 6), cream), -14.05, 17.8, 0, false);
  const kulSign = createShopSignMesh("KULELİ ASKERİ LİSESİ", "#183e33", "#ffe491", 14, 1.5);
  kulSign.position.set(-14.2, 14.4, 0);
  kulSign.rotation.y = -Math.PI / 2; // faces the Bosphorus
  g.add(kulSign);

  // monumental doorway
  add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4), dark), -9.0, 3.6, 0, false);

  // flagpole + waving Turkish flag on the pediment apex
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.6, roughness: 0.3 });
  const poleTop = 21.0;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 8), poleMat), -12.2, poleTop + 4.5 - 0.2, 0, false);
  const flagGeo = new THREE.PlaneGeometry(5.4, 3.6, 20, 8);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: createTurkishFlagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
  flag.rotation.y = Math.PI / 2;
  flag.position.set(-12.2, poleTop + 6.4, -3.0);
  flag.castShadow = true;
  g.add(flag);
  const flagBase = flagGeo.attributes.position.array.slice();
  ctx.animators.push((elapsed) => {
    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3];
      const t = (x + 2.7) / 5.4; // 0 at pole … 1 at free end
      p.setZ(i, Math.sin(elapsed * 4.0 + x * 1.6) * 0.5 * t);
      p.setY(i, flagBase[i * 3 + 1] + Math.sin(elapsed * 3.1 + x * 1.2) * 0.12 * t);
    }
    p.needsUpdate = true;
    flagGeo.computeVertexNormals();
  });

  g.position.set(B.x, baseY, B.z);
  g.rotation.y = B.yaw;
  scene.add(g);

  // collider covers portico steps (local x -17.5) … rear wall (local x +9.5)
  const lc = Math.cos(B.yaw);
  const ls = Math.sin(B.yaw);
  ctx.addCollider({ x: B.x - 4 * lc, z: B.z + 4 * ls, w: 27, d: 88, yaw: B.yaw, tag: "kuleli" });

  // guard shelters on both sides of the forecourt & flowerbeds
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x3f8f4f, roughness: 0.9 });
  [-1, 1].forEach((s) => {
    const p = SHORE.at(B.z + s * 24, 17.5);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 14), bedMat);
    bed.position.set(p.x, ground.height(p.x, p.z) + 0.2, p.z);
    bed.rotation.y = p.yaw;
    scene.add(bed);
  });

  return { flagMesh: flag };
}

/** Kuleli Coastal Park: lawn, plane trees, cypresses and benches facing the Bosphorus. */
export function buildKuleliPark(ctx) {
  const { scene, ground } = ctx;
  const P = getKuleliPark();
  const top = SHELF_HEIGHT + 0.08;
  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(P.hw * 2, 0.2, P.hd * 2),
    new THREE.MeshStandardMaterial({ color: 0x4b9459, roughness: 0.92 })
  );
  lawn.position.set(P.x, top - 0.1, P.z);
  lawn.rotation.y = P.yaw;
  lawn.receiveShadow = true;
  scene.add(lawn);

  const rel = (lx, lz) => {
    const c = Math.cos(P.yaw);
    const s = Math.sin(P.yaw);
    return { x: P.x + lx * c + lz * s, z: P.z - lx * s + lz * c };
  };
  for (let i = 0; i < 7; i++) {
    const lz = -P.hd + 6 + i * ((P.hd * 2 - 12) / 6);
    const a = rel(P.hw - 5, lz);
    const tree = i % 2 ? createCypress(1.1) : createPlaneTree(1.3);
    tree.position.set(a.x, ground.height(a.x, a.z), a.z);
    scene.add(tree);
    ctx.addCollider({ x: a.x, z: a.z, w: 0.9, d: 0.9, tag: "tree" });
  }
  for (let i = 0; i < 4; i++) {
    const lz = -P.hd + 10 + i * 16;
    const b = rel(-P.hw + 6, lz);
    const bench = createBench();
    bench.position.set(b.x, ground.height(b.x, b.z), b.z);
    bench.rotation.y = P.yaw + Math.PI / 2; // faces the sea
    scene.add(bench);
  }
}
