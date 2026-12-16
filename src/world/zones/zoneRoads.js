/**
 * ============================================================================
 * Roads: terrain-following asphalt + sidewalk ribbons, lane markings, zebra
 * crosswalks, hillside retaining walls, avenue plane trees, lamps, bollards
 * and curbside parked cars.
 * ============================================================================
 */

import * as THREE from "three";
import { getCoastlineX, getShelfWidth, SHELF_HEIGHT } from "../../geo/terrainLoader.js";
import { SHORE, AVE, SIDEWALK, JUNCTION_Z } from "../../geo/layout.js";
import { WORLD_LIMITS } from "../../data/worldConfig.js";
import { sampleVehiclePose, applyVehiclePose } from "../../geo/vehiclePose.js";
import {
  createPlaneTree,
  createStreetLamp,
  createConcreteBollard,
  createYellowBlackBollard,
  createVehicle
} from "../propHelpers.js";

const C = getCoastlineX;

/** Resample a polyline so consecutive samples are <= maxStep apart. Returns {x,z,w,s,tx,tz}. */
export function resample(pts, maxStep = 2.5) {
  const out = [];
  let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / maxStep));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, s: s + len * t });
    }
    s += len;
  }
  const last = pts[pts.length - 1];
  out.push({ x: last.x, z: last.z, w: last.w, s });
  for (let i = 0; i < out.length; i++) {
    const p = out[Math.max(0, i - 1)];
    const q = out[Math.min(out.length - 1, i + 1)];
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const l = Math.hypot(dx, dz) || 1;
    out[i].tx = dx / l;
    out[i].tz = dz / l;
  }
  return out;
}

