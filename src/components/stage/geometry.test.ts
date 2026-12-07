import { describe, expect, it } from "vitest";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import {
  BOARD_MATRIX3D,
  BOARD_QUAD,
  BOARD_Z,
  FLAT,
  FLAT_TO_IMG,
  IMG,
  PHONE_FRAME,
  TUTOR_HEIGHT,
  REST_REGION,
  SPOTS_IMG,
  WALL_X,
  WRITE_REACH,
  boardView,
  flatToImage,
  flatToWorldXYZ,
  frustum,
  homography,
  imageToScreen,
  project,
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
    const views: View[] = [restView(cw, ch), restView(1280, 720)];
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

/** the HUD over the stage (✕ · progress · ⋯): 12 px + 44 px buttons + a margin */
const HUD_PX = 72;
/** the bottom panel overlaps the stage by this much (its rounded top) */
const PANEL_OVERLAP = 26;

describe("the fixed lesson camera (one framing, user decision 1 Dec)", () => {
  it("phone 390×532 (63 % of 844): the board is below the HUD, the tutor stands fully in view", () => {
    const cw = 390;
    const ch = 532;
    const v = restView(cw, ch);
    close(v.k, cw / (PHONE_FRAME.x1 - PHONE_FRAME.x), 1e-9);
    expect(v.x).toBe(PHONE_FRAME.x);
    // the whole board on screen, its top under the HUD
    for (const [x, y] of Object.values(BOARD_QUAD)) {
      const [sx, sy] = imageToScreen(v, x, y);
      expect(sx).toBeGreaterThanOrEqual(0);
      expect(sx).toBeLessThanOrEqual(cw);
      expect(sy).toBeGreaterThanOrEqual(HUD_PX);
      expect(sy).toBeLessThanOrEqual(ch - PANEL_OVERLAP);
    }
    // the tutor at the front spot: head under the HUD, feet + shadow above the panel, body inside the frame
    const f = SPOTS_IMG.front;
    const [, head] = imageToScreen(v, f.x, f.y - TUTOR_HEIGHT);
    const [, feet] = imageToScreen(v, f.x, f.y + 20);
    const [left] = imageToScreen(v, f.x - 100, f.y);
    expect(head).toBeGreaterThanOrEqual(HUD_PX);
    expect(feet).toBeLessThanOrEqual(ch - PANEL_OVERLAP);
    expect(left).toBeGreaterThanOrEqual(0);
    // (that he never covers chalk is checked against the measured envelope in tutorChalk.test.ts)
    // the board at least as big on screen as the prototype's width-fit rest view
    const boardPx = (BOARD_QUAD.tr[0] - BOARD_QUAD.tl[0]) * v.k;
    expect(boardPx).toBeGreaterThanOrEqual((BOARD_QUAD.tr[0] - BOARD_QUAD.tl[0]) * (cw / IMG.w) - 1e-9);
  });

  it("every portrait phone (320–600 px wide, any stage height): the whole chalk area is on screen, right edge included", () => {
    // board monitor 7 Dec 2026: the owner's normal-mode screenshot looked cropped on the right. Measured live: the board's
    // chalk area ends 5 px inside a 390 px screen (only the wooden frame's last few px are cut) — the cut-off text was
    // writing past the board's own edge (raw cached LLM steps, fixed in the route). This pins the framing.
    for (let cw = 320; cw <= 600; cw += 10)
      for (const ratio of [0.8, 1, 1.36, 1.6, 2.2]) {
        const ch = Math.round(cw * ratio);
        const v = restView(cw, ch);
        for (const [fx, fy] of [[0, 0], [FLAT.w, 0], [FLAT.w, FLAT.h], [0, FLAT.h], [FLAT.w, FLAT.h / 2]]) {
          const [ix, iy] = flatToImage(fx, fy);
          const [sx] = imageToScreen(v, ix, iy);
          expect(sx, `${cw}×${ch} flat (${fx}, ${fy})`).toBeGreaterThanOrEqual(0);
          expect(sx, `${cw}×${ch} flat (${fx}, ${fy})`).toBeLessThanOrEqual(cw - 2);
        }
      }
  });

  it("phone 390×532: framed like the v4 mockup — board ≈ 2/3+ of the width, tutor ≈ 300 px in the left foreground", () => {
    const cw = 390;
    const v = restView(cw, 532);
    const [l] = imageToScreen(v, BOARD_QUAD.tl[0], BOARD_QUAD.tl[1]);
    const [r] = imageToScreen(v, BOARD_QUAD.tr[0], BOARD_QUAD.tr[1]);
    expect((r - l) / cw).toBeGreaterThanOrEqual(2 / 3);
    expect(r).toBeLessThanOrEqual(cw); // the right column is on screen
    const tutorPx = TUTOR_HEIGHT * v.k;
    expect(tutorPx).toBeGreaterThan(280);
    expect(tutorPx).toBeLessThan(330);
    // he stands left of the board at the front spot (his centre is left of the board's left edge)
    expect(imageToScreen(v, SPOTS_IMG.front.x, SPOTS_IMG.front.y)[0]).toBeLessThan(l);
    // the tutor at the wall can stand under every board column, the right-most one included, without leaving the frame
    for (const fx of [0, 500, 1000]) {
      const spot = writeSpotX(fx, 300);
      expect(spot).toBeGreaterThanOrEqual(WALL_X.min);
      expect(spot).toBeLessThanOrEqual(WALL_X.max);
      const [sx] = imageToScreen(v, spot, SPOTS_IMG.board.y);
      expect(sx).toBeGreaterThan(0);
      expect(sx).toBeLessThan(cw);
    }
    // writing the right edge, his root is within his comfortable reach of the chalk (writeSpotX clamps at WALL_X.max)
    const ix = flatToImage(1000, 300)[0];
    expect(ix - writeSpotX(1000, 300)).toBeLessThanOrEqual(WRITE_REACH.max);
  });

  it("phone 390 px: a normal (m) chalk digit is ≥ 15 px tall on screen (12.3 px before FONT_PX m 57 → 70)", () => {
    const v = restView(390, 532);
    // one handwritten m-size "5" warped onto the painting, on screen; averaged over 8 hands (±3° / ±4 % per glyph)
    const px = (x: number, y: number) => {
      let sum = 0;
      for (let seed = 1; seed <= 8; seed++) {
        let y0 = Infinity;
        let y1 = -Infinity;
        for (const st of strokesFor({ op: "write", id: "t", x, y, text: "5", size: "m" }, rngFrom(seed)))
          for (const [fx, fy] of st.pts) {
            const [, sy] = imageToScreen(v, ...flatToImage(fx, fy));
            y0 = Math.min(y0, sy);
            y1 = Math.max(y1, sy);
          }
        sum += y1 - y0;
      }
      return sum / 8;
    };
    // owner decision 4 Dec 2026: m ≥ 15 px on a 390×844 phone (docs/plan/wave1/w6-chalk.md); the lessons were re-laid out
    expect(px(40, 30)).toBeGreaterThanOrEqual(15); // the main column (left: the far side of the board's perspective)
    expect(px(660, 50)).toBeGreaterThanOrEqual(15); // the side column
    // the lowest main row is the smallest spot on the board (perspective): 14.5 px there
    expect(px(40, 500)).toBeGreaterThanOrEqual(14.4);
  });

  it("a phone panel that changes height never moves the camera (same x and scale)", () => {
    const a = restView(390, 532);
    for (const ch of [420, 480, 500, 560]) {
      const b = restView(390, ch);
      expect(b.x).toBe(a.x);
      close(b.k, a.k, 1e-12);
      close(b.y, a.y, 1e-12);
    }
  });

  it("a box taller than the painting below the frame starts higher (no empty band)", () => {
    const v = restView(390, 844);
    expect(v.y + 844 / v.k).toBeLessThanOrEqual(IMG.h + 1e-9);
    expect(v.y).toBeGreaterThanOrEqual(0);
  });

  it("desktop (1280×720): the whole rest region is visible, painting centred with side bands", () => {
    const v = restView(1280, 720);
    expect(v.x).toBeLessThan(0); // side bands
    expect(v.y).toBeLessThanOrEqual(REST_REGION.y);
    expect(v.y + 720 / v.k).toBeGreaterThanOrEqual(REST_REGION.y + REST_REGION.h - 1e-9);
  });
});

describe("board only framing (feat/lesson-fullscreen)", () => {
  const bounds = { x0: 318, x1: 898, y0: 409, y1: 820 }; // BOARD_QUAD's bounds
  it("the whole painted board is on screen and as large as the box allows, at every lesson box size", () => {
    for (const [cw, ch] of [
      [390, 532], // phone, 63 % stage
      [504, 390], // phone held sideways, stage left of the panel
      [624, 768], // tablet-ish stage
      [1040, 900], // desktop stage
      [1440, 900], // full width
    ]) {
      const v = boardView(cw, ch);
      const [l, t] = imageToScreen(v, bounds.x0, bounds.y0);
      const [r, b] = imageToScreen(v, bounds.x1, bounds.y1);
      expect(l).toBeGreaterThanOrEqual(-1e-6);
      expect(t).toBeGreaterThanOrEqual(-1e-6);
      expect(r).toBeLessThanOrEqual(cw + 1e-6);
      expect(b).toBeLessThanOrEqual(ch + 1e-6);
      // it fills the width or the height (minus the thin margin)
      expect(Math.max((r - l) / cw, (b - t) / ch)).toBeGreaterThan(0.9);
      // and it is bigger than in the classroom framing
      expect(v.k).toBeGreaterThan(restView(cw, ch).k);
      // no empty band above or below the painting
      expect(v.y).toBeGreaterThanOrEqual(-1e-6);
      expect(v.y + ch / v.k).toBeLessThanOrEqual(IMG.h + 1e-6);
    }
  });

  it("a phone held sideways sees the whole classroom (the phone frame would cut the tutor at the waist)", () => {
    const v = restView(504, 390);
    const feet = imageToScreen(v, SPOTS_IMG.front.x, SPOTS_IMG.front.y)[1];
    expect(feet).toBeLessThanOrEqual(390);
    const [, top] = imageToScreen(v, 0, BOARD_QUAD.tr[1]);
    expect(top).toBeGreaterThanOrEqual(0);
  });
});
