/**
 * ============================================================================
 * ÇENGELKÖY ADVENTURE — Vite + Three.js Open-World Main Entry
 * ============================================================================
 */

import * as THREE from "three";
import { loadTerrainElevation, getCoastlineX } from "./geo/terrainLoader.js";
import { loadOsmNeighborhood } from "./geo/osmLoader.js";
import { WORLD_LIMITS, LANDMARKS, QUESTS, CUCUMBER_COORDS, getZoneLabel } from "./data/worldConfig.js";
import { loadFemaleProtagonist, loadPlayerCar } from "./assets/kenneyLoader.js";
import { buildWorld } from "./world/worldBuilder.js";
import { createCucumbers, createWaypointBeam, createDustEmitter, CUCUMBER_HOVER } from "./world/effects.js";
import { PIERS } from "./geo/layout.js";
import { sampleVehiclePose, applyVehiclePose } from "./geo/vehiclePose.js";
import { CircularMinimap } from "./ui/minimap.js";

// ----------------------------------------------------------------------------
// DOM ELEMENTS
// ----------------------------------------------------------------------------
const canvas = document.getElementById("webgl-canvas");
const introOverlay = document.getElementById("intro-overlay");
const btnHowMade = document.getElementById("btn-how-made");
const btnControls = document.getElementById("btn-controls");
const infoModal = document.getElementById("info-modal");
const infoModalTitle = document.getElementById("info-modal-title");
const infoModalBody = document.getElementById("info-modal-body");
const infoCloseBtn = document.getElementById("info-close-btn");

const gameHud = document.getElementById("game-hud");
const pipelineBadge = document.getElementById("pipeline-badge");
const soundBtn = document.getElementById("sound-btn");

const pointsValueEl = document.getElementById("points-value");
const cucumberBoxEl = document.getElementById("cucumber-box");
const cucumberValueEl = document.getElementById("cucumber-value");

const activeQuestBadgeEl = document.getElementById("active-quest-badge");
const questTimerEl = document.getElementById("quest-timer");
const activeQuestTitleEl = document.getElementById("active-quest-title");
const activeQuestDescEl = document.getElementById("active-quest-desc");
const questDistanceEl = document.getElementById("quest-distance");
const questDirectionEl = document.getElementById("quest-direction");
const questChecklistEl = document.getElementById("quest-checklist");

const minimapCanvas = document.getElementById("minimap-canvas");
const actionPromptEl = document.getElementById("action-prompt");
const actionPromptTextEl = document.getElementById("action-prompt-text");
const zoneBadgeEl = document.getElementById("zone-badge");
const vehiclePillEl = document.getElementById("vehicle-pill");
const toastContainer = document.getElementById("toast-container");

const victoryModal = document.getElementById("victory-modal");
const finalPointsEl = document.getElementById("final-points");
const playAgainBtn = document.getElementById("play-again-btn");

// ----------------------------------------------------------------------------
// WEB AUDIO SFX + ENGINE HUM
// ----------------------------------------------------------------------------
const Sound = {
  enabled: true,
  ctx: null,
  engineOsc: null,
  engineGain: null,

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  tone(freq, dur = 0.14, type = "sine", vol = 0.11, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  updateEngine(active, speed) {
    if (!this.enabled || !active) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      this.engineOsc.type = "sawtooth";
      this.engineGain.gain.value = 0.0001;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 260;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
    }
    const freq = 52 + Math.abs(speed) * 3.4;
    const vol = 0.025 + Math.min(0.04, Math.abs(speed) * 0.0016);
    this.engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.08);
  },

  start() {
    this.tone(392, 0.16, "triangle", 0.12, 0);
    this.tone(523.25, 0.18, "triangle", 0.12, 0.09);
    this.tone(659.25, 0.25, "triangle", 0.13, 0.18);
  },
  jump() {
    this.tone(320, 0.1, "sine", 0.09, 0);
    this.tone(480, 0.12, "sine", 0.07, 0.05);
  },
  cucumber() {
    this.tone(620, 0.11, "sine", 0.13, 0);
    this.tone(930, 0.18, "sine", 0.13, 0.08);
  },
  quest() {
    this.tone(523.25, 0.14, "triangle", 0.13, 0);
    this.tone(659.25, 0.14, "triangle", 0.13, 0.1);
    this.tone(783.99, 0.24, "triangle", 0.14, 0.2);
  },
  car() {
    this.tone(165, 0.1, "square", 0.07, 0);
    this.tone(240, 0.12, "triangle", 0.08, 0.06);
  },
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.26, "triangle", 0.14, i * 0.1));
  }
};

// ----------------------------------------------------------------------------
// THREE.JS RENDERER, SCENE & LIGHTING
// ----------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbce2ee);
scene.fog = new THREE.FogExp2(0xc4e5ed, 0.0018);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.4, 850);

