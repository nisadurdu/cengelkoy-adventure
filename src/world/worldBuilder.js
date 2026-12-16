/**
 * ============================================================================
 * 3D World Builder — Çengelköy → Kuleli (shoreline-anchored, ground-exact)
 * ============================================================================
 */

import { WORLD_LIMITS } from "../data/worldConfig.js";
import { createGround } from "../geo/ground.js";
import { createWorldContext } from "./context.js";
import { createAsphaltTexture, createCobblestoneTexture, createTimberTexture } from "./textures.js";
import { buildTerrainMesh, buildWater, buildPromenadeAndSeawall, buildBoats, buildPromenadeFurniture, pierPlatforms, buildPierSign } from "./zones/zoneShore.js";
import { buildRoads, buildHillsideWall, buildAvenueFurniture } from "./zones/zoneRoads.js";
import { buildJunction, shellPlatform } from "./zones/zone1Junction.js";
import { buildBackstreets, buildHillsideHousing } from "./zones/zone2Backstreets.js";
import { buildBazaar } from "./zones/zone3Bazaar.js";
import { buildCinaralti, terracePlatform } from "./zones/zoneCinaralti.js";
import { buildIspark, isparkPlatform } from "./zones/zoneIspark.js";
import { buildKuleli, buildKuleliPark, kuleliParkPlatform } from "./zones/zoneKuleli.js";
import { JUNCTION_Z } from "../geo/layout.js";

export function buildWorld({ scene, sampleElevation, osmData }) {
  const textures = {
    asphalt: createAsphaltTexture(),
    cobble: createCobblestoneTexture(),
    timberBrown: createTimberTexture("#7e502d", "#513119"),
    timberOchre: createTimberTexture("#a97c46", "#6c4b24"),
    timberWhite: createTimberTexture("#f4f1e8", "#cbc4b5")
  };

  const streets = osmData.roads;

  // ---- 1. exact ground model: carved roads + stamped platforms ------------------------------
  const bounds = {
    minX: WORLD_LIMITS.minX - 90,
    maxX: WORLD_LIMITS.maxX + 90,
    minZ: WORLD_LIMITS.minZ - 90,
    maxZ: WORLD_LIMITS.maxZ + 90
  };
  const ground = createGround({
    bounds,
    cell: 4,
    sample: sampleElevation,
    roads: streets,
    platforms: [terracePlatform(), isparkPlatform(), shellPlatform(), kuleliParkPlatform(), ...pierPlatforms()]
  });

  const ctx = createWorldContext({ scene, ground, streets });

  // ---- 2. terrain, sea, promenade ---------------------------------------------------------------
  buildTerrainMesh(ctx, ground);
  const waterUniforms = buildWater(ctx, bounds.maxZ - bounds.minZ, (bounds.minZ + bounds.maxZ) / 2);
  buildPromenadeAndSeawall(ctx, textures);
  buildBoats(ctx);
  buildPierSign(ctx, "cinaralti", "ÇINARALTI İSKELESİ");
  buildPierSign(ctx, "kuleli", "KULELİ İSKELESİ");

  // ---- 3. streets ------------------------------------------------------------------------------
  buildRoads(ctx, streets, textures);
  buildHillsideWall(ctx, textures, -60, WORLD_LIMITS.minZ);
  buildAvenueFurniture(ctx);

  // ---- 4. landmarks & zones (order matters: later zones avoid earlier colliders) ---------------
  buildJunction(ctx, textures);
  buildCinaralti(ctx, textures);
  const ispark = buildIspark(ctx, textures);
  const kuleli = buildKuleli(ctx);
  buildKuleliPark(ctx);
  buildBazaar(ctx, textures);
  buildBackstreets(ctx, textures);
  buildHillsideHousing(ctx, osmData.buildings || []);

  buildPromenadeFurniture(ctx, [
    { z: JUNCTION_Z.dereKayigi, r: 26 },
    { z: -366, r: 30 }
  ]);

  return {
    ground,
    colliders: ctx.colliders,
    waterUniforms,
    parkingBayHighlight: ispark.parkingBayHighlight,
    flagMesh: kuleli.flagMesh,
    piers: [],
    update(elapsed) {
      waterUniforms.uTime.value = elapsed;
      for (const fn of ctx.animators) fn(elapsed);
    }
  };
}
