import { describe, expect, it } from "vitest";
import { CABLE, CRANE_SCALE, CRANE_TILE, CRANE_YAW, FLOOR_H, HOOK_LOCAL, GOAL_FLOORS, blockHeight, cameraFor, craneLift, goalY, stackYs, towerTop } from "./layout";

describe("Blok minorasi 3D layout", () => {
  it("stacks combo blocks as 1, 2 or 3 floors", () => {
    const ys = stackYs([1, 2, 3, 1]);
    [0, FLOOR_H, 3 * FLOOR_H, 6 * FLOOR_H].forEach((y, k) => expect(ys[k]).toBeCloseTo(y));
    expect(towerTop([1, 2, 3])).toBeCloseTo(6 * FLOOR_H);
    expect(blockHeight(2)).toBeCloseTo(2 * FLOOR_H);
    expect(goalY()).toBeCloseTo(GOAL_FLOORS * FLOOR_H);
  });
  it("the jib reaches from the corner tile to the tower in the centre", () => {
    const reach = HOOK_LOCAL.x * CRANE_SCALE;
    expect(reach).toBeCloseTo(Math.hypot(CRANE_TILE.x, CRANE_TILE.z));
    // turned toward the centre: the hook's world x/z ≈ 0
    const hx = CRANE_TILE.x + Math.cos(-CRANE_YAW) * reach;
    const hz = CRANE_TILE.z + Math.sin(-CRANE_YAW) * reach;
    expect(Math.abs(hx)).toBeLessThan(1e-9);
    expect(Math.abs(hz)).toBeLessThan(1e-9);
  });
  it("the climbing crane keeps a hanging block above the top, however tall the tower", () => {
    for (let floors = 0; floors <= 30; floors++) {
      const top = floors * FLOOR_H;
      const hookY = HOOK_LOCAL.y * CRANE_SCALE + craneLift(top);
      const blockBottom = hookY - CABLE - blockHeight(3);
      expect(blockBottom, `floors ${floors}`).toBeGreaterThan(top);
    }
    expect(craneLift(0)).toBeLessThan(0.2); // a short tower: the crane barely climbs
    expect(craneLift(20 * FLOOR_H)).toBeGreaterThan(craneLift(5 * FLOOR_H));
  });
  it("the camera rises with the tower and keeps it in view", () => {
    let lastY = -Infinity;
    for (let floors = 0; floors <= 24; floors += 3) {
      const c = cameraFor(floors * FLOOR_H, 0.6);
      expect(c.target[1]).toBeGreaterThanOrEqual(lastY);
      lastY = c.target[1];
      expect(c.eye[1]).toBeGreaterThan(c.target[1]); // looks down a little
    }
    expect(cameraFor(0, 0.6).eye[0]).toBeGreaterThan(cameraFor(0, 1.6).eye[0]); // phones stand farther back
  });
});
