import { describe, expect, it } from "vitest";
import {
  BOARD_MATRIX3D,
  BOARD_QUAD,
  BOARD_REGION,
  BOARD_Z,
  FLAT,
  FLAT_TO_IMG,
  IMG,
  MAX_PUSH,
  REST_REGION,
  SPOTS_IMG,
  WALL_X,
  flatToImage,
  flatToWorldXYZ,
  frustum,
  homography,
  imageToScreen,
  lerpView,
  project,
  pushView,
  protoPushView,
  restView,
  writeSpotX,
  type View,
} from "./geometry";

const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe("homography", () => {
  it("maps the 4 flat corners exactly onto the painted board corners", () => {
    const pairs: [[number, number], readonly [number, number]][] = [
      [[0, 0], BOARD_QUAD.tl],
      [[FLAT.w, 0], BOARD_QUAD.tr],
      [[FLAT.w, FLAT.h], BOARD_QUAD.br],
      [[0, FLAT.h], BOARD_QUAD.bl],
    ];
    for (const [[x, y], [u, v]] of pairs) {
      const [px, py] = flatToImage(x, y);
      close(px, u);
      close(py, v);
    }
  });

  it("is a real projective map: straight lines stay straight, the centre lands inside the quad", () => {
    // three points on one flat row stay collinear in image space
    const a = flatToImage(0, 300);
    const b = flatToImage(500, 300);
    const c = flatToImage(1000, 300);
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    close(cross, 0, 1e-6);
    const [cx, cy] = flatToImage(FLAT.w / 2, FLAT.h / 2);
    expect(cx).toBeGreaterThan(BOARD_QUAD.tl[0]);
    expect(cx).toBeLessThan(BOARD_QUAD.tr[0]);
    expect(cy).toBeGreaterThan(BOARD_QUAD.tr[1]);
    expect(cy).toBeLessThan(BOARD_QUAD.bl[1]);
  });

  it("solves an arbitrary quad and its inverse round-trips", () => {
    const src: [number, number][] = [
      [10, 20],
      [300, 5],
      [320, 260],
      [-4, 240],
    ];
    const dst: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const h = homography(src, dst);
    const inv = homography(dst, src);
    for (const [x, y] of [
      [50, 60],
      [200, 100],
      [150, 230],
    ]) {
      const [u, v] = project(h, x, y);
      const [bx, by] = project(inv, u, v);
      close(bx, x, 1e-6);
      close(by, y, 1e-6);
    }
  });

  it("rejects a degenerate quad", () => {
    expect(() =>
      homography(
        [
          [0, 0],
          [1, 1],
          [2, 2],
          [3, 3],
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      ),
    ).toThrow();
  });

  it("the CSS matrix3d does the same projection as the homography", () => {
    const m = BOARD_MATRIX3D.slice("matrix3d(".length, -1).split(",").map(Number);
    expect(m).toHaveLength(16);
    // column-major 4×4 applied to (x, y, 0, 1)
    for (const [x, y] of [
      [0, 0],
      [123, 456],
      [1000, 625],
      [777, 30],
    ]) {
      const X = m[0] * x + m[4] * y + m[12];
      const Y = m[1] * x + m[5] * y + m[13];
      const W = m[3] * x + m[7] * y + m[15];
      const [u, v] = project(FLAT_TO_IMG, x, y);
      close(X / W, u, 1e-4);
      close(Y / W, v, 1e-4);
    }
  });
});

describe("flatToWorld", () => {
  it("is image px with y flipped, on the board plane", () => {
    const [x, y, z] = flatToWorldXYZ(0, 0);
    close(x, BOARD_QUAD.tl[0]);
    close(y, -BOARD_QUAD.tl[1]);
    expect(z).toBe(BOARD_Z);
    const [x2, y2] = flatToWorldXYZ(FLAT.w, FLAT.h);
    close(x2, BOARD_QUAD.br[0]);
    close(y2, -BOARD_QUAD.br[1]);
  });

  it("a world point lands on the same screen pixel as the painted board pixel, at any view", () => {
    const cw = 390;
    const ch = 532;
    const views: View[] = [restView(cw, ch), pushView(BOARD_REGION, restView(cw, ch), cw, ch)];
    for (const v of views) {
      const [l, r, t, b] = frustum(v, cw, ch);
      for (const [fx, fy] of [
        [100, 80],
        [640, 500],
      ]) {
        const [wx, wy] = flatToWorldXYZ(fx, fy);
        // orthographic camera: world → NDC → screen
        const sx = ((wx - l) / (r - l)) * cw;
        const sy = ((t - wy) / (t - b)) * ch;
        const [ix, iy] = flatToImage(fx, fy);
        const [ex, ey] = imageToScreen(v, ix, iy);
        close(sx, ex, 1e-6);
        close(sy, ey, 1e-6);
      }
    }
  });

  it("write spots stay on the walkable wall", () => {
    expect(writeSpotX(0, 0)).toBeGreaterThanOrEqual(WALL_X.min);
    expect(writeSpotX(1000, 300)).toBeLessThanOrEqual(WALL_X.max);
    expect(writeSpotX(500, 300)).toBeLessThan(flatToImage(500, 300)[0]);
  });
});

describe("views", () => {
  it("phone (390×532, the prototype's 63 % scene): the painting fills the width, top-aligned, feet in view", () => {
    const v = restView(390, 532);
    close(v.k, 390 / IMG.w, 1e-9);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    expect(532 / v.k).toBeGreaterThan(SPOTS_IMG.front.y + 60); // the floor under the tutor shows
  });

  it("phone push-in = the prototype's setZoom('write') numbers", () => {
    const cw = 390;
    const k0 = cw / IMG.w;
    const s = Math.min(1.6, (cw * 0.97) / ((915 - 150) * k0));
    const p = protoPushView("write", cw, 532);
    close(p.k, k0 * s, 1e-9);
    close(-p.x * p.k, Math.min(0, -(150 * k0 * s) + cw * 0.015 + 10), 1e-6);
    close(-p.y * p.k, Math.min(0, -(360 * k0 * s) + 70), 1e-6);
  });

  it("tall phone (390×844): zooms until the painting covers the height (no empty band)", () => {
    const v = restView(390, 844);
    expect(IMG.h * v.k).toBeGreaterThanOrEqual(844 - 1e-9);
    expect(v.y).toBeGreaterThanOrEqual(-1e-9);
  });

  it("desktop (1280×720): the whole rest region is visible, painting centred with side bands", () => {
    const v = restView(1280, 720);
    expect(v.x).toBeLessThan(0); // side bands
    expect(v.y).toBeLessThanOrEqual(REST_REGION.y);
    expect(v.y + 720 / v.k).toBeGreaterThanOrEqual(REST_REGION.y + REST_REGION.h - 1e-9);
  });

  it("push-in zooms onto the board, never more than MAX_PUSH, and stays inside the painting", () => {
    for (const [cw, ch] of [
      [390, 532],
      [390, 844],
      [1280, 720],
      [768, 1024],
    ]) {
      const rest = restView(cw, ch);
      const p = pushView(BOARD_REGION, rest, cw, ch);
      expect(p.k).toBeGreaterThanOrEqual(rest.k - 1e-9);
      expect(p.k).toBeLessThanOrEqual(rest.k * MAX_PUSH + 1e-9);
      if (cw / p.k <= IMG.w) {
        expect(p.x).toBeGreaterThanOrEqual(-1e-9);
        expect(p.x + cw / p.k).toBeLessThanOrEqual(IMG.w + 1e-6);
      }
    }
  });

  it("lerpView hits both ends and zooms geometrically", () => {
    const a = restView(390, 532);
    const b = pushView(BOARD_REGION, a, 390, 532);
    const s = lerpView(a, b, 0, 390, 532);
    const e = lerpView(a, b, 1, 390, 532);
    close(s.x, a.x, 1e-6);
    close(s.y, a.y, 1e-6);
    close(e.x, b.x, 1e-6);
    close(e.k, b.k, 1e-9);
    close(lerpView(a, b, 0.5, 390, 532).k, Math.sqrt(a.k * b.k), 1e-9);
  });
});
