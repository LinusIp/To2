// Blok minorasi 3D — the numbers of the scene (pure, unit-tested). World units: one ground tile = 1.
// The tower stands on the centre tile of a 3×3 grid; the crane (public/art/crane.glb, 1.0 × 0.87 glTF units,
// origin at the bottom centre of its base, hook at (0.38, 0.39, −0.01)) stands on the back corner tile with
// its jib turned toward the tower. It is a CLIMBING crane: its mast extends as the tower grows, so the hook
// always hangs above the top block (the model alone is far shorter than a 10-floor tower).

export const TILE = 1;
export const BLOCK_W = 0.62;
/** height of one floor; a ×2 / ×3 combo block is 2 / 3 floors tall */
export const FLOOR_H = 0.3;
export const GOAL_FLOORS = 10;
/** the crane model's hook, glTF units (Y-up) */
export const HOOK_LOCAL = { x: 0.38, y: 0.39, z: -0.01 } as const;
/** the crane stands on the back-right corner tile, so from the 3/4 camera its jib crosses the view */
export const CRANE_TILE = { x: 1, z: -1 } as const;
/** scale so the jib reaches from the corner tile to the tower in the centre */
export const CRANE_SCALE = (Math.hypot(CRANE_TILE.x, CRANE_TILE.z) * TILE) / HOOK_LOCAL.x;
/** turn the crane so its +x (the jib) points at the tower */
export const CRANE_YAW = -Math.atan2(-CRANE_TILE.z, -CRANE_TILE.x);
/** the cable from the hook to the top of the hanging block */
export const CABLE = 0.45;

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

/** how far the crane has climbed so that a hanging 3-floor block still clears the top with room to spare */
export function craneLift(top: number): number {
  const hookY = HOOK_LOCAL.y * CRANE_SCALE;
  const need = top + blockHeight(3) + CABLE + 0.25;
  return Math.max(0, need - hookY);
}

/** where the camera looks and stands: a fixed 3/4 view that rises with the tower */
export function cameraFor(top: number, aspect: number): { target: [number, number, number]; eye: [number, number, number] } {
  const ty = Math.max(1.45, top * 0.72 + 0.7);
  // portrait / square panels on phones stand farther back to keep the 3×3 ground and the crane in view
  const dist = (aspect < 1.1 ? 11.2 : 8.4) + Math.max(0, top - 2.2) * 1.0;
  const d = [1, 0.62, 1.05];
  const n = Math.hypot(d[0], d[1], d[2]);
  return { target: [0, ty, 0], eye: [(d[0] / n) * dist, ty + (d[1] / n) * dist, (d[2] / n) * dist] };
}

/** the goal line's height */
export const goalY = () => GOAL_FLOORS * FLOOR_H;
