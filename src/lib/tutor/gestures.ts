// Gesture clips: keyframed, additive offsets on semantic channels, each one built as
// anticipation → action → follow-through and returning to 0 at the end (so a clip blends in and out
// of whatever the base layers are doing without a snap). Keys are in ms; each key names the easing
// used to reach it. Values in radians (rig units for rootY, scale delta for squash).
import type { GestureName } from "./controller";
import { type EaseName, ease } from "./math";

/** Semantic pose channels shared by every layer (see controller.ts `applyPose`). */
export const C = {
  rootY: 0, // body lift (rig units); > 0 = in the air
  lean: 1, // body pitch, + = forward
  roll: 2, // body side tilt
  twist: 3, // body yaw (on top of facing)
  squash: 4, // scaleY delta (+ stretch / − squash; X/Z keep the volume)
  headPitch: 5, // + = looking DOWN (nod)
  headYaw: 6,
  headRoll: 7,
  pOut: 8, // pointing arm (shP) sideways lift
  pFwd: 9, // pointing arm forward swing
  pElb: 10, // elbow bend forward
  pElbIn: 11, // elbow bend in the arm's lifted plane (forearm up when the arm is out)
  wOut: 12, // writing arm (shW), same meanings, mirrored
  wFwd: 13,
  wElb: 14,
  wElbIn: 15,
  legL: 16, // leg forward swing
  legR: 17,
  legLOut: 18, // leg sideways (sidestep, weight shift); + = away from the body
  legROut: 19,
} as const;
export const N_CH = 20;
export type Channel = (typeof C)[keyof typeof C];

/** [time ms, value, easing to reach this key] */
export type Key = readonly [number, number, EaseName?];
export interface Clip {
  dur: number;
  tracks: ReadonlyArray<readonly [Channel, ReadonlyArray<Key>]>;
  /** clip lifts the body (a jump): dropped in calm mode */
  jumps?: boolean;
}

// oscillation helper (built once at module load, not per frame)
function wag(t0: number, t1: number, n: number, a: number, base: number, decay = 1): Key[] {
  const out: Key[] = [];
  for (let i = 1; i <= n; i++) {
    const k = decay === 1 ? 1 : Math.pow(decay, i - 1);
    out.push([t0 + ((t1 - t0) * i) / n, base + (i % 2 ? a : -a) * k, "sine"]);
  }
  return out;
}