const hemiLight = new THREE.HemisphereLight(0xffe9cc, 0x35644a, 0.96);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffebd0, 1.68);
sunLight.position.set(-55, 78, 45);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 260;
const shadowBox = 78;
sunLight.shadow.camera.left = -shadowBox;
sunLight.shadow.camera.right = shadowBox;
sunLight.shadow.camera.top = shadowBox;
sunLight.shadow.camera.bottom = -shadowBox;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// ----------------------------------------------------------------------------
// APPLICATION STATE
// ----------------------------------------------------------------------------
let world = null;
let sampleElevation = () => 0.65; // raw terrain model (used only while building the world)
let groundAt = () => 0.65; // exact floor height (terrain mesh triangles + roads + decks + piers)
let osmData = { roads: [], buildings: [], parks: [] };
let character = null;
let playerCar = null;
let cucumbers = [];
let waypointBeam = null;
let dustEmitter = createDustEmitter(scene);
const minimap = new CircularMinimap(minimapCanvas);

let worldReady = false;
let gameMode = "intro"; // "intro" | "swooping" | "playing" | "victory"
let swoopProgress = 0;
const swoopStartPos = new THREE.Vector3();
const swoopStartLook = new THREE.Vector3();

let points = 0;
let elapsedPlayTime = 0;
const completedQuests = new Set();

const playerState = {
  x: LANDMARKS.startPoint.x,
  y: 0.65,
  z: LANDMARKS.startPoint.z,
  vy: 0,
  onGround: true,
  yaw: LANDMARKS.startPoint.yaw,
  inCar: false
};

const carState = {
  x: LANDMARKS.ispark.carSpawn.x,
  z: LANDMARKS.ispark.carSpawn.z,
  yaw: LANDMARKS.ispark.carSpawn.yaw,
  pitch: 0,
  roll: 0,
  speed: 0,
  distanceDriven: 0,
  dustTimer: 0
};

const camState = {
  yaw: 0,
  pitch: 0.34,
  distance: 9.8,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  pos: new THREE.Vector3(),
  lookAt: new THREE.Vector3(),
  posVel: new THREE.Vector3(),
  lookVel: new THREE.Vector3(),
  fov: 56
};

// character locomotion (units per second)
const WALK_SPEED = 13.5;
const SPRINT_SPEED = 24.5;
const GROUND_ACCEL = 62;
const GROUND_DECEL = 85;
const playerSpeed = { v: 0 };
const carPose = {};

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const targetCharQuat = new THREE.Quaternion();
const keys = new Set();
let activeAction = null;

// ----------------------------------------------------------------------------
// ASYNC GEO + ASSET PIPELINE BOOTSTRAP
// ----------------------------------------------------------------------------
async function initWorld() {
  const [terrainRes, osmRes, charRes, carRes] = await Promise.all([
    loadTerrainElevation(),
    loadOsmNeighborhood(),
    loadFemaleProtagonist(),
    loadPlayerCar()
  ]);

  sampleElevation = terrainRes.sampleElevation;
  osmData = osmRes;
  character = charRes;
  playerCar = carRes;

  scene.add(character.mesh);
  scene.add(playerCar.mesh);

  world = buildWorld({ scene, sampleElevation, osmData });
  groundAt = world.ground.height; // exact barycentric terrain + road/deck/pier surfaces
  cucumbers = createCucumbers(scene, CUCUMBER_COORDS, groundAt);
  waypointBeam = createWaypointBeam(scene, () => groundAt);

  pipelineBadge.textContent = `${osmRes.source.includes("Live") ? "Live OSM" : "OSM GeoJSON"} • ${
    terrainRes.source.includes("Live") ? "Terrarium DEM" : "Coastal DEM"
  }`;

  resetGameState();
  worldReady = true;
}

function resetGameState() {
  points = 0;
  elapsedPlayTime = 0;
  completedQuests.clear();

  playerState.x = LANDMARKS.startPoint.x;
  playerState.z = LANDMARKS.startPoint.z;
  playerState.y = groundAt(playerState.x, playerState.z);
  playerState.vy = 0;
  playerState.onGround = true;
  playerSpeed.v = 0;
  playerState.yaw = LANDMARKS.startPoint.yaw;
  playerState.inCar = false;
  if (character) character.mesh.visible = true;

  carState.x = LANDMARKS.ispark.carSpawn.x;
  carState.z = LANDMARKS.ispark.carSpawn.z;
  carState.yaw = LANDMARKS.ispark.carSpawn.yaw;
  carState.speed = 0;
  carState.distanceDriven = 0;
  if (playerCar) playerCar.setOccupied(false);

  cucumbers.forEach((c) => {
    c.collected = false;
    c.group.visible = true;
  });

  camState.yaw = 0;
  camState.pitch = 0.34;
  camState.distance = 9.8;
  if (character) {
    character.mesh.quaternion.setFromAxisAngle(UP_AXIS, playerState.yaw);
  }

  syncTransforms();
  updateHUD();
}

function syncTransforms() {
  if (character) {
    character.mesh.position.set(playerState.x, playerState.y, playerState.z);
  }
  if (playerCar) {
    // all four wheels sit on the exact ground surface: height + pitch + roll from the contact points
    sampleVehiclePose(groundAt, carState.x, carState.z, carState.yaw, 2.7, 2.1, carPose);
    const k = 0.35; // light smoothing of the tilt only (height is always exact)
    carState.pitch += (carPose.pitch - carState.pitch) * k;
    carState.roll += (carPose.roll - carState.roll) * k;
    applyVehiclePose(playerCar.mesh, carState.x, carState.z, carState.yaw, {
      y: carPose.y,
      pitch: carState.pitch,
      roll: carState.roll
    });
  }
}

