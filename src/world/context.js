/**
 * Shared build context for the world zones: grounding helpers, oriented-box colliders and
 * the list of things that animate every frame.
 */

export function createWorldContext({ scene, ground, streets = [] }) {
  const colliders = [];
  const animators = [];

  /** Oriented box collider on the XZ plane. (w along local X, d along local Z) */
  function addCollider({ x, z, w, d, yaw = 0, tag = "" }) {
    const hw = w / 2;
    const hd = d / 2;
    colliders.push({
      x,
      z,
      hw,
      hd,
      yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw),
      r: Math.hypot(hw, hd),
      tag
    });
  }

  /** Put an object on the ground at (x, z) (centre height). */
  function place(obj, x, z, { yaw = 0, dy = 0, add = true } = {}) {
    obj.position.set(x, ground.height(x, z) + dy, z);
    obj.rotation.y = yaw;
    if (add) scene.add(obj);
    return obj;
  }

  /**
   * Put a building on the ground: its base sits on the *lowest* point of its footprint so it
   * never floats on a slope (the object's own foundation hides the up-slope side).
   */
  function placeBuilding(obj, x, z, w, d, yaw = 0, { collider = true, tag = "" } = {}) {
    const y = ground.minUnder(x, z, w, d, yaw);
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    scene.add(obj);
    if (collider) addCollider({ x, z, w, d, yaw, tag });
    return obj;
  }

  /** Distance from (x,z) to the nearest street edge (negative = on the street/sidewalk). */
  function streetClearance(x, z) {
    let best = Infinity;
    for (const st of streets) {
      for (let i = 0; i < st.pts.length - 1; i++) {
        const a = st.pts[i];
        const b = st.pts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
        const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
        const hw = (a.w + (b.w - a.w) * t) / 2 + 2.2;
        best = Math.min(best, d - hw);
      }
    }
    return best;
  }

  /** True if a circle (x, z, radius) touches a street or an existing collider. */
  function blocked(x, z, radius, margin = 0.5) {
    if (streetClearance(x, z) < radius + margin) return true;
    for (const c of colliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + radius + margin * 0.5) return true;
    }
    return false;
  }

  return { scene, ground, colliders, animators, streets, addCollider, place, placeBuilding, streetClearance, blocked };
}
