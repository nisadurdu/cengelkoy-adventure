/**
 * ============================================================================
 * 3D Collectibles (10 Çengelköy Cucumbers), Waypoint Beams & Tire Dust FX
 * ============================================================================
 */

import * as THREE from "three";

/**
 * Spawns 10 rotating, glowing 3D Çengelköy Cucumber collectibles snapped to terrain.
 */
/** Cucumbers hover this high above the ground (plus a ±0.2 bob), so they are always >= 1 m up. */
export const CUCUMBER_HOVER = 1.2;

export function createCucumbers(scene, coords, groundHeight) {
  const cucMat = new THREE.MeshStandardMaterial({
    color: 0x38c25c,
    emissive: 0x114f22,
    emissiveIntensity: 0.5,
    roughness: 0.32,
    flatShading: true
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xffd95a,
    emissive: 0xd4a119,
    emissiveIntensity: 0.5
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x6dff9e,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x6dff9e,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide
  });

  return coords.map((loc, idx) => {
    const group = new THREE.Group();
    const baseY = groundHeight(loc.x, loc.z);
    group.position.set(loc.x, baseY, loc.z);

    const spinner = new THREE.Group();
    spinner.position.y = CUCUMBER_HOVER;

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 6, 10), cucMat);
    body.rotation.z = 0.25;
    body.castShadow = true;
    spinner.add(body);

    const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), tipMat);
    blossom.position.set(-0.15, 0.6, 0);
    spinner.add(blossom);

    group.add(spinner);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 9, 12, 1, true), beamMat);
    beam.position.y = 4.5;
    group.add(beam);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.9, 20), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;
    group.add(ring);

    scene.add(group);

    return {
      id: loc.id,
      x: loc.x,
      z: loc.z,
      spot: loc.spot,
      collected: false,
      group,
      spinner,
      ring,
      phase: idx * 0.65
    };
  });
}

/**
 * Glowing 3D Quest Waypoint Pillar.
 */
export function createWaypointBeam(scene, getGround) {
  const group = new THREE.Group();

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.4, 34, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf9d43c,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  beam.position.y = 17;
  group.add(beam);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 2.35, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf9d43c,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;
  group.add(ring);

  scene.add(group);

  return {
    setTarget(target) {
      if (!target) {
        group.visible = false;
        return;
      }
      group.visible = true;
      group.position.set(target.x, getGround()(target.x, target.z), target.z);
    },
    animate(elapsed) {
      if (!group.visible) return;
      const s = 1 + Math.sin(elapsed * 3.5) * 0.16;
      ring.scale.set(s, s, 1);
      beam.rotation.y = elapsed * 0.85;
    }
  };
}

/**
 * Lightweight 3D Tire Dust Particle Pool for arcade driving feedback.
 */
export function createDustEmitter(scene) {
  const particles = [];
  const geo = new THREE.DodecahedronGeometry(0.28, 0);
  const baseMat = new THREE.MeshBasicMaterial({
    color: 0xded6c5,
    transparent: true,
    opacity: 0.6
  });

  function spawn(x, y, z) {
    const mesh = new THREE.Mesh(geo, baseMat.clone());
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.6,
      y + 0.25,
      z + (Math.random() - 0.5) * 0.6
    );
    scene.add(mesh);
    particles.push({
      mesh,
      vy: 0.8 + Math.random() * 0.7,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.25
    });
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.y += p.vy * dt;
      const s = 0.8 + t * 1.8;
      p.mesh.scale.set(s, s, s);
      p.mesh.material.opacity = 0.55 * (1 - t);
    }
  }

  return { spawn, update };
}
