/**
 * ============================================================================
 * Shore: terrain mesh, Bosphorus water, stone promenade, seawall, wooden piers,
 * moored boats, benches, streetlamps and the distant bridge silhouette.
 * ============================================================================
 */

import * as THREE from "three";
import { getCoastlineX, SHELF_HEIGHT, getShelfWidth } from "../../geo/terrainLoader.js";
import { SHORE, PROMENADE_WIDTH, PROMENADE_TOP, PIERS, PIER_TOP } from "../../geo/layout.js";
import { WORLD_LIMITS } from "../../data/worldConfig.js";
import { createBench, createStreetLamp, createFishingBoat } from "../propHelpers.js";
import { createShopSignMesh } from "../textures.js";

const C = getCoastlineX;

export function buildTerrainMesh(ctx, ground) {
  const colCoast = new THREE.Color(0x9aae86);
  const colHill = new THREE.Color(0x3a7d4c);
  const colPeak = new THREE.Color(0x275734);
  const colSand = new THREE.Color(0xc4b792);
  const colTmp = new THREE.Color();

  const geo = ground.buildTerrainGeometry((x, z, h) => {
    const off = x - C(z);
    const band = getShelfWidth(z);
    if (off < 2) return colTmp.copy(colSand).clone();
    if (h > SHELF_HEIGHT + 1.6 || off > band + 2) {
      const t = Math.min(1, Math.max(0, (h - 2.2) / 28));
      return colHill.clone().lerp(colPeak, t);
    }
    return colCoast.clone().multiplyScalar(0.95 + Math.sin(x * 0.15 + z * 0.15) * 0.04);
  });

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true })
  );
  mesh.receiveShadow = true;
  mesh.name = "terrain";
  ctx.scene.add(mesh);
  return mesh;
}