export const CLIPS: Record<GestureName, Clip> = {
  wave: {
    dur: 1650,
    tracks: [
      [C.pOut, [[0, 0], [130, -0.08, "inOut"], [420, 2.05, "out"], [1180, 2.0, "sine"], [1480, -0.07, "inOut"], [1650, 0, "out"]]],
      [C.pElbIn, [[0, 0], [130, 0], [420, 1.15, "out"], ...wag(420, 1180, 4, 0.32, 1.15), [1180, 1.15, "sine"], [1480, 0.05, "inOut"], [1650, 0, "out"]]],
      [C.pFwd, [[0, 0], [420, 0.18, "out"], [1180, 0.18], [1650, 0, "inOut"]]],
      [C.headRoll, [[0, 0], [400, 0.08, "out"], [1200, 0.06], [1650, 0, "inOut"]]],
      [C.roll, [[0, 0], [400, -0.025, "out"], [1200, -0.02], [1650, 0, "inOut"]]],
    ],
  },
  point: {
    dur: 1650,
    tracks: [
      [C.pFwd, [[0, 0], [160, -0.14, "inOut"], [420, 1.42, "out"], [520, 1.33, "inOut"], [1150, 1.35], [1480, -0.06, "inOut"], [1650, 0, "out"]]],
      [C.pOut, [[0, 0], [160, -0.04], [420, 0.62, "out"], [1150, 0.6], [1480, 0, "inOut"], [1650, 0]]],
      [C.pElb, [[0, 0], [160, 0.25], [420, 0.06, "out"], [1150, 0.08], [1650, 0, "inOut"]]],
      [C.headYaw, [[0, 0], [200, -0.04], [480, 0.32, "out"], [1150, 0.3], [1650, 0, "inOut"]]],
      [C.twist, [[0, 0], [160, -0.03], [450, 0.1, "out"], [1150, 0.09], [1650, 0, "inOut"]]],
      [C.lean, [[0, 0], [450, 0.03, "out"], [1150, 0.03], [1650, 0, "inOut"]]],
    ],
  },
  thumbsUp: {
    dur: 1500,
    tracks: [
      [C.pFwd, [[0, 0], [140, -0.1, "inOut"], [420, 0.62, "out"], [1100, 0.6], [1400, -0.04, "inOut"], [1500, 0, "out"]]],
      [C.pElb, [[0, 0], [140, 0.1], [420, 1.6, "out"], [560, 1.42, "inOut"], [700, 1.62, "inOut"], [1100, 1.55], [1400, 0, "inOut"], [1500, 0]]],
      [C.pOut, [[0, 0], [420, 0.18, "out"], [1100, 0.16], [1500, 0, "inOut"]]],
      [C.headPitch, [[0, 0], [420, -0.04], [600, 0.12, "inOut"], [800, 0], [1500, 0]]],
      [C.headRoll, [[0, 0], [450, 0.06, "out"], [1100, 0.05], [1500, 0, "inOut"]]],
    ],
  },
  cheer: {
    dur: 1500,
    jumps: true,
    tracks: [
      [C.rootY, [[0, 0], [260, -16, "inOut"], [560, 72, "out"], [760, 0, "in"], [880, -12, "out"], [1100, 0, "inOut"], [1500, 0]]],
      [C.squash, [[0, 0], [260, -0.08, "inOut"], [420, 0.07, "out"], [700, 0.02], [800, -0.07, "out"], [1000, 0.01, "inOut"], [1150, 0, "inOut"]]],
      [C.pOut, [[0, 0], [260, -0.1, "inOut"], [520, 2.75, "out"], [900, 2.6], [1320, -0.06, "inOut"], [1500, 0, "out"]]],
      [C.wOut, [[0, 0], [260, -0.1, "inOut"], [540, 2.75, "out"], [900, 2.6], [1340, -0.06, "inOut"], [1500, 0, "out"]]],
      [C.pElbIn, [[0, 0], [520, 0.25, "out"], [900, 0.3], [1500, 0, "inOut"]]],
      [C.wElbIn, [[0, 0], [540, 0.25, "out"], [900, 0.3], [1500, 0, "inOut"]]],
      [C.headPitch, [[0, 0], [260, 0.06], [560, -0.12, "out"], [900, -0.06], [1500, 0, "inOut"]]],
      [C.legL, [[0, 0], [560, 0.12, "out"], [760, 0, "in"], [1500, 0]]],
      [C.legR, [[0, 0], [560, -0.06, "out"], [760, 0, "in"], [1500, 0]]],
    ],
  },
  think: {
    dur: 2300,
    tracks: [
      [C.pFwd, [[0, 0], [150, -0.08, "inOut"], [520, 0.4, "out"], [1850, 0.38], [2200, -0.03, "inOut"], [2300, 0, "out"]]],
      [C.pElb, [[0, 0], [150, 0.1], [520, 2.25, "out"], [1850, 2.2], [2200, 0, "inOut"], [2300, 0]]],
      [C.pOut, [[0, 0], [520, -0.2, "out"], [1850, -0.2], [2200, 0, "inOut"], [2300, 0]]],
      [C.headPitch, [[0, 0], [600, -0.13, "inOut"], [1850, -0.12], [2300, 0, "inOut"]]],
      [C.headRoll, [[0, 0], [600, 0.09, "inOut"], [1850, 0.1], [2300, 0, "inOut"]]],
      [C.headYaw, [[0, 0], [600, 0.12, "inOut"], [1200, 0.08, "sine"], [1850, 0.14, "sine"], [2300, 0, "inOut"]]],
      [C.lean, [[0, 0], [600, -0.02, "inOut"], [1850, -0.02], [2300, 0, "inOut"]]],
    ],
  },
  // the think pose held for a whole wait (an answer being written, its voice loading): hand at the chin, small finger
  // taps and slow head sways; the lesson runner plays it again while the wait lasts and a nod crossfades it away
  ponder: {
    dur: 7000,
    tracks: [
      [C.pFwd, [[0, 0], [150, -0.08, "inOut"], [520, 0.4, "out"], [6550, 0.38], [6900, -0.03, "inOut"], [7000, 0, "out"]]],
      [C.pElb, [[0, 0], [150, 0.1], [520, 2.25, "out"], [2400, 2.15, "sine"], [2600, 2.3, "sine"], [4600, 2.15, "sine"], [4800, 2.3, "sine"], [6550, 2.2], [6900, 0, "inOut"], [7000, 0]]],
      [C.pOut, [[0, 0], [520, -0.2, "out"], [6550, -0.2], [6900, 0, "inOut"], [7000, 0]]],
      [C.headPitch, [[0, 0], [600, -0.13, "inOut"], [3500, -0.1, "sine"], [6550, -0.12], [7000, 0, "inOut"]]],
      [C.headRoll, [[0, 0], [600, 0.09, "inOut"], [3500, 0.05, "sine"], [6550, 0.1], [7000, 0, "inOut"]]],
      [C.headYaw, [[0, 0], [600, 0.12, "inOut"], [2000, 0.04, "sine"], [3600, 0.14, "sine"], [5200, 0.05, "sine"], [6550, 0.12, "sine"], [7000, 0, "inOut"]]],
      [C.lean, [[0, 0], [600, -0.02, "inOut"], [6550, -0.02], [7000, 0, "inOut"]]],
    ],
  },
  nod: {
    dur: 950,
    tracks: [
      [C.headPitch, [[0, 0], [130, -0.06, "inOut"], [330, 0.2, "inOut"], [520, -0.03, "inOut"], [700, 0.12, "inOut"], [950, 0, "inOut"]]],
      [C.lean, [[0, 0], [330, 0.02], [700, 0.015], [950, 0, "inOut"]]],
    ],
  },
  shake: {
    dur: 1050,
    tracks: [
      [C.headYaw, [[0, 0], [120, 0.05, "inOut"], ...wag(120, 880, 4, 0.27, 0, 0.75), [1050, 0, "inOut"]]],
      [C.headPitch, [[0, 0], [200, 0.05], [880, 0.05], [1050, 0, "inOut"]]],
    ],
  },
  shrug: {
    dur: 1200,
    tracks: [
      [C.rootY, [[0, 0], [160, -5, "inOut"], [420, 9, "out"], [820, 8], [1050, -2, "inOut"], [1200, 0, "out"]]],
      [C.pOut, [[0, 0], [160, -0.05], [420, 0.38, "out"], [820, 0.36], [1100, 0, "inOut"], [1200, 0]]],
      [C.wOut, [[0, 0], [160, -0.05], [420, 0.38, "out"], [820, 0.36], [1100, 0, "inOut"], [1200, 0]]],
      [C.pElb, [[0, 0], [420, 0.9, "out"], [820, 0.85], [1150, 0, "inOut"], [1200, 0]]],
      [C.wElb, [[0, 0], [420, 0.9, "out"], [820, 0.85], [1150, 0, "inOut"], [1200, 0]]],
      [C.pElbIn, [[0, 0], [420, -0.5, "out"], [820, -0.45], [1150, 0, "inOut"], [1200, 0]]],
      [C.wElbIn, [[0, 0], [420, -0.5, "out"], [820, -0.45], [1150, 0, "inOut"], [1200, 0]]],
      [C.headRoll, [[0, 0], [420, 0.12, "out"], [820, 0.11], [1200, 0, "inOut"]]],
      [C.headPitch, [[0, 0], [420, -0.04, "out"], [820, -0.04], [1200, 0, "inOut"]]],
    ],
  },
  celebrate: {
    dur: 2000,
    jumps: true,
    tracks: [
      [C.rootY, [[0, 0], [180, -10, "inOut"], [420, 46, "out"], [620, 0, "in"], [720, -8, "out"], [960, 46, "out"], [1160, 0, "in"], [1280, -8, "out"], [1500, 0, "inOut"], [2000, 0]]],
      [C.squash, [[0, 0], [180, -0.06], [320, 0.05, "out"], [640, -0.05, "out"], [860, 0.05, "out"], [1180, -0.05, "out"], [1450, 0, "inOut"]]],
      [C.pOut, [[0, 0], [180, -0.08], [420, 2.6, "out"], [700, 1.9, "inOut"], [960, 2.6, "inOut"], [1250, 1.9, "inOut"], [1700, -0.05, "inOut"], [2000, 0, "out"]]],
      [C.wOut, [[0, 0], [180, -0.08], [420, 1.9, "out"], [700, 2.6, "inOut"], [960, 1.9, "inOut"], [1250, 2.6, "inOut"], [1720, -0.05, "inOut"], [2000, 0, "out"]]],
      [C.pElbIn, [[0, 0], [420, 0.5, "out"], [1250, 0.5], [1800, 0, "inOut"], [2000, 0]]],
      [C.wElbIn, [[0, 0], [420, 0.5, "out"], [1250, 0.5], [1800, 0, "inOut"], [2000, 0]]],
      [C.headPitch, [[0, 0], [420, -0.1, "out"], [1250, -0.08], [2000, 0, "inOut"]]],
      [C.headRoll, [[0, 0], [600, 0.07, "sine"], [1100, -0.07, "sine"], [1600, 0.04, "sine"], [2000, 0, "inOut"]]],
    ],
  },
  encourage: {
    dur: 1400,
    tracks: [
      [C.pFwd, [[0, 0], [140, -0.08, "inOut"], [420, 0.85, "out"], [1050, 0.8], [1330, -0.03, "inOut"], [1400, 0, "out"]]],
      [C.lean, [[0, 0], [140, -0.015, "inOut"], [400, 0.06, "out"], [1050, 0.05], [1400, 0, "inOut"]]],
      [C.pElb, [[0, 0], [420, 1.1, "out"], [600, 1.45, "inOut"], [780, 1.1, "inOut"], [940, 1.4, "inOut"], [1050, 1.2], [1380, 0, "inOut"], [1400, 0]]],
      [C.headPitch, [[0, 0], [500, 0.1, "inOut"], [720, -0.02, "inOut"], [920, 0.08, "inOut"], [1400, 0, "inOut"]]],
      [C.headRoll, [[0, 0], [400, 0.07, "out"], [1050, 0.06], [1400, 0, "inOut"]]],
    ],
  },
};

/**
 * Sample a clip at time t (ms) into `out` (ADDING value × weight). Calm: × 0.3 and no body lift.
 * Allocation-free.
 */
export function sampleClip(clip: Clip, t: number, weight: number, calm: boolean, out: Float32Array) {
  if (weight <= 0) return;
  const amp = calm ? 0.3 : 1;
  for (let k = 0; k < clip.tracks.length; k++) {
    const ch = clip.tracks[k][0];
    const keys = clip.tracks[k][1];
    let v: number;
    if (t <= keys[0][0]) v = keys[0][1];
    else if (t >= keys[keys.length - 1][0]) v = keys[keys.length - 1][1];
    else {
      let i = 1;
      while (i < keys.length && keys[i][0] < t) i++;
      const a = keys[i - 1];
      const b = keys[i];
      const span = b[0] - a[0];
      const u = span > 0 ? (t - a[0]) / span : 1;
      v = a[1] + (b[1] - a[1]) * ease(b[2] ?? "inOut", u);
    }
    if (calm && (ch === C.rootY || ch === C.squash)) {
      if (ch === C.squash || v > 0) continue; // no jump, no stretch
    }
    out[ch] += v * amp * weight;
  }
}
