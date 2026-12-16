/**
 * ============================================================================
 * Shared 3D Architectural & Street Prop Builders
 * ============================================================================
 */

import * as THREE from "three";
import { createShopSignMesh, createStripedAwningTexture, createTimberTexture } from "./textures.js";

const TIMBER_WHITE = createTimberTexture("#f4f1e8", "#cbc4b5");
const TIMBER_BROWN = createTimberTexture("#7e502d", "#513119");
const TIMBER_OCHRE = createTimberTexture("#b38246", "#734f24");

/**
 * Detailed multi-story storefront building (Ottoman timber or modern plaster)
 * with cumba bay window, awning, windows, and crisp 3D shop sign.
 */
export function createDetailedShopBuilding({
  w = 8.5,
  d = 10,
  levels = 3,
  style = "modern", // "ottoman-white" | "ottoman-brown" | "ottoman-ochre" | "modern"
  wallColor = 0xf0e4cf,
  roofColor = 0x9b4b38,
  signText = "",
  signBg = "#1c2a3a",
  signFg = "#ffffff",
  signSide = -1, // -1 faces -X, +1 faces +X, 0 faces +Z, 2 faces -Z
  awningColor = null,
  flowerBoxes = false,
  flag = false
}) {
  const grp = new THREE.Group();
  const h = levels * 3.4;

  let bodyMat;
  if (style === "ottoman-white") {
    bodyMat = new THREE.MeshStandardMaterial({ map: TIMBER_WHITE, roughness: 0.78 });
  } else if (style === "ottoman-brown") {
    bodyMat = new THREE.MeshStandardMaterial({ map: TIMBER_BROWN, roughness: 0.85 });
  } else if (style === "ottoman-ochre") {
    bodyMat = new THREE.MeshStandardMaterial({ map: TIMBER_OCHRE, roughness: 0.82 });
  } else {
    bodyMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82, flatShading: true });
  }

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1.2, d), bodyMat);
  body.position.y = (h - 0.6) * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Upper floor windows
  const winMat = new THREE.MeshStandardMaterial({ color: 0x385769, roughness: 0.25, metalness: 0.25 });
  for (let fl = 1; fl < levels; fl++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 1.35, d * 0.72), winMat);
    band.position.y = fl * 3.3 + 0.6;
    grp.add(band);

    if (flowerBoxes) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.45, 0.35, d * 0.6),
        new THREE.MeshStandardMaterial({ color: 0xd9485f })
      );
      box.position.y = fl * 3.3 - 0.15;
      grp.add(box);
    }
  }

  // Ottoman Cumba overhang
  if (style.startsWith("ottoman") && Math.abs(signSide) === 1) {
    const cumba = new THREE.Mesh(new THREE.BoxGeometry(1.15, h * 0.52, d * 0.6), bodyMat);
    cumba.position.set(signSide * (w * 0.5 + 0.48), h * 0.6, 0);
    cumba.castShadow = true;
    grp.add(cumba);
  }

  // Pitched hipped roof
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.8, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, flatShading: true })
  );
  roof.position.y = h + 1.4;
  roof.rotation.y = Math.PI * 0.25;
  roof.castShadow = true;
  grp.add(roof);

  // Shopfront Fascia Sign + Optional Striped Awning
  if (signText) {
    const signLen = Math.abs(signSide) === 1 ? Math.min(d * 0.9, 8.8) : Math.min(w * 0.9, 8.8);
    const sign = createShopSignMesh(signText, signBg, signFg, signLen, 1.28);

    if (signSide === -1 || signSide === 1) {
      sign.position.set(signSide * (w * 0.5 + 0.16), 3.45, 0);
      sign.rotation.y = signSide > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (awningColor) {
        const awn = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.2, signLen),
          new THREE.MeshStandardMaterial({ map: createStripedAwningTexture(awningColor, "#ffffff") })
        );
        awn.position.set(signSide * (w * 0.5 + 1.25), 2.75, 0);
        awn.rotation.z = signSide > 0 ? -0.25 : 0.25;
        grp.add(awn);
      }
    } else {
      const zDir = signSide === 0 ? 1 : -1;
      sign.position.set(0, 3.45, zDir * (d * 0.5 + 0.16));
      if (zDir < 0) sign.rotation.y = Math.PI;
    }
    grp.add(sign);
  }

  if (flag) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
    pole.position.set(signSide * (w * 0.5 + 0.6), 4.6, d * 0.35);
    const trFlag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xd91c24, side: THREE.DoubleSide })
    );
    trFlag.position.set(signSide * (w * 0.5 + 0.6), 5.2, d * 0.35 + 0.7);
    trFlag.rotation.y = Math.PI / 2;
    grp.add(pole, trFlag);
  }

  return grp;
}