/** Ribbon of constant lift above the *terrain mesh* with given lateral offsets (functions of half width). */
function ribbon(samples, ground, lift, offsetsFn, material, uvTile = 8) {
  const pos = [];
  const uv = [];
  const idx = [];
  const rows = samples.length;
  let cols = 0;
  samples.forEach((p, i) => {
    const offs = offsetsFn(p.w / 2);
    cols = offs.length;
    // lateral vector (to the right of travel direction, in the XZ plane)
    const lx = -p.tz;
    const lz = p.tx;
    offs.forEach((o, j) => {
      const x = p.x + lx * o;
      const z = p.z + lz * o;
      pos.push(x, ground.terrainHeight(x, z) + lift, z);
      uv.push(j / (cols - 1), p.s / uvTile);
    });
  });
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // make sure normals face up
  if (geo.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Instanced thin boxes laid on the ground along a path (dashes, edge lines, zebra stripes). */
function instancedMarks(ground, marks, size, color, yAbove = 0.03) {
  if (!marks.length) return null;
  const geo = new THREE.BoxGeometry(size.x, size.y, size.z);
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.InstancedMesh(geo, mat, marks.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  marks.forEach((mk, i) => {
    const h = ground.height(mk.x, mk.z) + yAbove;
    // pitch with the slope along the stripe's long axis (local +Z)
    const hf = ground.height(mk.x + mk.dx * 1.0, mk.z + mk.dz * 1.0);
    const hb = ground.height(mk.x - mk.dx * 1.0, mk.z - mk.dz * 1.0);
    dir.set(mk.dx * 2, hf - hb, mk.dz * 2).normalize();
    q.setFromUnitVectors(zAxis, dir);
    // keep roll zero: re-apply yaw about up from the planar direction
    const yaw = Math.atan2(mk.dx, mk.dz);
    const qy = new THREE.Quaternion().setFromAxisAngle(up, yaw);
    const pitch = Math.asin(Math.max(-1, Math.min(1, -dir.y)));
    const qp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
    q.copy(qy).multiply(qp);
    pos.set(mk.x, h, mk.z);
    m.compose(pos, q, sc);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export function buildRoads(ctx, streets, textures) {
  const { scene, ground } = ctx;
  const asphaltTex = textures.asphalt.clone();
  asphaltTex.needsUpdate = true;
  asphaltTex.repeat.set(1, 1);
  const walkTex = textures.cobble.clone();
  walkTex.needsUpdate = true;
  walkTex.repeat.set(1.5, 1);
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92 });
  const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.88 });

  const dashMarks = [];
  const edgeMarks = [];

  for (const street of streets) {
    const samples = resample(street.pts, 2.5);

    const sw = ribbon(samples, ground, street.sidewalkLift, (hw) => [-(hw + SIDEWALK), -hw - 0.2, 0, hw + 0.2, hw + SIDEWALK], walkMat, 6);
    sw.name = `${street.id}-sidewalk`;
    scene.add(sw);

    const road = ribbon(samples, ground, street.lift, (hw) => [-hw, -hw / 2, 0, hw / 2, hw], asphaltMat, 10);
    road.name = street.id;
    scene.add(road);

    if (street.kind === "avenue") {
      // yellow dashed centre line (skipped inside the divided plaza section) + white edge lines
      for (let i = 0; i < samples.length - 1; i += 2) {
        const p = samples[i];
        const inPlaza = p.z < 52 && p.z > -10;
        if (!inPlaza) dashMarks.push({ x: p.x, z: p.z, dx: p.tx, dz: p.tz });
        const hw = p.w / 2;
        [-1, 1].forEach((side) => {
          const o = side * (hw - 0.45);
          edgeMarks.push({ x: p.x - p.tz * o, z: p.z + p.tx * o, dx: p.tx, dz: p.tz });
        });
      }
    } else if (street.id === "osm-gorgec-sk" || street.id === "osm-dere-kayigi-sk") {
      for (let i = 0; i < samples.length - 1; i += 3) {
        const p = samples[i];
        dashMarks.push({ x: p.x, z: p.z, dx: p.tx, dz: p.tz });
      }
    }
  }

  const dashes = instancedMarks(ground, dashMarks, { x: 0.2, y: 0.04, z: 1.5 }, 0xf0cf4a, 0.045);
  if (dashes) scene.add(dashes);
  const edges = instancedMarks(ground, edgeMarks, { x: 0.14, y: 0.04, z: 2.6 }, 0xf1f3f5, 0.045);
  if (edges) scene.add(edges);
}

/** White zebra crossing across the avenue at `z`. */
export function buildCrosswalk(ctx, z, halfWidth = 7) {
  const { scene, ground } = ctx;
  const marks = [];
  for (let l = -halfWidth + 1; l <= halfWidth - 1; l += 1.25) {
    const p = AVE.at(z, l);
    marks.push({ x: p.x, z: p.z, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw) });
  }
  const mesh = instancedMarks(ground, marks, { x: 0.7, y: 0.05, z: 3.4 }, 0xf6f7f8, 0.05);
  if (mesh) scene.add(mesh);
}

/** Zebra crossing over a side street that leaves the avenue to the east/west. */
export function buildSideCrosswalk(ctx, x, z, halfWidth = 4) {
  const { scene, ground } = ctx;
  const marks = [];
  for (let l = -halfWidth + 0.7; l <= halfWidth - 0.7; l += 1.2) {
    marks.push({ x, z: z + l, dx: 1, dz: 0 });
  }
  const mesh = instancedMarks(ground, marks, { x: 0.65, y: 0.05, z: 3.2 }, 0xf6f7f8, 0.05);
  if (mesh) scene.add(mesh);
}

/** Hillside stone retaining wall along the inland edge of the shelf (Kuleli Cd.). */
export function buildHillsideWall(ctx, textures, zFrom, zTo) {
  const { scene } = ctx;
  const stone = textures.cobble.clone();
  stone.needsUpdate = true;
  stone.repeat.set(3, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: stone, color: 0xc9bfae, roughness: 0.95 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xaaa293, roughness: 0.9 });
  const step = 6;
  for (let z = zFrom; z >= zTo; z -= step) {
    const band = getShelfWidth(z);
    const p = SHORE.at(z, band + 1.4);
    const cut = Math.min(1, Math.max(0, (-60 - z) / 60)) * 1.5;
    const h = 1.4 + cut + 1.0;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, step + 0.4), wallMat);
    wall.position.set(p.x, SHELF_HEIGHT - 0.2 + h / 2, p.z);
    wall.rotation.y = p.yaw;
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, step + 0.5), capMat);
    cap.position.set(p.x, SHELF_HEIGHT - 0.2 + h + 0.08, p.z);
    cap.rotation.y = p.yaw;
    scene.add(cap);
    ctx.addCollider({ x: p.x, z: p.z, w: 1.4, d: step + 0.2, yaw: p.yaw, tag: "retaining-wall" });
  }
}

/** Retaining wall along a hillside side-street (uphill = +X side). */
export function buildRoadsideWall(ctx, textures, street, side = 1, every = 1, height = 1.7) {
  const { scene, ground } = ctx;
  const samples = resample(street.pts, 5);
  const stone = textures.cobble.clone();
  stone.needsUpdate = true;
  stone.repeat.set(2, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: stone, color: 0xcfc5b4, roughness: 0.95 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x222528, metalness: 0.5 });
  samples.forEach((p, i) => {
    if (i % every !== 0 || i === samples.length - 1) return;
    const n = samples[i + 1];
    const len = Math.hypot(n.x - p.x, n.z - p.z) + 0.3;
    const mx = (p.x + n.x) / 2;
    const mz = (p.z + n.z) / 2;
    const hw = (p.w + n.w) / 4 + SIDEWALK + 0.75;
    const lx = -p.tz * side * hw;
    const lz = p.tx * side * hw;
    const wx = mx + lx;
    const wz = mz + lz;
    const yaw = Math.atan2(n.x - p.x, n.z - p.z);
    const base = ground.height(mx, mz);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, height, len), wallMat);
    wall.position.set(wx, base - 0.1 + height / 2, wz);
    wall.rotation.y = yaw;
    wall.castShadow = true;
    scene.add(wall);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, len), railMat);
    rail.position.set(wx, base - 0.1 + height + 0.4, wz);
    rail.rotation.y = yaw;
    scene.add(rail);
    ctx.addCollider({ x: wx, z: wz, w: 1.0, d: len, yaw, tag: "street-wall" });
  });
}

