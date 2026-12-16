/**
 * ============================================================================
 * Tarihi Çınaraltı — stone-and-wooden coastal terrace at the end of Dere Kayığı Sk.
 * The deck sits on the shoreline shelf (top = terrain + 0.35, always above sea level),
 * right behind the seawall promenade. Only the fishing pier reaches over the water.
 * ============================================================================
 */

import * as THREE from "three";
import { TERRACE, AVE } from "../../geo/layout.js";
import { SHELF_HEIGHT } from "../../geo/terrainLoader.js";
import { createShopSignMesh } from "../textures.js";

export const TERRACE_LIFT = 0.35;

/** Ground-model platform for the terrace (stamped flat, deck top = terrain + 0.35). */
export function terracePlatform() {
  return {
    id: "cinaralti-terrace",
    x: TERRACE.x,
    z: TERRACE.z,
    hw: TERRACE.hw,
    hd: TERRACE.hd,
    yaw: 0,
    baseY: SHELF_HEIGHT,
    top: SHELF_HEIGHT + TERRACE_LIFT,
    soft: 1.2,
    margin: 4
  };
}

export function buildCinaralti(ctx, textures) {
  const { scene, ground } = ctx;
  const T = TERRACE;
  const deckTop = ground.terrainHeight(T.x, T.z) + TERRACE_LIFT; // = SHELF_HEIGHT + 0.35
  const grp = new THREE.Group();
  grp.name = "tarihi-cinaralti";

  // --- stone base slab + wooden plank deck -----------------------------------------
  const stoneTex = textures.cobble.clone();
  stoneTex.needsUpdate = true;
  stoneTex.repeat.set(5, 5);
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(T.hw * 2, 0.7, T.hd * 2),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 })
  );
  slab.receiveShadow = true;
  slab.position.set(T.x, deckTop - 0.04 - 0.35, T.z); // slab top sits just under the planks
  grp.add(slab);

  const plankTex = textures.timberBrown.clone();
  plankTex.needsUpdate = true;
  plankTex.repeat.set(4, 4);
  const planks = new THREE.Mesh(
    new THREE.BoxGeometry(T.hw * 2 - 2.4, 0.08, T.hd * 2 - 2.4),
    new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.85 })
  );
  planks.position.set(T.x, deckTop - 0.04, T.z);
  planks.receiveShadow = true;
  grp.add(planks);

  // low stone kerb on the street side, wooden railing toward the promenade
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.9 });
  [-1, 1].forEach((side) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2 - 0.4, 0.08, 0.1), railMat);
    rail.position.set(T.x, deckTop + 0.85, T.z + side * (T.hd - 0.3));
    grp.add(rail);
    for (let i = -T.hw + 1; i <= T.hw - 1; i += 3) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), railMat);
      post.position.set(T.x + i, deckTop + 0.4, T.z + side * (T.hd - 0.3));
      grp.add(post);
    }
  });

  // --- wooden café building (east end, north of the street mouth) -------------------
  const cafeX = T.x + T.hw - 6;
  const cafeZ = T.z - T.hd + 6.4;
  const cafe = new THREE.Mesh(
    new THREE.BoxGeometry(8, 4.6, 9),
    new THREE.MeshStandardMaterial({ map: textures.timberOchre, roughness: 0.84 })
  );
  cafe.position.set(cafeX, deckTop + 2.3, cafeZ);
  cafe.castShadow = true;
  grp.add(cafe);
  const cafeRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.4, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x8a4a38, flatShading: true })
  );
  cafeRoof.position.set(cafeX, deckTop + 5.7, cafeZ);
  cafeRoof.rotation.y = Math.PI / 4;
  grp.add(cafeRoof);
  ctx.addCollider({ x: cafeX, z: cafeZ, w: 8, d: 9, tag: "cinaralti-cafe" });

  const cinaSign = createShopSignMesh("TARİHİ ÇINARALTI", "#0c4230", "#ffe48f", 7.2, 1.35);
  cinaSign.position.set(cafeX - 4.14, deckTop + 3.9, cafeZ);
  cinaSign.rotation.y = -Math.PI / 2; // faces west, toward the terrace and the sea
  grp.add(cinaSign);

  // --- the massive plane tree ----------------------------------------------------------
  const treeX = T.x - 1;
  const treeZ = T.z - 2;
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.95, flatShading: true });
  const leafA = new THREE.MeshStandardMaterial({ color: 0x2b7e43, flatShading: true });
  const leafB = new THREE.MeshStandardMaterial({ color: 0x41a658, flatShading: true });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 2.2, 9.8, 7), trunkMat);
  trunk.position.set(treeX, deckTop + 4.9, treeZ);
  trunk.castShadow = true;
  grp.add(trunk);
  ctx.addCollider({ x: treeX, z: treeZ, w: 3, d: 3, tag: "cinaralti-tree" });

  [
    [-2.5, 7.6, 1.5, 0.45],
    [2.6, 7.8, -1.4, -0.45],
    [0.5, 8.2, 2.5, 0.35]
  ].forEach(([bx, by, bz, rot]) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 6, 6), trunkMat);
    br.position.set(treeX + bx, deckTop + by, treeZ + bz);
    br.rotation.z = rot;
    br.castShadow = true;
    grp.add(br);
  });
  [
    [0, 11.8, 0, 7.2, leafA],
    [-4.8, 10.0, 2.8, 5.3, leafB],
    [4.6, 10.2, -2.2, 5.2, leafA],
    [1.2, 13.8, 1.8, 5.0, leafB]
  ].forEach(([ox, oy, oz, r, mat]) => {
    const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    cap.position.set(treeX + ox, deckTop + oy, treeZ + oz);
    cap.scale.set(1.2, 0.78, 1.2);
    cap.castShadow = true;
    grp.add(cap);
  });

  // --- ÇAYKUR umbrellas, tables, chairs and tea glasses --------------------------------
  const caykurTex = createShopSignMesh("ÇAYKUR", "#0e6b3f", "#ffffff", 2, 0.6).userData.texture;
  const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: caykurTex, flatShading: true });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xdddddd });
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xefe3ce });
  const teaMat = new THREE.MeshStandardMaterial({ color: 0xc2271f, emissive: 0x450805 });

  [
    [-7.5, -7],
    [-7.5, 6.5],
    [-1.5, 9],
    [3.5, -9]
  ].forEach(([ox, oz]) => {
    const tx = T.x + ox;
    const tz = T.z + oz;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.14, 10), tableMat);
    tbl.position.set(tx, deckTop + 1.05, tz);
    tbl.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 6), trunkMat);
    leg.position.set(tx, deckTop + 0.5, tz);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.28, 8), teaMat);
    tea.position.set(tx + 0.2, deckTop + 1.26, tz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.9, 6), poleMat);
    pole.position.set(tx, deckTop + 2.4, tz);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(2.3, 0.95, 8), umbMat);
    umb.position.set(tx, deckTop + 3.8, tz);
    umb.castShadow = true;
    grp.add(tbl, leg, tea, pole, umb);
    [-1.45, 1.45].forEach((c) => {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), trunkMat);
      chair.position.set(tx + c, deckTop + 0.25, tz);
      grp.add(chair);
    });
    ctx.addCollider({ x: tx, z: tz, w: 2.0, d: 2.0, tag: "cinaralti-table" });
  });
  scene.add(grp);

  // --- BALIKLA corner shop at the Dere Kayığı Sk. / avenue junction ---------------------
  const bp = AVE.at(44, -17);
  const bal = new THREE.Group();
  const balBody = new THREE.Mesh(
    new THREE.BoxGeometry(8, 6, 9),
    new THREE.MeshStandardMaterial({ color: 0x1d68a8, roughness: 0.7 })
  );
  balBody.position.y = 3;
  balBody.castShadow = true;
  const balRoof = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.3, 9.4),
    new THREE.MeshStandardMaterial({ color: 0xf0f3f6 })
  );
  balRoof.position.y = 6.15;
  bal.add(balBody, balRoof);
  const balSignE = createShopSignMesh("BALIKLA", "#0f4c81", "#ffffff", 6, 1.2);
  balSignE.position.set(4.14, 4.3, 0);
  balSignE.rotation.y = Math.PI / 2; // faces east → the avenue
  const balSignS = createShopSignMesh("BALIKLA", "#0f4c81", "#ffffff", 5.5, 1.2);
  balSignS.position.set(0, 4.3, 4.64);
  bal.add(balSignE, balSignS);
  ctx.placeBuilding(bal, bp.x, bp.z, 8, 9, bp.yaw, { tag: "balikla" });

  // small stone-walled café on the south corner of the street mouth
  const sp = AVE.at(78, -16);
  const south = new THREE.Group();
  const sBody = new THREE.Mesh(
    new THREE.BoxGeometry(8, 7, 10),
    new THREE.MeshStandardMaterial({ map: textures.timberWhite, roughness: 0.8 })
  );
  sBody.position.y = 3.5;
  sBody.castShadow = true;
  const sRoof = new THREE.Mesh(new THREE.ConeGeometry(7, 2.6, 4), new THREE.MeshStandardMaterial({ color: 0x9b4b38, flatShading: true }));
  sRoof.position.y = 8.2;
  sRoof.rotation.y = Math.PI / 4;
  const sSign = createShopSignMesh("ÇINARALTI ÇAY OCAĞI", "#1c4a2b", "#ffe9a3", 7, 1.2);
  sSign.position.set(4.14, 3.6, 0);
  sSign.rotation.y = Math.PI / 2;
  south.add(sBody, sRoof, sSign);
  ctx.placeBuilding(south, sp.x, sp.z, 8, 10, sp.yaw, { tag: "cay-ocagi" });

  return { deckTop };
}