// ----------------------------------------------------------------------------
// TITLE SCREEN & MODALS
// ----------------------------------------------------------------------------
btnHowMade.addEventListener("click", (e) => {
  e.stopPropagation();
  infoModalTitle.textContent = "How It Was Made";
  infoModalBody.innerHTML = `
    <p><strong>Çengelköy Adventure</strong> recreates the real Bosphorus coastline between <strong>Çengelköy Center</strong> and <strong>Kuleli Military High School</strong> using an open-data 3D web pipeline:</p>
    <ul class="info-list">
      <li><strong>Real Elevation (DEM):</strong> Samples Mapzen AWS Terrarium elevation tiles (<code>z=14</code>) for <code>41.046°–41.0565° N</code>, <code>29.048°–29.056° E</code> with coastal sea-level alignment at <code>y = 0</code>.</li>
      <li><strong>OpenStreetMap Geometry:</strong> Parses real OSM street ways (<code>Çengelköy Cd.</code>, <code>Kuleli Cd.</code>, <code>Görgeç Sk.</code>, <code>Dere Kayığı Sk.</code>, <code>Tahirpaşa Sk.</code>) and building footprints into extruded 3D blocks.</li>
      <li><strong>Three.js + Kenney CC0 Pipeline:</strong> Procedural Bosphorus GLSL water shader, custom 3D Çengelköy landmarks, and Kenney-style character &amp; vehicle rigs.</li>
    </ul>
  `;
  infoModal.classList.remove("hidden");
});

btnControls.addEventListener("click", (e) => {
  e.stopPropagation();
  infoModalTitle.textContent = "Controls";
  infoModalBody.innerHTML = `
    <ul class="info-list">
      <li><strong>W A S D / Arrow Keys:</strong> Walk on foot or drive the car (gas/brake/steer).</li>
      <li><strong>Shift:</strong> Sprint while on foot.</li>
      <li><strong>Space:</strong> Jump.</li>
      <li><strong>Mouse Drag / Scroll:</strong> Orbit camera around your character and zoom in/out.</li>
      <li><strong>E:</strong> Interact with landmarks (drink tea, eat waffle, salute Kuleli), enter the car at İSPARK, or exit &amp; park inside the yellow bay.</li>
    </ul>
  `;
  infoModal.classList.remove("hidden");
});

infoCloseBtn.addEventListener("click", () => infoModal.classList.add("hidden"));
infoModal.addEventListener("click", (e) => {
  if (e.target === infoModal) infoModal.classList.add("hidden");
});

introOverlay.addEventListener("click", startFromIntro);
introOverlay.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    startFromIntro();
  }
});

function startFromIntro() {
  if (gameMode !== "intro" || !worldReady) return;
  Sound.start();
  gameMode = "swooping";
  swoopProgress = 0;
  swoopStartPos.copy(camera.position);
  swoopStartLook.set(-15, 6, -40);

  introOverlay.classList.add("starting");

  setTimeout(() => {
    introOverlay.classList.add("fade-out");
    gameHud.classList.remove("hidden");
  }, 460);

  setTimeout(() => {
    introOverlay.classList.add("hidden");
    introOverlay.classList.remove("starting", "fade-out");
  }, 1050);
}

// ----------------------------------------------------------------------------
// INPUT EVENTS
// ----------------------------------------------------------------------------
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
    e.preventDefault();
  }
  keys.add(k);

  if (gameMode === "playing" && !e.repeat) {
    if (k === "e" || k === "f") {
      triggerActiveAction();
    } else if (k === " " && !playerState.inCar && playerState.onGround) {
      playerState.vy = 8.4;
      playerState.onGround = false;
      Sound.jump();
    }
  }
});

window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("pointerdown", (e) => {
  if (gameMode !== "playing") return;
  camState.isDragging = true;
  camState.lastX = e.clientX;
  camState.lastY = e.clientY;
});

