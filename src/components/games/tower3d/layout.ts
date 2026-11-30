// Blok minorasi 3D — the numbers of the scene (pure, unit-tested). World units: one ground tile = 1.
// The tower stands on the centre tile of a 3×3 grid. The crane (public/art/crane.glb: one mesh, 1.0 × 0.87 × 0.30
// glTF units, Y-up; measured: its lattice mast is at x ≈ −0.265, z ≈ −0.019, its base 0.27 wide below y 0.15, the
// hook's lowest point at (0.38, 0.39, −0.01)) stands with its MAST on the back corner tile, its jib turned so the
// hook hangs over the tower. It is a CLIMBING crane: the model is split at the lattice (CUT_Y); the base stays on
// the ground, the cab + jib + hook climb, and a lattice section fills the gap, so the hook always hangs above the
// top block. The cable is anchored at the spec's hook point, relative to the climbing top.

export const TILE = 1;
export const BLOCK_W = 0.62;
/** height of one floor; a ×2 / ×3 combo block is 2 / 3 floors tall */
export const FLOOR_H = 0.3;
export const GOAL_FLOORS = 10;

/** crane.glb, glTF units (Y-up): the hook's lowest point, the mast's centre line, where the model is split */
export const HOOK_LOCAL = { x: 0.38, y: 0.39, z: -0.01 } as const;
export const MAST_LOCAL = { x: -0.2645, z: -0.019, w: 0.143, d: 0.146 } as const;
export const CUT_Y = 0.25;
export const CRANE_BOX = { x0: -0.5, x1: 0.5, y1: 0.865, z0: -0.152, z1: 0.152 } as const;
/** the base's footprint half-size (glTF units, below y 0.15) */
export const BASE_HALF = 0.136;

/** the crane's mast stands on the back-right corner tile, so from the 3/4 camera its jib crosses the view */
export const CRANE_TILE = { x: 1, z: -1 } as const;
const REACH_LOCAL = Math.hypot(HOOK_LOCAL.x - MAST_LOCAL.x, HOOK_LOCAL.z - MAST_LOCAL.z);
/** scale so the jib reaches from the mast on the corner tile to the tower in the centre */
export const CRANE_SCALE = (Math.hypot(CRANE_TILE.x, CRANE_TILE.z) * TILE) / REACH_LOCAL;

/** three.js rotation.y: (x, z) → (x cosθ + z sinθ, −x sinθ + z cosθ) */
export function rotY(x: number, z: number, th: number): [number, number] {
  return [x * Math.cos(th) + z * Math.sin(th), -x * Math.sin(th) + z * Math.cos(th)];
}
const angleOf = (x: number, z: number) => Math.atan2(-z, x);
/** turn the crane so mast → hook points at the tower */
export const CRANE_YAW = angleOf(-CRANE_TILE.x, -CRANE_TILE.z) - angleOf(HOOK_LOCAL.x - MAST_LOCAL.x, HOOK_LOCAL.z - MAST_LOCAL.z);
/** where the crane model's origin goes (y = 0), so that its mast is on the corner tile's centre */
export const CRANE_POS: { x: number; z: number } = (() => {
  const [mx, mz] = rotY(MAST_LOCAL.x * CRANE_SCALE, MAST_LOCAL.z * CRANE_SCALE, CRANE_YAW);
  return { x: CRANE_TILE.x * TILE - mx, z: CRANE_TILE.z * TILE - mz };
})();
/** a point of the crane model (glTF units) in world space, with the top part lifted by `lift` */
export function craneWorld(x: number, y: number, z: number, lift = 0): [number, number, number] {
  const [rx, rz] = rotY(x * CRANE_SCALE, z * CRANE_SCALE, CRANE_YAW);
  return [CRANE_POS.x + rx, y * CRANE_SCALE + (y > CUT_Y ? lift : 0), CRANE_POS.z + rz];
}

/** the cable from the hook to the top of the hanging block */
export const CABLE = 0.4;

export const blockHeight = (m: number) => m * FLOOR_H;
export const towerTop = (blocks: readonly number[]) => blocks.reduce((h, m) => h + blockHeight(m), 0);

/** bottom y of every block in the stack */
export function stackYs(blocks: readonly number[]): number[] {
  const ys: number[] = [];
  let y = 0;
  for (const m of blocks) {
    ys.push(y);
    y += blockHeight(m);
  }
  return ys;
}

/** how far the crane top has climbed so that a hanging block (up to 3 floors) clears the top with room to spare */
export function craneLift(top: number): number {
  const hookY = HOOK_LOCAL.y * CRANE_SCALE;
  const need = top + blockHeight(3) + CABLE + 0.2;
  return Math.max(0, need - hookY);
}
/** the hook point (cable anchor) in world space */
export const hookWorld = (lift: number) => craneWorld(HOOK_LOCAL.x, HOOK_LOCAL.y, HOOK_LOCAL.z, lift);

