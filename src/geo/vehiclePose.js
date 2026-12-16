/**
 * Vehicle ↔ ground alignment. Samples the exact ground height under the four wheel
 * contact points and returns the body height + pitch/roll that make all wheels sit on
 * the surface (Euler order "YXZ": yaw, then pitch about local X, then roll about local Z).
 *
 * Car convention (matches the player's car): forward = local -Z, right = local +X.
 */
const MAX_TILT = 0.5;

export function sampleVehiclePose(groundHeight, x, z, yaw, wheelbase = 2.7, track = 2.1, out = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (lx, lz) => groundHeight(x + lx * c + lz * s, z - lx * s + lz * c);

  const hl = track / 2;
  const hw = wheelbase / 2;
  const fl = at(-hl, -hw);
  const fr = at(hl, -hw);
  const rl = at(-hl, hw);
  const rr = at(hl, hw);
  const mid = at(0, 0);

  const avg = (fl + fr + rl + rr) / 4;
  out.y = Math.max(avg, mid - 0.04);
  out.pitch = clamp(Math.atan2((fl + fr) / 2 - (rl + rr) / 2, wheelbase), -MAX_TILT, MAX_TILT);
  out.roll = clamp(Math.atan2((fr + rr) / 2 - (fl + rl) / 2, track), -MAX_TILT, MAX_TILT);
  return out;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/** Apply a pose to a Three.js object (sets rotation order to YXZ). */
export function applyVehiclePose(obj, x, z, yaw, pose) {
  obj.rotation.order = "YXZ";
  obj.position.set(x, pose.y, z);
  obj.rotation.set(pose.pitch, yaw, pose.roll);
}
