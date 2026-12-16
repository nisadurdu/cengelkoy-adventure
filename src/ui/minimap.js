/**
 * ============================================================================
 * Real-Time Rotating Circular Radar Minimap (OSM Roads & Landmarks)
 * ============================================================================
 */

import { latLonToWorld } from "../geo/projection.js";
import { getCoastlineX } from "../geo/terrainLoader.js";
import { LANDMARKS, WORLD_LIMITS } from "../data/worldConfig.js";

export class CircularMinimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.size = canvas.width;
    this.radius = this.size * 0.5;
    this.scale = 0.56; // ~170m radar radius
  }

  worldToRadar(wx, wz, px, pz, yaw) {
    const dx = wx - px;
    const dz = wz - pz;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const localRight = dx * cosY - dz * sinY;
    const localForward = -dx * sinY - dz * cosY;

    return {
      x: this.radius + localRight * this.scale,
      y: this.radius - localForward * this.scale
    };
  }

  render({ px, pz, yaw, playerYaw, osmRoads, cucumbers, activeTarget, carPos, inCar }) {
    const ctx = this.ctx;
    const r = this.radius;

    ctx.clearRect(0, 0, this.size, this.size);
    ctx.save();

    ctx.beginPath();
    ctx.arc(r, r, r - 3, 0, Math.PI * 2);
    ctx.clip();

    // Anatolian Land Fill
    ctx.fillStyle = "#193b2d";
    ctx.fillRect(0, 0, this.size, this.size);

    // Bosphorus Water Polygon (West of getCoastlineX(z))
    ctx.fillStyle = "#126073";
    ctx.beginPath();
    const farWest = -480;
    const startP = this.worldToRadar(farWest, WORLD_LIMITS.maxZ + 100, px, pz, yaw);
    ctx.moveTo(startP.x, startP.y);
    for (let z = WORLD_LIMITS.maxZ + 100; z >= WORLD_LIMITS.minZ - 100; z -= 24) {
      const p = this.worldToRadar(getCoastlineX(z), z, px, pz, yaw);
      ctx.lineTo(p.x, p.y);
    }
    const endP = this.worldToRadar(farWest, WORLD_LIMITS.minZ - 100, px, pz, yaw);
    ctx.lineTo(endP.x, endP.y);
    ctx.closePath();
    ctx.fill();

    // Shoreline Glow
    ctx.strokeStyle = "#56e0c8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let z = WORLD_LIMITS.maxZ + 100; z >= WORLD_LIMITS.minZ - 100; z -= 24) {
      const p = this.worldToRadar(getCoastlineX(z), z, px, pz, yaw);
      if (z === WORLD_LIMITS.maxZ + 100) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();

    // OSM Roads
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const road of osmRoads) {
      if (!road.coords || road.coords.length < 2) continue;
      ctx.strokeStyle = "#596369";
      ctx.lineWidth = Math.max(3, road.width * this.scale);
      ctx.beginPath();
      road.coords.forEach(([lat, lon], idx) => {
        const w = latLonToWorld(lat, lon);
        const p = this.worldToRadar(w.x, w.z, px, pz, yaw);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    // Remaining Cucumber Blips
    for (const cuc of cucumbers) {
      if (cuc.collected) continue;
      const p = this.worldToRadar(cuc.x, cuc.z, px, pz, yaw);
      if (Math.hypot(p.x - r, p.y - r) <= r - 8) {
        ctx.fillStyle = "#6dff9e";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Parked Car Marker
    if (!inCar && carPos) {
      const cp = this.worldToRadar(carPos.x, carPos.z, px, pz, yaw);
      if (Math.hypot(cp.x - r, cp.y - r) <= r - 8) {
        ctx.fillStyle = "#56e0c8";
        ctx.fillRect(cp.x - 4, cp.y - 4, 8, 8);
      }
    }

    // Landmark Pins
    const pins = [
      { label: LANDMARKS.cinaralti.minimapLabel, x: LANDMARKS.cinaralti.x, z: LANDMARKS.cinaralti.z },
      { label: LANDMARKS.waffles.minimapLabel, x: LANDMARKS.waffles.x, z: LANDMARKS.waffles.z },
      { label: LANDMARKS.ispark.minimapLabel, x: LANDMARKS.ispark.x, z: LANDMARKS.ispark.z },
      { label: LANDMARKS.kuleli.minimapLabel, x: LANDMARKS.kuleli.x, z: LANDMARKS.kuleli.z }
    ];
    ctx.font = "bold 8.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pin of pins) {
      const p = this.worldToRadar(pin.x, pin.z, px, pz, yaw);
      if (Math.hypot(p.x - r, p.y - r) <= r - 12) {
        ctx.fillStyle = "rgba(5, 24, 17, 0.82)";
        ctx.fillRect(p.x - 23, p.y - 6.5, 46, 13);
        ctx.fillStyle = "#dffaf0";
        ctx.fillText(pin.label, p.x, p.y);
      }
    }

    // Active Yellow Objective Beacon (clamped to radar edge if distant)
    if (activeTarget) {
      const tp = this.worldToRadar(activeTarget.x, activeTarget.z, px, pz, yaw);
      const dx = tp.x - r;
      const dy = tp.y - r;
      const distPx = Math.hypot(dx, dy);
      const maxR = r - 11;
      const drawX = distPx > maxR ? r + (dx / distPx) * maxR : tp.x;
      const drawY = distPx > maxR ? r + (dy / distPx) * maxR : tp.y;

      ctx.fillStyle = "#f9d43c";
      ctx.strokeStyle = "#08241b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, drawY, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Center Player Orientation Arrow
    const relHeading = yaw - playerYaw;
    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(relHeading);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#08241b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer Ring & Rotating North Indicator
    ctx.strokeStyle = "rgba(130, 235, 200, 0.58)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r, r, r - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    const northAngle = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const nx = r + Math.sin(northAngle) * (r - 9);
    const ny = r - Math.cos(northAngle) * (r - 9);

    ctx.fillStyle = "#f6c957";
    ctx.beginPath();
    ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#072219";
    ctx.font = "bold 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", nx, ny + 0.5);
  }
}