export function createVehicle(type = "car", color = 0x3b6fa8, plateText = "") {
  const g = new THREE.Group();
  const isVan = type === "van";
  const isScooter = type === "scooter";

  if (isScooter) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.75, 1.5),
      new THREE.MeshStandardMaterial({ color })
    );
    body.position.y = 0.55;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    stem.position.set(0, 0.9, -0.55);
    g.add(body, stem);
    return g;
  }

  const len = isVan ? 5.1 : 4.2;
  const h = isVan ? 1.55 : 0.9;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, h, len),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 })
  );
  body.position.y = 0.38 + h * 0.5;
  body.castShadow = true;
  g.add(body);

  if (!isVan) {
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.7, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xcbe7ee, roughness: 0.25 })
    );
    cabin.position.set(0, 1.48, -0.1);
    cabin.castShadow = true;
    g.add(cabin);
  } else {
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.65, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xaad4e0 })
    );
    windshield.position.set(0, 1.65, -len * 0.5 + 0.05);
    g.add(windshield);
  }

  if (plateText) {
    const sign = createShopSignMesh(plateText, "#ffcf24", "#111111", 1.35, 0.42);
    sign.position.set(0, 1.98, -0.1);
    g.add(sign);
  }

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22 });
  [[-1.02, 1.35], [1.02, 1.35], [-1.02, -1.35], [1.02, -1.35]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    g.add(w);
  });
  return g;
}

export function createPedestrian(coatColor = 0x3b6fa8) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.9, 0.28),
    new THREE.MeshStandardMaterial({ color: coatColor, flatShading: true })
  );
  body.position.y = 0.95;
  body.castShadow = true;
  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.55, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x263244 })
  );
  legs.position.y = 0.28;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf4c7ac })
  );
  head.position.y = 1.6;
  g.add(body, legs, head);
  return g;
}

export function createFishingBoat(hullColor = 0xedf2f4, boatName = "") {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.15, 6.8),
    new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.55, flatShading: true })
  );
  hull.castShadow = true;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 1.25, 2.3),
    new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.5 })
  );
  cabin.position.set(0, 1.0, -0.6);
  g.add(hull, cabin);

  if (boatName) {
    const nameSign = createShopSignMesh(boatName, "#194f7a", "#ffffff", 2.1, 0.52);
    nameSign.position.set(1.3, 0.35, 0.8);
    nameSign.rotation.y = Math.PI / 2;
    g.add(nameSign);
  }
  return g;
}

export function createPlaneTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35 * scale, 0.54 * scale, 4.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5d3e26, flatShading: true })
  );
  trunk.position.y = 2.1 * scale;
  trunk.castShadow = true;

  const crown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(3.2 * scale, 1),
    new THREE.MeshStandardMaterial({ color: 0x2f8746, flatShading: true })
  );
  crown.position.y = 5.6 * scale;
  crown.scale.set(1.22, 0.82, 1.22);
  crown.castShadow = true;
  g.add(trunk, crown);
  return g;
}

export function createYellowBlackBollard() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 8), new THREE.MeshStandardMaterial({ color: 0x1c1f22 }));
  base.position.y = 0.22;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.45, 8), new THREE.MeshStandardMaterial({ color: 0xf7cf2d }));
  top.position.y = 0.65;
  g.add(base, top);
  return g;
}

export function createStreetLamp() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 6), new THREE.MeshStandardMaterial({ color: 0x263433 }));
  pole.position.y = 2.6;
  pole.castShadow = true;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xffe07d, emissiveIntensity: 0.75 })
  );
  globe.position.y = 5.3;
  g.add(pole, globe);
  return g;
}


export function createBench() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x23282c, metalness: 0.4, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.55), wood);
  seat.position.y = 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.08), wood);
  back.position.set(0, 0.85, 0.26);
  back.rotation.x = -0.15;
  [-0.85, 0.85].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.5), iron);
    leg.position.set(x, 0.25, 0.02);
    g.add(leg);
  });
  seat.castShadow = true;
  g.add(seat, back);
  return g; // sitter faces -Z
}

export function createCypress(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25 * scale, 0.4 * scale, 2.6 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c3c24, flatShading: true })
  );
  trunk.position.y = 1.3 * scale;
  const crown = new THREE.Mesh(
    new THREE.ConeGeometry(1.7 * scale, 8 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x1e5633, flatShading: true })
  );
  crown.position.y = 6 * scale;
  crown.castShadow = true;
  g.add(trunk, crown);
  return g;
}


export function createConcreteBollard() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.24, 0.8, 10),
    new THREE.MeshStandardMaterial({ color: 0xb4b0a6, roughness: 0.95 })
  );
  body.position.y = 0.4;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xc2beb3, roughness: 0.95 })
  );
  cap.position.y = 0.8;
  body.castShadow = true;
  g.add(body, cap);
  return g;
}
