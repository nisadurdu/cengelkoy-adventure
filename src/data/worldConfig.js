/**
 * ============================================================================
 * ÇENGELKÖY ADVENTURE — Landmarks, Quests & 10 Hidden Cucumber Coordinates
 * Real WGS84 coordinates projected to Three.js world space.
 * ============================================================================
 */

import { ANCHORS, getCucumberSpots, JUNCTION_Z, SHORE } from "../geo/layout.js";

export const WORLD_LIMITS = {
  minX: -260,
  maxX: 290,
  minZ: -590,
  maxZ: 520
};

// All landmark positions come from the shoreline-anchored layout (src/geo/layout.js),
// so they always sit on solid ground next to the seawall / avenue.
export const LANDMARKS = {
  startPoint: {
    id: "start",
    name: "56 Çengelköy Street",
    ...ANCHORS.start
  },
  cinaralti: {
    id: "cinaralti",
    name: "Historic Çınaraltı",
    minimapLabel: "ÇINARALTI",
    ...ANCHORS.cinaralti,
    interactRadius: 11
  },
  waffles: {
    id: "waffles",
    name: "Granny's Waffles & Kumpir",
    minimapLabel: "WAFFLE",
    ...ANCHORS.waffles,
    interactRadius: 9.5
  },
  ispark: {
    id: "ispark",
    name: "İSPARK Parking Lot",
    minimapLabel: "İSPARK",
    ...ANCHORS.ispark
  },
  kuleli: {
    id: "kuleli",
    name: "Kuleli Military High School",
    minimapLabel: "KULELİ",
    ...ANCHORS.kuleli,
    interactRadius: 13
  }
};

export const QUESTS = [
  {
    id: "drink-tea",
    number: 1,
    title: "Quest 1 – Tea at Historic Çınaraltı",
    description: "Visit Tarihi Çınaraltı and drink Turkish tea under the plane tree.",
    target: { x: LANDMARKS.cinaralti.x, z: LANDMARKS.cinaralti.z },
    prompt: "Press E to Drink Turkish Tea",
    points: 250
  },
  {
    id: "eat-waffle",
    number: 2,
    title: "Quest 2 – Waffle Break",
    description: "Visit Granny's Waffles & Kumpir and eat a waffle.",
    target: { x: LANDMARKS.waffles.x, z: LANDMARKS.waffles.z },
    prompt: "Press E to Eat a Waffle",
    points: 250
  },
  {
    id: "drive-car",
    number: 3,
    title: "Quest 3 – Bosphorus Drive",
    description: "Go to İSPARK Parking Lot, enter the car, and drive along the coast.",
    target: { x: LANDMARKS.ispark.carSpawn.x, z: LANDMARKS.ispark.carSpawn.z },
    prompt: "Drive along Çengelköy & Kuleli!",
    points: 300
  },
  {
    id: "park-car",
    number: 4,
    title: "Quest 4 – Park the Car",
    description: "Return to İSPARK Parking Lot and park cleanly inside the marked yellow bay.",
    target: { x: LANDMARKS.ispark.parkingBay.x, z: LANDMARKS.ispark.parkingBay.z },
    prompt: "Press E to Exit Car",
    points: 350
  },
  {
    id: "visit-kuleli",
    number: 5,
    title: "Quest 5 – Reach Kuleli",
    description: "Travel to Kuleli Military High School and admire the Bosphorus view.",
    target: { x: LANDMARKS.kuleli.x, z: LANDMARKS.kuleli.z },
    prompt: "Press E to Admire Kuleli & Bosphorus",
    points: 350
  }
];

export const CUCUMBER_COORDS = getCucumberSpots();

export function getZoneLabel(x, z) {
  if (Math.hypot(x - LANDMARKS.cinaralti.x, z - LANDMARKS.cinaralti.z) < 28) {
    return "Tarihi Çınaraltı";
  }
  if (Math.hypot(x - LANDMARKS.waffles.x, z - LANDMARKS.waffles.z) < 22) {
    return "Granny's Waffles";
  }
  if (Math.hypot(x - LANDMARKS.ispark.x, z - LANDMARKS.ispark.z) < 34) {
    return "İSPARK Parking";
  }
  if (Math.hypot(x - LANDMARKS.kuleli.x, z - LANDMARKS.kuleli.z) < 55) {
    return "Kuleli Waterfront";
  }
  if (z < JUNCTION_Z.nameChange) {
    return "Kuleli Cd.";
  }
  return "Çengelköy Cd.";
}