// ---------- the camera: a fixed 3/4 view that rises with the tower ----------

/** from the target toward the eye (fixed 3/4 isometric direction, looking a little down) */
export const VIEW_DIR: [number, number, number] = (() => {
  const d = [1, 0.66, 1.05];
  const n = Math.hypot(d[0], d[1], d[2]);
  return [d[0] / n, d[1] / n, d[2] / n];
})();
export const FOV = 30;
/** the HUD (exit, progress pill, chalk heading) covers the top of the panel; the speech bubble the bottom right */
export const INSET = { top: 0.3, bottom: 0.05, side: 0.04 } as const;
/** the most world height the camera keeps in view; above it the camera rises and the ground leaves the frame */
export const SPAN = 6.2;
/** where the tutor stands (front-left tile) and how tall it is (a teen beside a block tower) */
export const TUTOR_SPOT = { x: -0.95, z: 0.75, h: 1.3 } as const;

type V3 = [number, number, number];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Where the camera must stand so every point fits in the panel's free area (between the insets), looking along
 * −VIEW_DIR. Returns the target (the centre of the fitted points) and the eye. The projection is then shifted
 * by `shiftY` (NDC) so the content sits below the HUD (see TowerScene.applyShift).
 */
export function fitCamera(points: V3[], aspect: number, fov = FOV, inset = INSET): { target: V3; eye: V3; shiftY: number } {
  const dir = VIEW_DIR;
  // camera basis: right = up × dir, up' = dir × right
  const right: V3 = [dir[2], 0, -dir[0]];
  const rn = Math.hypot(right[0], right[2]);
  right[0] /= rn;
  right[2] /= rn;
  const up: V3 = [dir[1] * right[2] - dir[2] * right[1], dir[2] * right[0] - dir[0] * right[2], dir[0] * right[1] - dir[1] * right[0]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, w0 = Infinity, w1 = -Infinity;
  for (const p of points) {
    const u = dot(p, right), v = dot(p, up), w = dot(p, dir);
    u0 = Math.min(u0, u); u1 = Math.max(u1, u);
    v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    w0 = Math.min(w0, w); w1 = Math.max(w1, w);
  }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, cw = (w0 + w1) / 2;
  const tanV = Math.tan((fov * Math.PI) / 360);
  const h = 1 - inset.top - inset.bottom; // half-height of the free area, NDC
  const tanFitV = tanV * h;
  const tanFitH = tanV * aspect * (1 - 2 * inset.side);
  let D = 0;
  for (const p of points) {
    const u = dot(p, right), v = dot(p, up), w = dot(p, dir);
    D = Math.max(D, Math.abs(u - cu) / tanFitH + (w - cw), Math.abs(v - cv) / tanFitV + (w - cw));
  }
  D *= 1.04;
  const target: V3 = [cu * right[0] + cv * up[0] + cw * dir[0], cu * right[1] + cv * up[1] + cw * dir[1], cu * right[2] + cv * up[2] + cw * dir[2]];
  const eye: V3 = [target[0] + dir[0] * D, target[1] + dir[1] * D, target[2] + dir[2] * D];
  return { target, eye, shiftY: inset.bottom - inset.top };
}

/** what must be in view for a tower of height `top` (overview = the whole site, e.g. at the end) */
export function viewPoints(top: number, overview = false): V3[] {
  const lift = craneLift(top);
  const hi = CRANE_BOX.y1 * CRANE_SCALE + lift;
  const lo = overview ? -0.6 : Math.max(-0.6, hi - SPAN);
  const pts: V3[] = [];
  // the ground (3×3 tiles), raised to `lo` once the tower is too tall to keep it in view
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) pts.push([x, lo, z]);
  // the tutor's head, while the ground is in view
  pts.push([TUTOR_SPOT.x, Math.max(lo, TUTOR_SPOT.h + 0.1), TUTOR_SPOT.z]);
  // the climbing top of the crane (cab, jib, counter-jib)
  for (const x of [CRANE_BOX.x0, CRANE_BOX.x1]) for (const z of [CRANE_BOX.z0, CRANE_BOX.z1]) pts.push(craneWorld(x, CRANE_BOX.y1, z, lift));
  // the tower's top and the hanging block; the goal line + flag while the tower is below it
  pts.push([0, top, 0], [-BLOCK_W / 2, top, BLOCK_W / 2]);
  if (top < goalY()) pts.push([0.68, goalY() + 0.5, 0.3], [-0.55, goalY(), 0]);
  return pts;
}

export function cameraFor(top: number, aspect: number, overview = false) {
  return fitCamera(viewPoints(top, overview), aspect);
}

/** the goal line's height */
export const goalY = () => GOAL_FLOORS * FLOOR_H;
