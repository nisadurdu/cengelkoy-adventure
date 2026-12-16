/**
 * ============================================================================
 * Kenney CC0 Low-Poly Asset Loader + Procedural Three.js Fallbacks
 * Attempts to load optional GLB files from `/models/` via GLTFLoader,
 * falling back seamlessly to stylized Kenney-CC0-inspired Three.js meshes.
 * ============================================================================
 */

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const gltfLoader = new GLTFLoader();

async function tryLoadGLB(url) {
  try {
    const res = await fetch(url, { method: "HEAD" });
    if (!res.ok) return null;
    const gltf = await gltfLoader.loadAsync(url);
    return gltf;
  } catch {
    return null;
  }
}

/**
 * Loads Kenney CC0 Female Protagonist (`/models/character-female.glb`)
 * or constructs a stylized low-poly female character with animated limbs & jump pose.
 */
export async function loadFemaleProtagonist() {
  const gltf = await tryLoadGLB("./models/character-female.glb");
  if (gltf) {
    const model = gltf.scene;
    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    const mixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
    const walkAction = mixer && gltf.animations[0] ? mixer.clipAction(gltf.animations[0]) : null;
    if (walkAction) walkAction.play();
    return {
      mesh: model,
      source: "Kenney CC0 GLB",
      animate(dt, speed) {
        if (mixer) {
          mixer.timeScale = speed > 0.2 ? Math.max(0.7, speed / 7) : 0;
          mixer.update(dt);
        }
      }
    };
  }

  // Procedural Kenney-CC0-inspired low-poly female character
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x229988, roughness: 0.65, flatShading: true });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfcf6ea, roughness: 0.7 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x2c4770, roughness: 0.8, flatShading: true });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7cbb0, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x623722, roughness: 0.75, flatShading: true });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xd9904f, roughness: 0.6 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  rig.add(torso);

  const jacketL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.31), jacketMat);
  jacketL.position.set(-0.18, 1.13, 0);
  jacketL.castShadow = true;
  const jacketR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.31), jacketMat);
  jacketR.position.set(0.18, 1.13, 0);
  jacketR.castShadow = true;
  rig.add(jacketL, jacketR);

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.24), bagMat);
  bag.position.set(0.28, 0.88, 0.04);
  bag.castShadow = true;
  rig.add(bag);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.6;
  head.castShadow = true;
  rig.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.236, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hairCap.position.set(0, 1.63, 0.02);
  hairCap.rotation.x = 0.2;
  rig.add(hairCap);

  const ponytailPivot = new THREE.Group();
  ponytailPivot.position.set(0, 1.62, 0.21);
  const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), hairMat);
  ponytail.position.set(0, -0.18, 0.06);
  ponytail.rotation.x = Math.PI - 0.35;
  ponytail.castShadow = true;
  ponytailPivot.add(ponytail);
  rig.add(ponytailPivot);

  const makeLeg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0.84, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.2), jeansMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.3), shoeMat);
    shoe.position.set(0, -0.76, -0.04);
    shoe.castShadow = true;
    p.add(leg, shoe);
    rig.add(p);
    return p;
  };
  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);

  const makeArm = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 1.35, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.16), jacketMat);
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), skinMat);
    hand.position.y = -0.48;
    p.add(sleeve, hand);
    rig.add(p);
    return p;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);

  let cycle = 0;

  return {
    mesh: root,
    source: "Kenney-Style Procedural",
    animate(dt, speed, isSprinting, isAirborne) {
      if (isAirborne) {
        leftLeg.rotation.x = 0.4;
        rightLeg.rotation.x = -0.3;
        leftArm.rotation.x = -0.7;
        rightArm.rotation.x = -0.7;
        ponytailPivot.rotation.x = 0.45;
        return;
      }
      if (speed > 0.25) {
        cycle += dt * Math.max(8, speed * 0.95); // stride frequency follows the faster walk / sprint speeds
        const swing = Math.sin(cycle) * (isSprinting ? 0.85 : 0.58);
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.85;
        rightArm.rotation.x = swing * 0.85;
        rig.position.y = Math.abs(Math.sin(cycle)) * 0.06;
        ponytailPivot.rotation.x = 0.2 + Math.sin(cycle * 2) * 0.18;
      } else {
        cycle = 0;
        leftLeg.rotation.x *= 0.8;
        rightLeg.rotation.x *= 0.8;
        leftArm.rotation.x *= 0.8;
        rightArm.rotation.x *= 0.8;
        rig.position.y = Math.sin(performance.now() * 0.003) * 0.016;
        ponytailPivot.rotation.x = 0.05;
      }
    }
  };
}

