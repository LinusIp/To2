// Classroom stage geometry (docs/interfaces-v4.md §3). Pure math, no DOM, no three.js: unit-tested.
//
// Three coordinate spaces:
//   flat  — the board command space, 1000×625 (CLAUDE.md §5). Chalk is drawn here on a flat SVG.
//   image — px of the voxel classroom painting (941×1672 at 1×). The chalk SVG is warped onto the
//           painted board with ONE constant homography (flat → image), applied as CSS matrix3d.
//   world — the three.js scene: x = image x, y = −image y, z towards the camera. The orthographic
//           camera shows exactly the image rectangle the DOM shows, so a world point and the painted
//           pixel behind it line up on screen at every zoom.
// A "view" says which part of the image fills the stage box: (x, y) = the image px at the box's
// top-left corner, k = screen px per image px. The DOM world layer and the ortho camera both follow it.

import { ENVELOPE_AT_TUTOR_HEIGHT, ENVELOPE_HEIGHT, frontEnvelope } from "./tutorEnvelope";

export const IMG = { w: 941, h: 1672 } as const;
export const FLAT = { w: 1000, h: 625 } as const;
export type P2 = readonly [number, number];

/** The painted board's corners in image px (docs/design/buddy-design-v4/README.md). */
export const BOARD_QUAD: { tl: P2; tr: P2; br: P2; bl: P2 } = { tl: [318, 466], tr: [897, 409], br: [898, 820], bl: [318, 812] };

/** Depth (world z) of the board plane, and of the floor spots the tutor stands on. */
export const BOARD_Z = -40;
export const FLOOR_Z = 0;
/**
 * Tutor height in image px (head top to feet), as in the prototype: tall enough that, standing at the wall, his chalk hand
 * reaches every row of the board (a 540 px tutor could not reach the top rows). While he talks / waits he steps forward
 * and aside so he covers no chalk (frontSpot, clearFrontX — QA B4).
 */
export const TUTOR_HEIGHT = 640;
/** Where the tutor stands (image px; y = feet). front = facing the learner, board = at the wall under the board. */
export const SPOTS_IMG = { front: { x: 214, y: 1150 }, board: { x: 250, y: 1015 } } as const;
/** While writing, the tutor stands this far (image px) left of the stroke he writes (prototype: 161.7·s + 0.62·reach ≈ 295): his body, head and hanging arm (≈ 215 px half-width) stay clear of the writing. */
// where he stands for a stroke: its start ~100 px right of his root at 640 px — comfortably inside his reach (~150 px
// right of the root is his arm fully stretched, measured with scripts/chalk-tip-check.mjs).
export const WRITE_OFFSET = Math.round((100 * TUTOR_HEIGHT) / 640);
/** the chalk point's comfortable range, right of the tutor's root while writing (image px at 640 px) */
export const WRITE_REACH = { min: Math.round((45 * TUTOR_HEIGHT) / 640), max: Math.round((135 * TUTOR_HEIGHT) / 640) } as const;
/** Walkable x range along the wall (image px). */
export const WALL_X = { min: 90, max: 780 } as const;

/** Part of the painting that must stay visible at rest: the board and the tutor's front spot. */
export const REST_REGION = { x: 20, y: 330, w: 921, h: 900 } as const;

export type H = number[]; // 3×3 homography, row-major, h[8] = 1

/** Homography mapping 4 source points onto 4 destination points (8×8 linear solve, partial pivoting). */
export function homography(src: readonly P2[], dst: readonly P2[]): H {
  const A: number[][] = [];
  const B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [B[c], B[p]] = [B[p], B[c]];
    if (Math.abs(A[c][c]) < 1e-12) throw new Error("homography: degenerate quad");
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      if (!f) continue;
      for (let j = c; j < 8; j++) A[r][j] -= f * A[c][j];
      B[r] -= f * B[c];
    }
  }
  return [...B.map((b, i) => b / A[i][i]), 1];
}