export function buildWater(ctx, dSpan, cz) {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.58, -0.35).normalize() }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.14 + uTime * 1.35) * 0.14 + cos(p.z * 0.11 - uTime * 1.05) * 0.13;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;
      // same curve as getCoastlineX(z) so the water is shallow along the real shoreline
      float coastX(float z) { return -95.0 - z * 0.27 + sin(z * 0.012) * 14.0; }
      void main() {
        vec3 deep = vec3(0.03, 0.24, 0.36);
        vec3 shallow = vec3(0.10, 0.52, 0.56);
        float dist = coastX(vWorldPos.z) - vWorldPos.x;       // metres offshore
        float blend = 1.0 - clamp(dist / 120.0, 0.0, 1.0);
        vec3 col = mix(deep, shallow, blend);

        vec3 n = normalize(vec3(
          sin(vWorldPos.x * 0.45 + uTime * 2.0) * 0.14,
          1.0,
          cos(vWorldPos.z * 0.38 + uTime * 1.6) * 0.14
        ));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfV = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfV), 0.0), 64.0);
        float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
        vec3 skyReflect = vec3(0.76, 0.88, 0.94);

        vec3 finalCol = mix(col, skyReflect, fresnel * 0.42) + vec3(1.0, 0.94, 0.80) * (spec * 0.72 + smoothstep(0.13, 0.27, vWave) * 0.1);
        gl_FragColor = vec4(finalCol, 0.93);
      }
    `
  });

  // wide enough to reach the shoreline everywhere (north of Çengelköy the shore is at x ≈ +50)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1000, dSpan + 520, 80, 110), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(-380, 0, cz - 80);
  water.name = "bosphorus-water";
  ctx.scene.add(water);
  buildBosphorusBridgeSilhouette(ctx.scene);
  return uniforms;
}

function buildBosphorusBridgeSilhouette(scene) {
  const grp = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xc8d2da, roughness: 0.6 });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x9aa9b5 });
  const bridgeZ = -700;
  [-200, -420].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 92, 8), towerMat);
    tower.position.set(tx, 46, bridgeZ);
    grp.add(tower);
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(480, 4, 14), towerMat);
  deck.position.set(-310, 32, bridgeZ);
  grp.add(deck);
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = -200 - t * 220;
    const sag = 48 * Math.pow((t - 0.5) * 2, 2) + 38;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(15, 1.2, 1.2), cableMat);
    seg.position.set(x, sag, bridgeZ);
    grp.add(seg);
  }
  scene.add(grp);
}

/** Continuous strip mesh that follows the shoreline between two offsets (metres inland). */
function shoreStrip(z0, z1, off0, off1, y, material, step = 8, uvScale = 1 / 6) {
  const pos = [];
  const uv = [];
  const idx = [];
  let n = 0;
  let v = 0;
  for (let z = z0; z >= z1 - 1e-6; z -= step) {
    const a = SHORE.at(z, off0);
    const b = SHORE.at(z, off1);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    uv.push(0, v, 1, v);
    v += step * uvScale;
    if (n > 0) {
      const i = n * 2;
      // keep faces pointing +Y (z decreases along the strip)
      idx.push(i - 2, i - 1, i, i - 1, i + 1, i);
    }
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // flip winding if needed so normals face up
  const nrm = geo.attributes.normal;
  if (nrm.getY(0) < 0) {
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

export function buildPromenadeAndSeawall(ctx, textures) {
  const { scene } = ctx;
  const zN = WORLD_LIMITS.minZ - 40;
  const zS = WORLD_LIMITS.maxZ + 40;

  // stone promenade (top = PROMENADE_TOP), one continuous ribbon
  const cobble = textures.cobble.clone();
  cobble.needsUpdate = true;
  cobble.repeat.set(2, 1);
  const promMat = new THREE.MeshStandardMaterial({ map: cobble, roughness: 0.86 });
  const prom = shoreStrip(zS, zN, -0.4, PROMENADE_WIDTH, PROMENADE_TOP, promMat, 8, 1 / 5);
  prom.name = "promenade";
  scene.add(prom);

  // curb stone along the inland edge of the promenade
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb9b0a0, roughness: 0.9 });
  const curb = shoreStrip(zS, zN, PROMENADE_WIDTH - 0.05, PROMENADE_WIDTH + 0.45, PROMENADE_TOP + 0.04, curbMat, 8);
  scene.add(curb);

  // seawall (low parapet + vertical face down into the water), with gaps where piers start
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xa2998a, roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xc9c0b0, roughness: 0.85 });
  const segLen = 12.4;
  for (let z = zS; z >= zN; z -= 12) {
    const nearPier = PIERS.some((p) => Math.abs(z - p.z) < p.hw + segLen / 2 + 0.4);
    if (nearPier) continue;
    const c = SHORE.at(z, -0.1);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, PROMENADE_TOP + 0.6 + 2.5, segLen), wallMat);
    wall.position.set(c.x, (PROMENADE_TOP + 0.6 - 2.5) * 0.5, c.z);
    wall.rotation.y = c.yaw;
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, segLen), capMat);
    cap.position.set(c.x, PROMENADE_TOP + 0.6 + 0.09, c.z);
    cap.rotation.y = c.yaw;
    scene.add(cap);
  }

  // piers: wooden decks flush with the promenade so you can walk out over the water
  const woodTex = textures.timberBrown.clone();
  woodTex.needsUpdate = true;
  woodTex.repeat.set(1, 3);
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
  const pileMat = new THREE.MeshStandardMaterial({ color: 0x3b2918, roughness: 0.95 });

  for (const pier of PIERS) {
    const cx = C(pier.z);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(pier.length + 1, 0.22, pier.hw * 2), woodMat);
    deck.position.set(cx - pier.length / 2 + 0.5, PIER_TOP - 0.11, pier.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    scene.add(deck);

    for (let i = 0; i <= pier.length; i += 4) {
      [-1, 1].forEach((side) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 6.4, 7), pileMat);
        pile.position.set(cx - i, PIER_TOP - 3.2, pier.z + side * (pier.hw - 0.2));
        scene.add(pile);
      });
    }
    // bollards at the pier end
    [-1, 1].forEach((side) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.5, 8), pileMat);
      b.position.set(cx - pier.length + 0.6, PIER_TOP + 0.25, pier.z + side * (pier.hw - 0.35));
      scene.add(b);
    });
  }

}

/** Ground-model platforms for the piers' walkable surface (flush with the promenade). */
export function pierPlatforms() {
  return PIERS.map((p) => ({
    id: `pier-${p.id}`,
    x: C(p.z) - p.length / 2 + 0.5,
    z: p.z,
    hw: p.length / 2 + 0.5,
    hd: p.hw,
    yaw: 0,
    top: PIER_TOP,
    soft: 0,
    stamp: false
  }));
}

/** Moored fishing boats next to the piers (animated bobbing). */
export function buildBoats(ctx) {
  const boats = [];
  const palette = [0xedf2f4, 0x2a6f97, 0xe9c46a, 0xd1495b, 0xf4a261];
  const names = ["ÇENGELKÖY 34", "KULELİ 07", "BOĞAZ 41", "DENİZ", "ÇINAR 1", "MARTI"];
  PIERS.forEach((pier, i) => {
    const cx = C(pier.z);
    const sides = pier.id === "cinaralti" || pier.id === "kuleli" ? [1, -1] : [1];
    sides.forEach((side, k) => {
      const boat = createFishingBoat(palette[(i + k) % palette.length], names[(i * 2 + k) % names.length]);
      boat.position.set(cx - pier.length * (0.45 + 0.2 * k), 0.2, pier.z + side * (pier.hw + 2.0));
      boat.rotation.y = Math.PI / 2 + (i % 2 ? 0.05 : -0.05);
      ctx.scene.add(boat);
      boats.push({ mesh: boat, phase: i * 1.4 + k, baseY: 0.2 });
    });
  });
  // a few boats further out on the Bosphorus
  [
    { z: 30, off: -46 },
    { z: -120, off: -60 },
    { z: -300, off: -52 },
    { z: 210, off: -50 }
  ].forEach((b, i) => {
    const boat = createFishingBoat(palette[(i + 2) % palette.length]);
    const p = SHORE.at(b.z, b.off);
    boat.position.set(p.x, 0.2, p.z);
    boat.rotation.y = p.yaw + (i % 2) * 0.4;
    ctx.scene.add(boat);
    boats.push({ mesh: boat, phase: i * 2.1, baseY: 0.2 });
  });

  ctx.animators.push((elapsed) => {
    boats.forEach((b) => {
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 1.8 + b.phase) * 0.08;
      b.mesh.rotation.z = Math.sin(elapsed * 1.5 + b.phase) * 0.04;
    });
  });
  return boats;
}

/** Benches and streetlamps along the promenade. */
export function buildPromenadeFurniture(ctx, skip = []) {
  const { scene, ground } = ctx;
  for (let z = 470; z >= -540; z -= 36) {
    if (skip.some((s) => Math.abs(z - s.z) < s.r)) continue;
    const lamp = createStreetLamp();
    const lp = SHORE.at(z, 9.8);
    lamp.position.set(lp.x, ground.height(lp.x, lp.z), lp.z);
    scene.add(lamp);

    if (Math.round(z / 36) % 2 === 0) {
      const bench = createBench();
      const bp = SHORE.at(z + 14, 7.4);
      bench.position.set(bp.x, ground.height(bp.x, bp.z), bp.z);
      bench.rotation.y = bp.yaw + Math.PI / 2; // sitter faces the sea (-X)
      scene.add(bench);
    }
  }
}

/** Little wooden sign for the Çınaraltı pier etc. */
export function buildPierSign(ctx, pierId, text) {
  const pier = PIERS.find((p) => p.id === pierId);
  if (!pier) return;
  const s = createShopSignMesh(text, "#5b3a1d", "#ffe9b8", 3.4, 0.7);
  s.position.set(C(pier.z) + 0.4, PIER_TOP + 1.9, pier.z - pier.hw - 0.4);
  s.rotation.y = -Math.PI / 2;
  ctx.scene.add(s);
}