/**
 * Loads Kenney CC0 Hatchback (`/models/car-hatchback.glb`) or constructs
 * a stylized low-poly city hatchback with steering wheels & floating beacon.
 */
export async function loadPlayerCar() {
  const gltf = await tryLoadGLB("./models/car-hatchback.glb");
  const root = new THREE.Group();

  let driverGroup = null;
  let animateWheels = null;

  if (gltf) {
    const model = gltf.scene;
    model.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    root.add(model);
  } else {
    const paintMat = new THREE.MeshStandardMaterial({
      color: 0x26b5a2,
      roughness: 0.34,
      metalness: 0.22,
      flatShading: true
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbfeaf0,
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.82
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2ebea, metalness: 0.5 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.88, 4.4), paintMat);
    chassis.position.y = 0.78;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    root.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.76, 2.25), glassMat);
    cabin.position.set(0, 1.54, 0.15);
    cabin.castShadow = true;
    root.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 2.0), paintMat);
    roof.position.set(0, 1.94, 0.15);
    root.add(roof);

    driverGroup = new THREE.Group();
    const dHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf7cbb0 })
    );
    dHead.position.set(-0.36, 1.56, 0.05);
    const dHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x623722 })
    );
    dHair.position.set(-0.36, 1.61, 0.1);
    driverGroup.add(dHead, dHair);
    driverGroup.visible = false;
    root.add(driverGroup);

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff8b5,
      emissive: 0xffe670,
      emissiveIntensity: 0.9
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xb81414,
      emissiveIntensity: 0.7
    });
    [-0.72, 0.72].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.1), headMat);
      hl.position.set(lx, 0.82, -2.21);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.1), tailMat);
      tl.position.set(lx, 0.84, 2.21);
      root.add(hl, tl);
    });

    const makeWheel = (wx, wz) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, 0.38, wz);
      const spinPivot = new THREE.Group();

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 12), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), rimMat);
      rim.rotation.z = Math.PI / 2;

      spinPivot.add(tire, rim);
      steerPivot.add(spinPivot);
      root.add(steerPivot);
      return { steerPivot, spinPivot };
    };

    const wFL = makeWheel(-1.08, -1.32);
    const wFR = makeWheel(1.08, -1.32);
    const wRL = makeWheel(-1.08, 1.32);
    const wRR = makeWheel(1.08, 1.32);

    animateWheels = (dt, speed, steer) => {
      const spin = -speed * dt * 2.4;
      [wFL, wFR, wRL, wRR].forEach((w) => {
        w.spinPivot.rotation.x += spin;
      });
      wFL.steerPivot.rotation.y = steer * 0.42;
      wFR.steerPivot.rotation.y = steer * 0.42;
    };
  }

  // Floating glowing beacon ring when waiting at İSPARK
  const markerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.7, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x56e0c8, transparent: true, opacity: 0.8 })
  );
  markerRing.rotation.x = Math.PI / 2;
  markerRing.position.y = 2.9;
  root.add(markerRing);

  return {
    mesh: root,
    source: gltf ? "Kenney CC0 GLB" : "Kenney-Style Procedural",
    setOccupied(occupied) {
      if (driverGroup) driverGroup.visible = occupied;
      markerRing.visible = !occupied;
    },
    animate(dt, speed, steerInput, elapsed) {
      if (animateWheels) animateWheels(dt, speed, steerInput);
      if (markerRing.visible) {
        markerRing.position.y = 2.9 + Math.sin(elapsed * 3.2) * 0.25;
        markerRing.rotation.z = elapsed * 1.4;
      }
    }
  };
}
