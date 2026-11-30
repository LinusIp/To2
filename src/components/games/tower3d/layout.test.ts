import { describe, expect, it } from "vitest";
import {
  BASE_HALF, CABLE, CRANE_BOX, CRANE_SCALE, CRANE_TILE, CUT_Y, FLOOR_H, GOAL_FLOORS, HOOK_LOCAL, INSET, MAST_LOCAL, SPAN, VIEW_DIR,
  blockHeight, cameraFor, craneLift, craneWorld, fitCamera, goalY, hookWorld, stackYs, towerTop, viewPoints,
} from "./layout";

/** project a world point with a camera looking from eye at target (fov 30°, shifted by shiftY), → NDC */
function project(p: number[], cam: { eye: number[]; target: number[]; shiftY: number }, aspect: number) {
  const f = [cam.target[0] - cam.eye[0], cam.target[1] - cam.eye[1], cam.target[2] - cam.eye[2]];
  const fn = Math.hypot(...f);
  f.forEach((_, i) => (f[i] /= fn));
  const r = [-f[2], 0, f[0]];
  const rn = Math.hypot(...r);
  r.forEach((_, i) => (r[i] /= rn));
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = [p[0] - cam.eye[0], p[1] - cam.eye[1], p[2] - cam.eye[2]];
  const depth = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
  const t = Math.tan((30 * Math.PI) / 360);
  return { x: (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / depth / (t * aspect), y: (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / depth / t + cam.shiftY };
}

describe("Blok minorasi 3D layout", () => {
  it("stacks combo blocks as 1, 2 or 3 floors", () => {
    const ys = stackYs([1, 2, 3, 1]);
    [0, FLOOR_H, 3 * FLOOR_H, 6 * FLOOR_H].forEach((y, k) => expect(ys[k]).toBeCloseTo(y));
    expect(towerTop([1, 2, 3])).toBeCloseTo(6 * FLOOR_H);
    expect(blockHeight(2)).toBeCloseTo(2 * FLOOR_H);
    expect(goalY()).toBeCloseTo(GOAL_FLOORS * FLOOR_H);
  });

  it("the crane's mast stands on the corner tile, its base fits that tile, the hook hangs over the tower", () => {
    const [mx, , mz] = craneWorld(MAST_LOCAL.x, 0, MAST_LOCAL.z);
    expect(mx).toBeCloseTo(CRANE_TILE.x);
    expect(mz).toBeCloseTo(CRANE_TILE.z);
    expect(BASE_HALF * CRANE_SCALE * 2).toBeLessThanOrEqual(1); // the base fits one ground tile
    const [hx, hy, hz] = hookWorld(0);
    expect(Math.abs(hx)).toBeLessThan(1e-9);
    expect(Math.abs(hz)).toBeLessThan(1e-9);
    expect(hy).toBeCloseTo(HOOK_LOCAL.y * CRANE_SCALE);
    // the base never climbs, the top does
    expect(craneWorld(0, CUT_Y - 0.01, 0, 2)[1]).toBeCloseTo((CUT_Y - 0.01) * CRANE_SCALE);
    expect(craneWorld(0, CRANE_BOX.y1, 0, 2)[1]).toBeCloseTo(CRANE_BOX.y1 * CRANE_SCALE + 2);
  });

  it("the climbing crane keeps a hanging block above the top, however tall the tower", () => {
    for (let floors = 0; floors <= 30; floors++) {
      const top = floors * FLOOR_H;
      const blockBottom = hookWorld(craneLift(top))[1] - CABLE - blockHeight(3);
      expect(blockBottom, `floors ${floors}`).toBeGreaterThan(top);
    }
    expect(craneLift(20 * FLOOR_H)).toBeGreaterThan(craneLift(5 * FLOOR_H));
  });

  it("the camera fits the site below the HUD and rises with the tower", () => {
    for (const aspect of [0.85, 1.6]) {
      let lastY = -Infinity;
      for (let floors = 0; floors <= 30; floors += 3) {
        const top = floors * FLOOR_H;
        const cam = cameraFor(top, aspect);
        expect(cam.target[1]).toBeGreaterThanOrEqual(lastY - 1e-9);
        lastY = cam.target[1];
        expect(cam.eye[1]).toBeGreaterThan(cam.target[1]); // looks down a little
        for (const p of viewPoints(top)) {
          const n = project(p, cam, aspect);
          expect(n.y, `floors ${floors} aspect ${aspect}`).toBeLessThanOrEqual(1 - 2 * INSET.top + 1e-6);
          expect(n.y).toBeGreaterThanOrEqual(-1 + 2 * INSET.bottom - 1e-6);
          expect(Math.abs(n.x)).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("a short tower shows the whole ground; a tall one keeps at most SPAN in view; the overview shows everything", () => {
    expect(viewPoints(0)[0][1]).toBeCloseTo(-0.6);
    const tall = viewPoints(24 * FLOOR_H);
    expect(Math.max(...tall.map((p) => p[1])) - Math.min(...tall.map((p) => p[1]))).toBeLessThanOrEqual(SPAN + 1e-9);
    expect(Math.min(...viewPoints(24 * FLOOR_H, true).map((p) => p[1]))).toBeCloseTo(-0.6);
    // fitting is symmetric around the content: a single point ends up at the free area's centre
    const one = fitCamera([[0, 1, 0], [0.01, 1, 0]], 1);
    expect(one.target[1]).toBeCloseTo(1, 1);
    expect(VIEW_DIR[1]).toBeGreaterThan(0);
  });
});