/** Apply a homography to a point. */
export function project(h: H, x: number, y: number): [number, number] {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

/** CSS `matrix3d(...)` for a 2D homography (column-major 4×4, z untouched). transform-origin must be 0 0. */
export function matrix3d(h: H): string {
  const m = [h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, h[8]];
  return `matrix3d(${m.map((v) => +v.toPrecision(10)).join(",")})`;
}

const FLAT_CORNERS: P2[] = [
  [0, 0],
  [FLAT.w, 0],
  [FLAT.w, FLAT.h],
  [0, FLAT.h],
];
/** flat board → image px (constant: the board's painted corners never move). */
export const FLAT_TO_IMG: H = homography(FLAT_CORNERS, [BOARD_QUAD.tl, BOARD_QUAD.tr, BOARD_QUAD.br, BOARD_QUAD.bl]);
/** The chalk SVG's transform inside the image-px world layer. */
export const BOARD_MATRIX3D = matrix3d(FLAT_TO_IMG);

export const flatToImage = (x: number, y: number) => project(FLAT_TO_IMG, x, y);
/** flat board → world (x, y, z) as plain numbers (the stage wraps it in a THREE.Vector3). */
export function flatToWorldXYZ(x: number, y: number): [number, number, number] {
  const [ix, iy] = flatToImage(x, y);
  return [ix, -iy, BOARD_Z];
}
export const imageToWorldXYZ = (x: number, y: number, z = FLOOR_Z): [number, number, number] => [x, -y, z];

/** Where to stand (image px x) to write something whose left edge is at flat x / y (or, `image`, at image x `flatX`). */
export function writeSpotX(flatX: number, flatY: number, image = false): number {
  const ix = image ? flatX : flatToImage(flatX, flatY)[0];
  return Math.min(WALL_X.max, Math.max(WALL_X.min, ix - WRITE_OFFSET));
}

// ── views ────────────────────────────────────────────────────────────────────────────

export interface View {
  /** image px at the stage box's top-left */
  x: number;
  y: number;
  /** screen px per image px */
  k: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Place the view so `cx, cy` (image px) is centred, kept inside the painting where it is larger than the box. */
function centred(cx: number, cy: number, k: number, cw: number, ch: number): View {
  const vw = cw / k;
  const vh = ch / k;
  const x = vw >= IMG.w ? (IMG.w - vw) / 2 : Math.min(IMG.w - vw, Math.max(0, cx - vw / 2));
  const y = vh >= IMG.h ? (IMG.h - vh) / 2 : Math.min(IMG.h - vh, Math.max(0, cy - vh / 2));
  return { x, y, k };
}

/**
 * The lesson's ONE camera framing (user decision, 1 Dec: "the camera stays the same all the time, no zooming in").
 * Phone-width boxes (≤ 600 px), re-framed like the v4 mockup (owner decision, 4 Dec: tighter, still fixed): image x
 * PHONE_FRAME.x … PHONE_FRAME.x1 fills the width — the painted board (x 318–898) is ≈ 68 % of the stage width (62 %
 * before), its right edge just inside the frame, and the tutor stands in the left foreground (≈ 290 px tall at 390 px).
 * x 55 is about as far right as the frame can start without the reading spot (frontSpot, pushed left by low chalk) ever
 * putting part of him past the left edge in any bundled lesson (tutorChalk.test.ts). The top is at PHONE_FRAME.y: the
 * HUD sits on the wall above the board, and the reading spot can step forward far enough to keep his hands under it.
 * It depends on the width only, so a panel that changes height never moves the camera. Wider boxes (tablet / desktop) and
 * landscape boxes (a phone held sideways): REST_REGION fits.
 */
export const PHONE_FRAME = { x: 55, x1: 910, y: 230, maxW: 600 } as const;
export function restView(cw: number, ch: number, region: Rect = REST_REGION): View {
  if (!(cw > 0 && ch > 0)) return { x: 0, y: 0, k: 1 };
  // (a phone-width box that is wider than tall — a phone held sideways, feat/lesson-fullscreen — shows the whole
  // classroom like a tablet: the phone frame would cut the tutor at the waist)
  if (cw <= PHONE_FRAME.maxW && ch >= cw * 0.8) {
    let k = cw / (PHONE_FRAME.x1 - PHONE_FRAME.x);
    let x: number = PHONE_FRAME.x;
    // a box taller than the whole painting at this scale (a full-screen /dev page, not the lesson's 63 % stage):
    // zoom until the painting covers the height, keeping the board side
    if (IMG.h * k < ch) {
      k = ch / IMG.h;
      x = Math.max(0, IMG.w - cw / k);
    }
    // a box taller than the painting below y: start higher (never an empty band at the bottom)
    const y = Math.max(0, Math.min(PHONE_FRAME.y, IMG.h - ch / k));
    return { x, y, k };
  }
  let k = Math.min(cw / region.w, ch / region.h);
  if (IMG.h * k < ch) k = ch / IMG.h;
  return centred(region.x + region.w / 2, region.y + region.h / 2, k, cw, ch);
}

/** CSS transform of the image-px world layer for a view (transform-origin 0 0). */
export const worldTransform = (v: View) => `translate3d(${(-v.x * v.k).toFixed(2)}px,${(-v.y * v.k).toFixed(2)}px,0) scale(${v.k.toFixed(5)})`;

/** Orthographic camera frustum (world units) for a view: left, right, top, bottom. */
export function frustum(v: View, cw: number, ch: number): [number, number, number, number] {
  return [v.x, v.x + cw / v.k, -v.y, -(v.y + ch / v.k)];
}

/** image px → screen px inside the stage box (for tests and DOM overlays). */
export const imageToScreen = (v: View, x: number, y: number): [number, number] => [(x - v.x) * v.k, (y - v.y) * v.k];

/**
 * Where the tutor may stand at the front without covering any chalk (QA B4): the default front spot, or further left
 * when chalk sits where his envelope (tutorEnvelope.ts, every calm motion) would reach it — the lower-left rows meet his
 * hanging hands. He may then stand partly past the frame's left edge; he never stands on the writing.
 * `boxes` = image-px boxes of the chalk on the board.
 */
export function clearFrontX(
  boxes: readonly { x0: number; x1: number; y0: number; y1: number }[],
  height = TUTOR_HEIGHT,
  base: number = SPOTS_IMG.front.x,
  feetY: number = SPOTS_IMG.front.y,
): number {
  let fx = base;
  for (const r of frontEnvelope(0, (height * ENVELOPE_HEIGHT) / ENVELOPE_AT_TUTOR_HEIGHT, 6, feetY))
    for (const b of boxes)
      if (b.y0 < r.y1 && r.y0 < b.y1) fx = Math.min(fx, b.x0 - r.x1); // r.x1 = reach right (+ margin) at fx 0
  return fx;
}

/** How far forward (down the screen) the tutor may step when he talks to the class: image y of his feet. */
export const FRONT_FEET = { min: 1150, max: 1300 } as const;
/**
 * Where the tutor stands while the learner reads (talking, a question, a hint, right/wrong): one step towards the class
 * — feet as low as the visible stage allows (≤ 1300), so his hands are below the board — and then as far right as he
 * can without covering any chalk (clearFrontX). `view` / box size give what the stage shows; `boxes` = chalk (image px).
 */
export function frontSpot(boxes: readonly { x0: number; x1: number; y0: number; y1: number }[], view: View, cw: number, ch: number): { x: number; y: number } {
  void cw;
  const visibleBottom = view.y + (ch * 0.94) / view.k; // keep feet + shadow above the panel's rounded top
  const y = Math.max(FRONT_FEET.min, Math.min(FRONT_FEET.max, visibleBottom - 40));
  return { x: clearFrontX(boxes, TUTOR_HEIGHT, SPOTS_IMG.front.x, y), y };
}

/** "Faqat doska" (board only, no tutor): the painted board fills the stage, with this much wall around it (share of the board). */
export const BOARD_VIEW_MARGIN = 0.04;
/**
 * The board-only framing: the painted board (BOARD_QUAD's bounds + a thin margin) as large as the box allows, centred.
 * Still one fixed framing per box size (nothing moves during the lesson); a box with another shape shows more wall
 * above / below or beside the board.
 */
export function boardView(cw: number, ch: number): View {
  if (!(cw > 0 && ch > 0)) return { x: 0, y: 0, k: 1 };
  const xs = [BOARD_QUAD.tl[0], BOARD_QUAD.tr[0], BOARD_QUAD.br[0], BOARD_QUAD.bl[0]];
  const ys = [BOARD_QUAD.tl[1], BOARD_QUAD.tr[1], BOARD_QUAD.br[1], BOARD_QUAD.bl[1]];
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const w = (x1 - x0) * (1 + 2 * BOARD_VIEW_MARGIN);
  const h = (y1 - y0) * (1 + 2 * BOARD_VIEW_MARGIN);
  let k = Math.min(cw / w, ch / h);
  if (IMG.h * k < ch) k = ch / IMG.h; // never an empty band above / below the painting
  return centred((x0 + x1) / 2, (y0 + y1) / 2, k, cw, ch);
}
