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

export const IMG = { w: 941, h: 1672 } as const;
export const FLAT = { w: 1000, h: 625 } as const;
export type P2 = readonly [number, number];

/** The painted board's corners in image px (docs/design/buddy-design-v4/README.md). */
export const BOARD_QUAD: { tl: P2; tr: P2; br: P2; bl: P2 } = { tl: [318, 466], tr: [897, 409], br: [898, 820], bl: [318, 812] };

/** Depth (world z) of the board plane, and of the floor spots the tutor stands on. */
export const BOARD_Z = -40;
export const FLOOR_Z = 0;
/** Tutor height in image px (head top to feet), as in the prototype. */
export const TUTOR_HEIGHT = 640;
/** Where the tutor stands (image px; y = feet). front = facing the learner, board = at the wall under the board. */
export const SPOTS_IMG = { front: { x: 214, y: 1150 }, board: { x: 250, y: 1015 } } as const;
/** While writing, the tutor stands this far (image px) left of the stroke he writes (prototype: 161.7·s + 0.62·reach ≈ 295): his body, head and hanging arm (≈ 215 px half-width) stay clear of the writing. */
export const WRITE_OFFSET = 290;
/** Walkable x range along the wall (image px). */
export const WALL_X = { min: 90, max: 700 } as const;

/** Part of the painting that must stay visible at rest: the board and the tutor's front spot. */
export const REST_REGION = { x: 20, y: 330, w: 921, h: 900 } as const;
/** Push-in targets (image px). The board one includes the tutor's writing spot on its left. */
export const BOARD_REGION = { x: 200, y: 380, w: 715, h: 470 } as const;
/** Push-in never zooms more than this × the rest view. */
export const MAX_PUSH = 1.6;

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

/** Where to stand (image px x) to write something whose left edge is at flat x / y. */
export function writeSpotX(flatX: number, flatY: number): number {
  const [ix] = flatToImage(flatX, flatY);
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
 * The rest view for a stage box of cw×ch screen px: REST_REGION fits ("contain"); if the painting
 * would then leave empty bands above/below, zoom in until it covers the height (tall phones crop the
 * sides instead). Very wide boxes keep side bands (the stage fills them with a blurred backdrop).
 */
export function restView(cw: number, ch: number, region: Rect = REST_REGION): View {
  if (!(cw > 0 && ch > 0)) return { x: 0, y: 0, k: 1 };
  if (isProtoFraming(cw, ch)) return { x: 0, y: 0, k: cw / IMG.w };
  let k = Math.min(cw / region.w, ch / region.h);
  if (IMG.h * k < ch) k = ch / IMG.h;
  return centred(region.x + region.w / 2, region.y + region.h / 2, k, cw, ch);
}

/**
 * Phone framing of the prototype (prototype/index.html layout()): the painting fills the box's width, top-aligned
 * (ceiling lamp, window, board, tutor). Used whenever that still shows the floor under the tutor (image y ≥ 1250);
 * wider boxes (tablet / desktop) use REST_REGION.
 */
export const PROTO_MIN_SHOWN_Y = 1250;
export const isProtoFraming = (cw: number, ch: number) => {
  if (!(cw > 0 && ch > 0)) return false;
  const shown = (ch * IMG.w) / cw; // image px visible from the top at width fit
  return shown >= PROTO_MIN_SHOWN_Y && shown <= IMG.h;
};

/**
 * The prototype's camera push-in (setZoom): "write" = the board plus the tutor beside it (while writing), "board" =
 * the board alone. Same numbers as index.html (board x 150|300 → 915, top 360|392, ≤ 1.6×, 1.5 % + 10 px / 70 px
 * margins), for a width-fit rest view.
 */
export function protoPushView(mode: "write" | "board", cw: number, ch: number): View {
  void ch;
  const k0 = cw / IMG.w;
  const bx0 = mode === "write" ? 150 : 300;
  const by0 = mode === "write" ? 360 : 392;
  const s = Math.min(MAX_PUSH, (cw * 0.97) / ((915 - bx0) * k0));
  const k = k0 * s;
  const tx = Math.min(0, -(bx0 * k) + cw * 0.015 + 10);
  const ty = Math.min(0, -(by0 * k) + 70);
  return { x: -tx / k, y: -ty / k, k };
}

/** CSS cubic-bezier(x1, y1, x2, y2) as an easing function (the prototype's camera: .45,.05,.2,1). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (t: number) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const by = (t: number) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (bx(m) < x) lo = m;
      else hi = m;
    }
    return by((lo + hi) / 2);
  };
}
export const CAMERA_MS = 700;
export const cameraEase = cubicBezier(0.45, 0.05, 0.2, 1);

/** A push-in view onto `target`: fits it, zoomed at least as much as `rest` and at most MAX_PUSH × rest. */
export function pushView(target: Rect, rest: View, cw: number, ch: number): View {
  const fit = Math.min(cw / target.w, ch / target.h);
  const k = Math.max(rest.k, Math.min(fit, rest.k * MAX_PUSH));
  return centred(target.x + target.w / 2, target.y + target.h / 2, k, cw, ch);
}

/** The region around a tutor standing at image x / feet y (for pushIn("tutor")). */
export function tutorRegion(x: number, feetY: number): Rect {
  return { x: x - 260, y: feetY - TUTOR_HEIGHT - 60, w: 520, h: TUTOR_HEIGHT + 120 };
}

/** Interpolate two views (centre linear, zoom geometric) for a stage box of cw×ch. */
export function lerpView(a: View, b: View, t: number, cw: number, ch: number): View {
  const k = a.k * Math.pow(b.k / a.k, t);
  const acx = a.x + cw / a.k / 2;
  const acy = a.y + ch / a.k / 2;
  const bcx = b.x + cw / b.k / 2;
  const bcy = b.y + ch / b.k / 2;
  const cx = acx + (bcx - acx) * t;
  const cy = acy + (bcy - acy) * t;
  return { x: cx - cw / k / 2, y: cy - ch / k / 2, k };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** CSS transform of the image-px world layer for a view (transform-origin 0 0). */
export const worldTransform = (v: View) => `translate3d(${(-v.x * v.k).toFixed(2)}px,${(-v.y * v.k).toFixed(2)}px,0) scale(${v.k.toFixed(5)})`;

/** Orthographic camera frustum (world units) for a view: left, right, top, bottom. */
export function frustum(v: View, cw: number, ch: number): [number, number, number, number] {
  return [v.x, v.x + cw / v.k, -v.y, -(v.y + ch / v.k)];
}

/** image px → screen px inside the stage box (for tests and DOM overlays). */
export const imageToScreen = (v: View, x: number, y: number): [number, number] => [(x - v.x) * v.k, (y - v.y) * v.k];