/**
 * Plane trees, streetlamps, concrete bollards and parked cars along the avenue.
 * `skipZ` lists [zMin,zMax] ranges that stay free (side-street mouths, plaza, landmarks).
 */
export function buildAvenueFurniture(ctx) {
  const { scene, ground } = ctx;
  const free = (z, ranges) => !ranges.some(([a, b]) => z >= a && z <= b);
  const treeFree = [
    [JUNCTION_Z.dereKayigi - 12, JUNCTION_Z.dereKayigi + 12],
    [JUNCTION_Z.gorgec - 12, JUNCTION_Z.gorgec + 12],
    [JUNCTION_Z.tahirpasa - 12, JUNCTION_Z.tahirpasa + 12],
    [-4, 52]
  ];

  const avenueHW = (z) => (z > 75 ? 7 : z > 55 ? 8 : z > -6 ? 8.5 : 5.75);

  // plane trees (both sides, alternating) + lamps
  for (let z = 470, i = 0; z >= -540; z -= 21, i++) {
    const hw = avenueHW(z);
    const side = i % 2 === 0 ? 1 : -1;
    if (free(z, treeFree) && z > -380) {
      const p = AVE.at(z, side * (hw + SIDEWALK - 0.4));
      const tree = createPlaneTree(1.25 + (i % 3) * 0.12);
      tree.position.set(p.x, ground.height(p.x, p.z), p.z);
      scene.add(tree);
      ctx.addCollider({ x: p.x, z: p.z, w: 0.9, d: 0.9, tag: "tree" });
    }
    if (i % 2 === 1 && free(z, [[JUNCTION_Z.dereKayigi - 8, JUNCTION_Z.dereKayigi + 8], [JUNCTION_Z.gorgec - 8, JUNCTION_Z.gorgec + 8]])) {
      const p = AVE.at(z + 6, -side * (hw + 0.9));
      const lamp = createStreetLamp();
      lamp.position.set(p.x, ground.height(p.x, p.z), p.z);
      scene.add(lamp);
    }
  }

  // concrete bollards along sidewalk edges in the bazaar & plaza, yellow/black ones at the plaza
  for (let z = 440; z >= -60; z -= 9) {
    if (!free(z, [[JUNCTION_Z.dereKayigi - 6, JUNCTION_Z.dereKayigi + 6], [JUNCTION_Z.gorgec - 6, JUNCTION_Z.gorgec + 6], [JUNCTION_Z.tahirpasa - 6, JUNCTION_Z.tahirpasa + 6]])) continue;
    const hw = avenueHW(z);
    [-1, 1].forEach((side) => {
      const p = AVE.at(z, side * (hw + SIDEWALK - 0.1));
      const b = z < 60 && z > -6 ? createYellowBlackBollard() : createConcreteBollard();
      b.position.set(p.x, ground.height(p.x, p.z), p.z);
      scene.add(b);
    });
  }

  // curbside parked cars in the bazaar (parking lanes at the outer 2 m of the carriageway)
  const colors = [0xe6eaed, 0x3b6fa8, 0xb83b3b, 0x2f3b4a, 0xd8d1c0, 0x52b788, 0x1f1f23];
  const pose = {};
  let ci = 0;
  for (let z = 438; z >= 90; z -= 23) {
    if (!free(z, [[JUNCTION_Z.gorgec - 10, JUNCTION_Z.gorgec + 10], [JUNCTION_Z.tahirpasa - 10, JUNCTION_Z.tahirpasa + 10], [JUNCTION_Z.dereKayigi - 10, JUNCTION_Z.dereKayigi + 10]])) continue;
    [-1, 1].forEach((side) => {
      ci++;
      if ((ci * 7) % 5 === 0) return; // gaps
      const zz = z + side * 4;
      const p = AVE.at(zz, side * 5.4);
      const car = createVehicle(ci % 6 === 0 ? "van" : "car", colors[ci % colors.length]);
      const yaw = p.yaw + (side > 0 ? Math.PI : 0);
      sampleVehiclePose(ground.height, p.x, p.z, yaw, 2.7, 2.04, pose);
      applyVehiclePose(car, p.x, p.z, yaw, pose);
      scene.add(car);
      ctx.addCollider({ x: p.x, z: p.z, w: 2.2, d: ci % 6 === 0 ? 5.3 : 4.4, yaw: p.yaw, tag: "parked-car" });
    });
  }
}