canvas.addEventListener("dblclick", () => {
  if (gameMode === "playing" && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});

window.addEventListener("pointermove", (e) => {
  if (gameMode !== "playing") return;
  const locked = document.pointerLockElement === canvas;
  if (!camState.isDragging && !locked) return;

  const dx = locked ? e.movementX : e.clientX - camState.lastX;
  const dy = locked ? e.movementY : e.clientY - camState.lastY;
  camState.lastX = e.clientX;
  camState.lastY = e.clientY;
  camState.yaw -= dx * 0.0052;
  camState.pitch = clamp(camState.pitch + dy * 0.0038, 0.14, 0.92);
});

window.addEventListener("pointerup", () => {
  camState.isDragging = false;
});

canvas.addEventListener(
  "wheel",
  (e) => {
    if (gameMode !== "playing") return;
    camState.distance = clamp(camState.distance + e.deltaY * 0.008, 6, 20);
  },
  { passive: true }
);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

soundBtn.addEventListener("click", () => {
  Sound.enabled = !Sound.enabled;
  soundBtn.textContent = Sound.enabled ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  if (!Sound.enabled) Sound.updateEngine(false, 0);
});

playAgainBtn.addEventListener("click", () => {
  victoryModal.classList.add("hidden");
  resetGameState();
  gameMode = "playing";
  showToast("New Çengelköy adventure started!", "quest");
});

// ----------------------------------------------------------------------------
// COLLISIONS
// ----------------------------------------------------------------------------
/** Walkable wooden piers (see PIERS) reach over the water; only pedestrians may use them. */
function resolveCollisions(x, z, radius) {
  let nx = clamp(x, WORLD_LIMITS.minX, WORLD_LIMITS.maxX);
  let nz = clamp(z, WORLD_LIMITS.minZ, WORLD_LIMITS.maxZ);

  // Bosphorus seawall (pedestrians may step out onto the piers)
  const minShore = getCoastlineX(nz) + 1.5 + radius;
  if (nx < minShore) {
    const pier = radius < 1 ? PIERS.find((p) => Math.abs(nz - p.z) <= p.hw - radius + 0.05) : null;
    if (pier) {
      const c = getCoastlineX(pier.z);
      nx = Math.max(nx, c - pier.length + radius);
    } else {
      nx = minShore;
      // slide along the wall instead of sticking to it
    }
  }
  // keep pedestrians inside the pier width while they are out over the water
  if (radius < 1) {
    for (const p of PIERS) {
      const c = getCoastlineX(p.z);
      if (nx < c + 1.2 && nx > c - p.length - 1 && Math.abs(nz - p.z) < p.hw + 3) {
        nz = clamp(nz, p.z - p.hw + radius, p.z + p.hw - radius);
      }
    }
  }

  // oriented-box colliders (buildings, props, parked cars)
  for (const c of world?.colliders || []) {
    const dx = nx - c.x;
    const dz = nz - c.z;
    if (dx * dx + dz * dz > (c.r + radius) * (c.r + radius)) continue;
    // world → box-local
    const lx = dx * c.cos - dz * c.sin;
    const lz = dx * c.sin + dz * c.cos;
    const cx = clamp(lx, -c.hw, c.hw);
    const cz = clamp(lz, -c.hd, c.hd);
    let ox = lx - cx;
    let oz = lz - cz;
    const d2 = ox * ox + oz * oz;
    if (d2 >= radius * radius) continue;
    let pushX;
    let pushZ;
    if (d2 > 1e-8) {
      const dist = Math.sqrt(d2);
      const push = radius - dist;
      pushX = (ox / dist) * push;
      pushZ = (oz / dist) * push;
    } else {
      // centre is inside the box: leave through the nearest face
      const toX = c.hw - Math.abs(lx);
      const toZ = c.hd - Math.abs(lz);
      if (toX < toZ) {
        pushX = Math.sign(lx || 1) * (toX + radius);
        pushZ = 0;
      } else {
        pushX = 0;
        pushZ = Math.sign(lz || 1) * (toZ + radius);
      }
    }
    // box-local → world
    nx += pushX * c.cos + pushZ * c.sin;
    nz += -pushX * c.sin + pushZ * c.cos;
  }
  return { x: nx, z: nz };
}

// ----------------------------------------------------------------------------
// QUESTS, CAR, POINTS & COLLECTIBLES
// ----------------------------------------------------------------------------
function getNextQuest() {
  return QUESTS.find((q) => !completedQuests.has(q.id)) || null;
}

function isCarInParkingBay() {
  const bay = LANDMARKS.ispark.parkingBay;
  return Math.hypot(carState.x - bay.x, carState.z - bay.z) <= bay.tolerance;
}

function updateContextAction() {
  activeAction = null;

  if (playerState.inCar) {
    if (isCarInParkingBay()) {
      activeAction = { type: "park-car", prompt: "Press E to Park & Exit Car" };
    } else {
      activeAction = { type: "exit-car", prompt: "Press E to Exit Car" };
    }
  } else {
    if (
      !completedQuests.has("drink-tea") &&
      Math.hypot(playerState.x - LANDMARKS.cinaralti.x, playerState.z - LANDMARKS.cinaralti.z) <=
        LANDMARKS.cinaralti.interactRadius
    ) {
      activeAction = { type: "quest", questId: "drink-tea", prompt: QUESTS[0].prompt };
    } else if (
      !completedQuests.has("eat-waffle") &&
      Math.hypot(playerState.x - LANDMARKS.waffles.x, playerState.z - LANDMARKS.waffles.z) <=
        LANDMARKS.waffles.interactRadius
    ) {
      activeAction = { type: "quest", questId: "eat-waffle", prompt: QUESTS[1].prompt };
    } else if (
      !completedQuests.has("visit-kuleli") &&
      Math.hypot(playerState.x - LANDMARKS.kuleli.x, playerState.z - LANDMARKS.kuleli.z) <=
        LANDMARKS.kuleli.interactRadius
    ) {
      activeAction = { type: "quest", questId: "visit-kuleli", prompt: QUESTS[4].prompt };
    } else if (Math.hypot(playerState.x - carState.x, playerState.z - carState.z) <= 5.4) {
      activeAction = { type: "enter-car", prompt: "Press E to Drive" };
    }
  }

  if (activeAction) {
    actionPromptTextEl.textContent = activeAction.prompt;
    actionPromptEl.classList.remove("hidden");
  } else {
    actionPromptEl.classList.add("hidden");
  }
}

function triggerActiveAction() {
  if (!activeAction) return;
  if (activeAction.type === "quest") {
    const q = QUESTS.find((item) => item.id === activeAction.questId);
    if (q) completeQuest(q.id, q.points);
  } else if (activeAction.type === "enter-car") {
    enterCar();
  } else if (activeAction.type === "exit-car") {
    exitCar(false);
  } else if (activeAction.type === "park-car") {
    parkCarCleanly();
  }
}

function enterCar() {
  playerState.inCar = true;
  character.mesh.visible = false;
  playerCar.setOccupied(true);
  carState.speed = 0;
  Sound.car();
  vehiclePillEl.textContent = "🚗 Driving Car";
  showToast("Entered the car! W/S gas & brake, A/D steer.");
}

function exitCar(silent) {
  playerState.inCar = false;
  carState.speed = 0;
  Sound.updateEngine(false, 0);
  playerCar.setOccupied(false);

  const offsetAngle = carState.yaw + Math.PI * 0.5;
  const exitPos = resolveCollisions(
    carState.x + Math.sin(offsetAngle) * 2.5,
    carState.z + Math.cos(offsetAngle) * 2.5,
    0.55
  );
  playerState.x = exitPos.x;
  playerState.z = exitPos.z;
  playerState.y = groundAt(playerState.x, playerState.z);
  playerState.vy = 0;
  playerState.onGround = true;
  playerState.yaw = carState.yaw;

  character.mesh.visible = true;
  Sound.car();
  vehiclePillEl.textContent = "🚶 On Foot";
  if (!silent) showToast("Exited the car.");
}

function parkCarCleanly() {
  const bay = LANDMARKS.ispark.parkingBay;
  carState.x = bay.x;
  carState.z = bay.z;
  carState.yaw = bay.yaw;

  if (!completedQuests.has("drive-car")) {
    completeQuest("drive-car", QUESTS[2].points);
  }
  completeQuest("park-car", QUESTS[3].points);
  exitCar(true);
}

function completeQuest(questId, rewardPoints) {
  if (completedQuests.has(questId)) return;
  completedQuests.add(questId);
  points += rewardPoints;
  Sound.quest();

  const msgs = {
    "drink-tea": "Drank Turkish tea under the Tarihi Çınaraltı plane tree!",
    "eat-waffle": "Ate a fresh waffle at Granny's Waffles & Kumpir!",
    "drive-car": "Bosphorus Drive complete! Return to İSPARK to park.",
    "park-car": "Parked cleanly inside the İSPARK yellow bay!",
    "visit-kuleli": "Reached Kuleli Military High School & admired the Bosphorus!"
  };
  showToast(msgs[questId] || "Quest completed!", "quest");
  updateHUD();
  checkVictory();
}

function checkCucumbers() {
  const px = playerState.inCar ? carState.x : playerState.x;
  const pz = playerState.inCar ? carState.z : playerState.z;
  const rad = playerState.inCar ? 3.4 : 2.6;

  for (const cuc of cucumbers) {
    if (cuc.collected) continue;
    if (Math.hypot(px - cuc.x, pz - cuc.z) <= rad) {
      cuc.collected = true;
      cuc.group.visible = false;
      points += 100;
      Sound.cucumber();

      const count = cucumbers.filter((c) => c.collected).length;
      cucumberValueEl.textContent = `${count} / 10`;
      cucumberBoxEl.classList.remove("bump");
      void cucumberBoxEl.offsetWidth;
      cucumberBoxEl.classList.add("bump");
      showToast(`Collected a Çengelköy Cucumber! (${count}/10)`);

      if (count === 10) {
        points += 500;
        showToast("All 10 hidden Çengelköy cucumbers found! +500 Bonus", "quest");
      }
      checkVictory();
    }
  }
}

function checkVictory() {
  if (gameMode === "victory") return;
  if (completedQuests.size < QUESTS.length) return;
  if (!cucumbers.every((c) => c.collected)) return;

  gameMode = "victory";
  keys.clear();
  Sound.updateEngine(false, 0);
  setTimeout(() => {
    Sound.victory();
    finalPointsEl.textContent = String(points);
    victoryModal.classList.remove("hidden");
  }, 850);
}

// ----------------------------------------------------------------------------
// HUD UPDATES
// ----------------------------------------------------------------------------
function getCompassDir(dx, dz) {
  const deg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}

function updateHUD() {
  const activeQ = getNextQuest();
  const px = playerState.inCar ? carState.x : playerState.x;
  const pz = playerState.inCar ? carState.z : playerState.z;

  if (activeQ) {
    activeQuestBadgeEl.textContent = `QUEST ${activeQ.number} OF 5`;
    activeQuestTitleEl.textContent = activeQ.title;
    activeQuestDescEl.textContent = activeQ.description;
    waypointBeam?.setTarget(activeQ.target);

    const dx = activeQ.target.x - px;
    const dz = activeQ.target.z - pz;
    questDistanceEl.textContent = `📍 ${Math.round(Math.hypot(dx, dz))} m`;
    questDirectionEl.textContent = `🧭 ${getCompassDir(dx, dz)}`;
  } else {
    activeQuestBadgeEl.textContent = "ALL QUESTS DONE";
    activeQuestTitleEl.textContent = "Find All Hidden Cucumbers";
    activeQuestDescEl.textContent = "Collect any remaining Çengelköy cucumbers along the coast.";
    const rem = cucumbers.find((c) => !c.collected);
    if (rem) {
      waypointBeam?.setTarget({ x: rem.x, z: rem.z });
      const dx = rem.x - px;
      const dz = rem.z - pz;
      questDistanceEl.textContent = `📍 ${Math.round(Math.hypot(dx, dz))} m`;
      questDirectionEl.textContent = `🧭 ${getCompassDir(dx, dz)}`;
    } else {
      waypointBeam?.setTarget(null);
      questDistanceEl.textContent = "📍 Complete";
      questDirectionEl.textContent = "🧭 Complete";
    }
  }

  questChecklistEl.innerHTML = "";
  QUESTS.forEach((q) => {
    const done = completedQuests.has(q.id);
    const isAct = activeQ && activeQ.id === q.id;
    const li = document.createElement("li");
    li.className = "qcheck-item" + (done ? " done" : isAct ? " active" : "");
    li.innerHTML = `
      <span class="qcheck-box">${done ? "✓" : ""}</span>
      <span class="qcheck-text">${q.title.replace(/^Quest \d+ – /, "")}</span>
    `;
    questChecklistEl.appendChild(li);
  });

  zoneBadgeEl.textContent = getZoneLabel(px, pz);
  pointsValueEl.textContent = String(points);
  cucumberValueEl.textContent = `${cucumbers.filter((c) => c.collected).length} / 10`;

  const mins = String(Math.floor(elapsedPlayTime / 60)).padStart(2, "0");
  const secs = String(Math.floor(elapsedPlayTime % 60)).padStart(2, "0");
  questTimerEl.textContent = `${mins}:${secs}`;
}

function showToast(msg, variant = "default") {
  const toast = document.createElement("div");
  toast.className = "toast" + (variant === "quest" ? " quest" : "");
  toast.innerHTML = `<span>${variant === "quest" ? "✨" : "🥒"}</span><span>${msg}</span>`;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("exit");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ----------------------------------------------------------------------------
// MAIN LOOP
// ----------------------------------------------------------------------------
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  const elapsed = now * 0.001;
  lastTime = now;

  if (world) {
    world.update(elapsed); // water, flag cloth, moored boats
    if (world.parkingBayHighlight) {
      const aligned = playerState.inCar && isCarInParkingBay();
      world.parkingBayHighlight.material.color.setHex(aligned ? 0x56ff9d : 0xf9d43c);
      world.parkingBayHighlight.material.opacity = aligned ? 0.56 : 0.25 + Math.sin(elapsed * 3.5) * 0.1;
    }
  }

  for (const cuc of cucumbers) {
    if (cuc.collected) continue;
    cuc.spinner.rotation.y = elapsed * 2.1 + cuc.phase;
    cuc.spinner.position.y = CUCUMBER_HOVER + Math.sin(elapsed * 2.8 + cuc.phase) * 0.2;
    const rs = 1 + Math.sin(elapsed * 3 + cuc.phase) * 0.12;
    cuc.ring.scale.set(rs, rs, 1);
  }

  waypointBeam?.animate(elapsed);
  dustEmitter.update(dt);

  if (gameMode === "intro") {
    const angle = elapsed * 0.11;
    camera.position.set(
      -135 + Math.sin(angle) * 45,
      46 + Math.sin(elapsed * 0.25) * 4,
      -50 + Math.cos(angle) * 140
    );
    camera.lookAt(-15, 6, -40);
  } else if (gameMode === "swooping") {
    swoopProgress = Math.min(1, swoopProgress + dt * 1.15);
    const t = 1 - Math.pow(1 - swoopProgress, 3);
    const targetCamPos = computeFollowCameraPos();
    const targetLook = computeFollowLookAt();
    camera.position.lerpVectors(swoopStartPos, targetCamPos, t);
    camera.lookAt(new THREE.Vector3().lerpVectors(swoopStartLook, targetLook, t));
    if (swoopProgress >= 1) {
      gameMode = "playing";
      camState.pos.copy(targetCamPos);
      camState.lookAt.copy(targetLook);
      camState.posVel.set(0, 0, 0);
      camState.lookVel.set(0, 0, 0);
      showToast("Explore Çengelköy & Kuleli! Follow the gold beacon.", "quest");
    }
  } else if (gameMode === "playing") {
    elapsedPlayTime += dt;
    updateGameplay(dt, elapsed);
    updateHUD();
  }

  const focusX = playerState.inCar ? carState.x : playerState.x;
  const focusZ = playerState.inCar ? carState.z : playerState.z;
  sunLight.position.set(focusX - 55, 78, focusZ + 45);
  sunLight.target.position.set(focusX, 0, focusZ);
  sunLight.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

function updateGameplay(dt, elapsed) {
  if (playerState.inCar) {
    const accel = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    const steer = (keys.has("a") || keys.has("arrowleft") ? 1 : 0) - (keys.has("d") || keys.has("arrowright") ? 1 : 0);

    // gentle uphill / downhill effect from the exact surface slope along the car's heading
    const hF = groundAt(carState.x - Math.sin(carState.yaw) * 2, carState.z - Math.cos(carState.yaw) * 2);
    const hB = groundAt(carState.x + Math.sin(carState.yaw) * 2, carState.z + Math.cos(carState.yaw) * 2);
    const slope = clamp((hF - hB) / 4, -0.35, 0.35);

    if (accel > 0) {
      carState.speed = Math.min(26, carState.speed + (21 - slope * 24) * dt);
    } else if (accel < 0) {
      carState.speed = Math.max(-10, carState.speed - 19 * dt);
    } else {
      carState.speed *= Math.pow(0.18, dt);
      carState.speed -= slope * 6 * dt * Math.min(1, Math.abs(carState.speed));
      if (Math.abs(carState.speed) < 0.08) carState.speed = 0;
    }

    if (Math.abs(carState.speed) > 0.25) {
      const turnDir = carState.speed >= 0 ? 1 : -1;
      carState.yaw += steer * turnDir * 2.15 * Math.min(1, Math.abs(carState.speed) / 6) * dt;
    }

    const prevX = carState.x;
    const prevZ = carState.z;
    const totalStep = carState.speed * dt;
    const nSub = Math.max(1, Math.ceil(Math.abs(totalStep) / 0.5));
    for (let i = 0; i < nSub; i++) {
      const step = totalStep / nSub;
      const resolved = resolveCollisions(
        carState.x - Math.sin(carState.yaw) * step,
        carState.z - Math.cos(carState.yaw) * step,
        1.45
      );
      carState.x = resolved.x;
      carState.z = resolved.z;
    }

    // hitting a wall bleeds speed
    const moved = Math.hypot(carState.x - prevX, carState.z - prevZ);
    if (Math.abs(totalStep) > 0.02 && moved < Math.abs(totalStep) * 0.4) carState.speed *= 0.6;

    carState.distanceDriven += moved;
    if (carState.distanceDriven >= 55 && !completedQuests.has("drive-car")) {
      completeQuest("drive-car", QUESTS[2].points);
    }

    carState.dustTimer += dt;
    if (Math.abs(carState.speed) > 6 && carState.dustTimer > 0.06) {
      carState.dustTimer = 0;
      const rearX = carState.x + Math.sin(carState.yaw) * 1.8;
      const rearZ = carState.z + Math.cos(carState.yaw) * 1.8;
      dustEmitter.spawn(rearX, groundAt(rearX, rearZ), rearZ);
    }

    Sound.updateEngine(true, carState.speed);
    playerCar?.animate(dt, carState.speed, steer, elapsed);

    const locked = document.pointerLockElement === canvas;
    if (!camState.isDragging && !locked && Math.abs(carState.speed) > 1.0) {
      camState.yaw += normalizeAngle(carState.yaw - camState.yaw) * (1 - Math.exp(-3.4 * dt));
    }
  } else {
    Sound.updateEngine(false, 0);
    const fwdIn = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    const strIn = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    const sprinting = keys.has("shift");
    const hasInput = fwdIn !== 0 || strIn !== 0;

    if (hasInput) {
      const fwdX = -Math.sin(camState.yaw);
      const fwdZ = -Math.cos(camState.yaw);
      const rgtX = Math.cos(camState.yaw);
      const rgtZ = -Math.sin(camState.yaw);

      let mx = fwdX * fwdIn + rgtX * strIn;
      let mz = fwdZ * fwdIn + rgtZ * strIn;
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      playerState.moveDirX = mx;
      playerState.moveDirZ = mz;

      // face the direction of travel: atan2 target + quaternion slerp, spring-damped
      const targetYaw = Math.atan2(-mx, -mz);
      targetCharQuat.setFromAxisAngle(UP_AXIS, targetYaw);
      if (character) {
        character.mesh.quaternion.slerp(targetCharQuat, 1 - Math.exp(-13 * dt));
      }
      playerState.yaw += normalizeAngle(targetYaw - playerState.yaw) * (1 - Math.exp(-13 * dt));

      // chase camera swings behind her; A/D turns swing it faster
      const locked = document.pointerLockElement === canvas;
      if (!camState.isDragging && !locked) {
        const recenterRate = strIn !== 0 ? 3.4 : fwdIn > 0 ? 2.0 : 0.4;
        camState.yaw += normalizeAngle(playerState.yaw - camState.yaw) * (1 - Math.exp(-recenterRate * dt));
      }
    }

    // smooth acceleration towards walk / sprint speed
    const targetSpeed = hasInput ? (sprinting ? SPRINT_SPEED : WALK_SPEED) : 0;
    const rate = targetSpeed > playerSpeed.v ? GROUND_ACCEL : GROUND_DECEL;
    playerSpeed.v = approach(playerSpeed.v, targetSpeed, rate * dt);

    if (playerSpeed.v > 0.05) {
      const dirX = hasInput ? playerState.moveDirX : -Math.sin(playerState.yaw);
      const dirZ = hasInput ? playerState.moveDirZ : -Math.cos(playerState.yaw);
      const total = playerSpeed.v * dt;
      const nSub = Math.max(1, Math.ceil(total / 0.35)); // sprint-safe sub-steps (no tunnelling)
      for (let i = 0; i < nSub; i++) {
        const resolved = resolveCollisions(
          playerState.x + (dirX * total) / nSub,
          playerState.z + (dirZ * total) / nSub,
          0.55
        );
        playerState.x = resolved.x;
        playerState.z = resolved.z;
      }
    }

    // ground snap: exact barycentric terrain + roads/decks/piers; never below, never floating
    const groundY = groundAt(playerState.x, playerState.z);
    if (playerState.onGround) {
      if (playerState.y - groundY > 0.5) {
        playerState.onGround = false; // walked off a ledge → fall
        playerState.vy = 0;
      } else {
        playerState.y = groundY;
      }
    }
    if (!playerState.onGround) {
      playerState.vy -= 24 * dt;
      playerState.y += playerState.vy * dt;
      if (playerState.y <= groundY) {
        playerState.y = groundY;
        playerState.vy = 0;
        playerState.onGround = true;
      }
    }

    character?.animate(dt, playerSpeed.v, sprinting && playerSpeed.v > WALK_SPEED * 0.8, !playerState.onGround);
  }

  syncTransforms();
  checkCucumbers();
  updateContextAction();

  const activeQ = getNextQuest();
  const radarTarget = activeQ ? activeQ.target : cucumbers.find((c) => !c.collected) || null;
  minimap.render({
    px: playerState.inCar ? carState.x : playerState.x,
    pz: playerState.inCar ? carState.z : playerState.z,
    yaw: camState.yaw,
    playerYaw: playerState.inCar ? carState.yaw : playerState.yaw,
    osmRoads: osmData.roads || [],
    cucumbers,
    activeTarget: radarTarget,
    carPos: { x: carState.x, z: carState.z },
    inCar: playerState.inCar
  });

  updateChaseCamera(dt);
}

/** Critically-damped spring chase camera (never inside the ground). */
function updateChaseCamera(dt) {
  const desiredPos = computeFollowCameraPos();
  const desiredLook = computeFollowLookAt();

  // keep the camera above the exact ground surface
  const camGround = groundAt(desiredPos.x, desiredPos.z);
  if (desiredPos.y < camGround + 0.8) desiredPos.y = camGround + 0.8;

  smoothDamp(camState.pos, desiredPos, camState.posVel, 0.13, dt);
  smoothDamp(camState.lookAt, desiredLook, camState.lookVel, 0.07, dt);

  const camG = groundAt(camState.pos.x, camState.pos.z);
  if (camState.pos.y < camG + 0.6) camState.pos.y = camG + 0.6;

  camera.position.copy(camState.pos);
  camera.lookAt(camState.lookAt);

  // slight FOV kick while sprinting / driving fast
  const speedNow = playerState.inCar ? Math.abs(carState.speed) * 1.0 : playerSpeed.v;
  const targetFov = 56 + clamp(speedNow - 12, 0, 14) * 0.45;
  camState.fov += (targetFov - camState.fov) * (1 - Math.exp(-5 * dt));
  if (Math.abs(camera.fov - camState.fov) > 0.01) {
    camera.fov = camState.fov;
    camera.updateProjectionMatrix();
  }
}

function smoothDamp(current, target, velocity, smoothTime, dt) {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const axis of ["x", "y", "z"]) {
    const change = current[axis] - target[axis];
    const temp = (velocity[axis] + omega * change) * dt;
    velocity[axis] = (velocity[axis] - omega * temp) * e;
    current[axis] = target[axis] + (change + temp) * e;
  }
}

function approach(v, target, maxDelta) {
  if (v < target) return Math.min(target, v + maxDelta);
  return Math.max(target, v - maxDelta);
}

function computeFollowCameraPos() {
  const tx = playerState.inCar ? carState.x : playerState.x;
  const tz = playerState.inCar ? carState.z : playerState.z;
  const ty = (playerState.inCar ? carPose.y ?? groundAt(tx, tz) : playerState.y) + (playerState.inCar ? 2.1 : 1.75);
  const dist = playerState.inCar ? Math.max(10.8, camState.distance + 2.6) : camState.distance;

  const horiz = Math.cos(camState.pitch) * dist;
  const vert = Math.sin(camState.pitch) * dist;
  const shoulder = playerState.inCar ? 0 : 0.65;
  const rightX = Math.cos(camState.yaw) * shoulder;
  const rightZ = -Math.sin(camState.yaw) * shoulder;

  return new THREE.Vector3(
    tx + Math.sin(camState.yaw) * horiz + rightX,
    ty + vert,
    tz + Math.cos(camState.yaw) * horiz + rightZ
  );
}

function computeFollowLookAt() {
  const tx = playerState.inCar ? carState.x : playerState.x;
  const tz = playerState.inCar ? carState.z : playerState.z;
  const ty = (playerState.inCar ? carPose.y ?? groundAt(tx, tz) : playerState.y) + (playerState.inCar ? 1.5 : 1.5);
  const shoulder = playerState.inCar ? 0 : 0.45;
  return new THREE.Vector3(
    tx + Math.cos(camState.yaw) * shoulder,
    ty,
    tz - Math.sin(camState.yaw) * shoulder
  );
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Start World Bootstrap & Render Loop
initWorld();
requestAnimationFrame(animate);
