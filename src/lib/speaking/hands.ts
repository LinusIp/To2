// Finger poses for the skinned speaking tutor (pure numbers, no three.js).
//
// A hand pose is 17 angles (radians), the same convention as the model's pose table
// (tools/blender/speaking_buddy_poses.py, docs/plan/speaking/model-report.md):
//   - curl of every phalanx toward the palm (index, middle, ring, pinky × joints 1..3);
//   - thumb: three folds across the palm (+ = toward the pinky side, − = out / radial), and `thumbOut`
//     (Thumb1 swings down and away from the palm);
//   - `spread`: fans the fingers in the palm plane (index forward, pinky back; ≤ 10° or gaps show).
// The bone driver (bones.ts) turns these into rotations; the animator blends them (weights, mirroring).

export const H = {
  i1: 0, i2: 1, i3: 2,
  m1: 3, m2: 4, m3: 5,
  r1: 6, r2: 7, r3: 8,
  p1: 9, p2: 10, p3: 11,
  t1: 12, t2: 13, t3: 14,
  spread: 15,
  thumbOut: 16,
} as const;
export const HAND_N = 17;

const D = Math.PI / 180;

type Fing = readonly [number, number, number];
function pose(o: {
  index: Fing; middle: Fing; ring: Fing; pinky: Fing; thumb: Fing; spread?: number; thumbOut?: number;
}): Float32Array {
  const a = new Float32Array(HAND_N);
  const set = (at: number, f: Fing) => {
    a[at] = f[0] * D;
    a[at + 1] = f[1] * D;
    a[at + 2] = f[2] * D;
  };
  set(H.i1, o.index);
  set(H.m1, o.middle);
  set(H.r1, o.ring);
  set(H.p1, o.pinky);
  set(H.t1, o.thumb);
  a[H.spread] = (o.spread ?? 0) * D;
  a[H.thumbOut] = (o.thumbOut ?? 0) * D;
  return a;
}

const CURLED: Fing = [85, 95, 75]; // a full curl (report: clean on the real mesh)
const FOLDED_THUMB: Fing = [25, 45, 35];

export const HAND_POSES = {
  /** hanging loose: a soft natural curl, more toward the pinky */
  relaxed: pose({ index: [6, 9, 6], middle: [9, 11, 8], ring: [11, 13, 9], pinky: [13, 15, 10], thumb: [6, 6, 4], spread: 2 }),
  /** flat open hand, thumb out */
  open: pose({ index: [0, 2, 0], middle: [1, 2, 0], ring: [2, 3, 1], pinky: [3, 4, 2], thumb: [-30, 0, 0], spread: 9 }),
  /** "check this out": open palm, fingers a little soft */
  present: pose({ index: [3, 6, 3], middle: [5, 8, 4], ring: [7, 10, 5], pinky: [9, 12, 6], thumb: [-25, 2, 0], spread: 7 }),
  /** a wave: open and spread */
  wave: pose({ index: [0, 0, 0], middle: [0, 1, 0], ring: [1, 2, 0], pinky: [2, 3, 1], thumb: [-28, 0, 0], spread: 10 }),
  /** pinching the chalk between thumb, index and middle (the model's `write` pose) */
  chalk: pose({ index: [20, 25, 10], middle: [55, 65, 45], ring: [55, 65, 45], pinky: [55, 65, 45], thumb: [10, 10, 5] }),
  /** index finger pointing, dead straight (a hair extended so it never reads as a fist); the rest curled, thumb over them */
  point: pose({ index: [-6, -2, 0], middle: CURLED, ring: CURLED, pinky: CURLED, thumb: [30, 50, 40], thumbOut: 12 }),
  /** thumb up (radial), the rest curled */
  thumbs_up: pose({ index: CURLED, middle: CURLED, ring: CURLED, pinky: CURLED, thumb: [-75, 0, 0] }),
  /** fist (fist pump, celebrate) */
  fist: pose({ index: CURLED, middle: CURLED, ring: CURLED, pinky: CURLED, thumb: FOLDED_THUMB, thumbOut: 20 }),
  /** cupped hand (behind the ear, at the chin) */
  cupped: pose({ index: [22, 25, 14], middle: [25, 28, 16], ring: [28, 30, 18], pinky: [30, 32, 20], thumb: [-10, 8, 4], spread: 3 }),
  /** pretend phone: thumb and pinky out, the middle three curled */
  phone: pose({ index: CURLED, middle: CURLED, ring: CURLED, pinky: [0, 3, 0], thumb: [-60, 0, 0], spread: 10 }),
} as const;
export type HandPoseName = keyof typeof HAND_POSES;
export const HAND_POSE_NAMES = Object.keys(HAND_POSES) as HandPoseName[];

/** out = out·(1−w) + pose·w */
export function blendHand(out: Float32Array, name: HandPoseName, w: number) {
  if (w <= 0) return;
  const p = HAND_POSES[name];
  if (w >= 1) {
    out.set(p);
    return;
  }
  for (let i = 0; i < HAND_N; i++) out[i] += (p[i] - out[i]) * w;
}

/**
 * Where the palm should face, in the arm's own body-side terms (the driver mirrors `out` per side):
 * out = away from his midline, up, fwd = toward the learner. null = leave the hand's roll alone.
 */
export const PALM_GOALS = {
  /** toward the learner (wave, stop, "ta-da") */
  forward: [0, 0.15, 1],
  /** up (shrug, "check this out", explaining) */
  up: [0.1, 1, 0.25],
  /** up and forward: offering / presenting */
  offer: [0.15, 0.7, 0.7],
  /** toward his midline (thumbs up, clap, a handshake hand) */
  in: [-1, 0, 0.1],
  /** down (pointing, "calm down") */
  down: [0, -1, 0.1],
  /** toward himself (hand on heart, facepalm) */
  self: [-0.2, 0.1, -1],
} as const satisfies Record<string, readonly [number, number, number]>;
export type PalmGoalName = keyof typeof PALM_GOALS;
