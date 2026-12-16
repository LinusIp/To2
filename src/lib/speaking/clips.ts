// One-shot gesture clips for the speaking tutor. Same format and channels as the board tutor's clips
// (src/lib/tutor/gestures.ts: semantic channels, keys [ms, value, easing], every track starts and ends
// at 0), plus two face tracks the hinged GLB can show: `mouth` (0..1, fed to the lip-sync like a voice
// level, for laughs and "yeah!") and `lids` (> 0.5 = eyes shut, for a laugh squint or a wince).
// Each cue has 2 variants; the animator also mirrors them (other arm) and scales size and speed a
// little on every play, so the same cue never looks the same twice in a row.
import { C, CLIPS, N_CH, type Clip, type Key } from "@/lib/tutor/gestures";
import type { OneShotCue } from "./cues";
import type { HandPoseName, PalmGoalName } from "./hands";

export { C, N_CH };
export type { Key };

export interface SpeakClip extends Clip {
  /** short id for the dev page and tests */
  name: string;
  /** mouth opening 0..1 while he isn't talking (laugh, "yeah!") */
  mouth?: readonly Key[];
  /** eyelids: > 0.5 = closed */
  lids?: readonly Key[];
  /** false: never mirrored (default true) */
  mirror?: boolean;
  /** true: played at its exact size, no random ±12 % (contact poses: hands meeting, a hand at the face / chest) */
  exact?: boolean;
  /** played with { hold: true }: the clip stops at this time (ms) until released, then plays to the end */
  holdAt?: number;
  /** finger poses while the clip plays (p = the pointing / left arm, w = the writing / right arm; mirrored with the clip) */
  hands?: { p?: HandPoseName; w?: HandPoseName };
  /** wrist bend while the clip plays (rad, + = toward the palm), per arm; mirrored with the clip (v3 rig) */
  wrist?: { p?: readonly Key[]; w?: readonly Key[] };
  /** where each palm faces while the clip plays (hands.ts PALM_GOALS) */
  palm?: { p?: PalmGoalName; w?: PalmGoalName };
  /** board cues: 0..1, the p arm reaches toward the host's aim target (two-bone IK over the clip's arm keys) */
  aim?: readonly Key[];
  aimKind?: "present" | "point";
  /** board cues: 0..1, the head looks at the aim target */
  look?: readonly Key[];
  /** board cues: 0..1, the body half-turns toward the aim target (the host turns the root) */
  turn?: readonly Key[];
}

// oscillation helper (built once at module load)
function wag(t0: number, t1: number, n: number, a: number, base: number, decay = 1): Key[] {
  const out: Key[] = [];
  for (let i = 1; i <= n; i++) {
    const k = decay === 1 ? 1 : Math.pow(decay, i - 1);
    out.push([t0 + ((t1 - t0) * i) / n, base + (i % 2 ? a : -a) * k, "sine"]);
  }
  return out;
}
const named = (name: string, c: Clip, extra: Partial<SpeakClip> = {}): SpeakClip => ({ ...c, name, ...extra });

const WAVE_CASUAL: SpeakClip = {
  name: "wave.casual",
  dur: 1350,
  tracks: [
    [C.pOut, [[0, 0], [120, -0.05, "inOut"], [380, 1.35, "out"], [1000, 1.3], [1250, -0.03, "inOut"], [1350, 0, "out"]]],
    [C.pElbIn, [[0, 0], [380, 1.25, "out"], ...wag(380, 1000, 3, 0.22, 1.25), [1000, 1.25], [1250, 0.03, "inOut"], [1350, 0]]],
    [C.pFwd, [[0, 0], [380, 0.25, "out"], [1000, 0.25], [1350, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [380, 0.1, "out"], [1000, 0.08], [1350, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [300, -0.06, "out"], [600, 0.03, "inOut"], [1350, 0, "inOut"]]],
  ],
};

const NOD_SINGLE: SpeakClip = {
  name: "nod.single",
  dur: 760,
  tracks: [
    [C.headPitch, [[0, 0], [120, -0.05, "inOut"], [340, 0.24, "inOut"], [570, -0.02, "inOut"], [760, 0, "inOut"]]],
    [C.lean, [[0, 0], [340, 0.025], [760, 0, "inOut"]]],
  ],
};

const SHAKE_GENTLE: SpeakClip = {
  name: "head_shake.gentle",
  dur: 900,
  tracks: [
    [C.headYaw, [[0, 0], [100, 0.04, "inOut"], ...wag(100, 760, 3, 0.2, 0, 0.7), [900, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [300, 0.06, "inOut"], [760, 0.04], [900, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [200, 0.04], [760, 0.04], [900, 0, "inOut"]]],
  ],
};

const SHRUG_ONE: SpeakClip = {
  name: "shrug.palm",
  dur: 1100,
  tracks: [
    [C.rootY, [[0, 0], [150, -4, "inOut"], [380, 6, "out"], [760, 5], [980, -1, "inOut"], [1100, 0, "out"]]],
    [C.pOut, [[0, 0], [380, 0.32, "out"], [760, 0.3], [1050, 0, "inOut"], [1100, 0]]],
    [C.pElb, [[0, 0], [380, 0.85, "out"], [760, 0.8], [1050, 0, "inOut"], [1100, 0]]],
    [C.pElbIn, [[0, 0], [380, -0.55, "out"], [760, -0.5], [1050, 0, "inOut"], [1100, 0]]],
    [C.headRoll, [[0, 0], [380, 0.14, "out"], [760, 0.12], [1100, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [380, 0.08, "out"], [760, 0.08], [1100, 0, "inOut"]]],
    [C.lean, [[0, 0], [380, -0.02, "out"], [760, -0.02], [1100, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [300, 0], [420, 0.28, "out"], [700, 0.22], [850, 0]],
};

const LAUGH_BIG: SpeakClip = {
  name: "laugh.big",
  dur: 1700,
  tracks: [
    [C.lean, [[0, 0], [150, -0.03, "inOut"], [400, -0.07, "out"], [900, 0.05, "inOut"], [1400, 0.02], [1700, 0, "inOut"]]],
    [C.rootY, [[0, 0], [200, 0], ...wag(200, 1300, 6, 3, 1.5), [1500, 0, "inOut"], [1700, 0]]],
    [C.squash, [[0, 0], [200, 0], ...wag(200, 1300, 6, 0.015, 0), [1500, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [400, -0.16, "out"], [900, 0.06, "inOut"], [1300, -0.06, "sine"], [1700, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [500, 0.08, "out"], [1300, 0.05], [1700, 0, "inOut"]]],
    // hand to the belly
    [C.wFwd, [[0, 0], [400, 0.35, "out"], [1300, 0.33], [1650, 0, "inOut"], [1700, 0]]],
    [C.wElb, [[0, 0], [400, 1.5, "out"], [1300, 1.45], [1650, 0, "inOut"], [1700, 0]]],
    [C.wOut, [[0, 0], [400, -0.22, "out"], [1300, -0.2], [1650, 0, "inOut"], [1700, 0]]],
    [C.wElbIn, [[0, 0], [400, -0.6, "out"], [1300, -0.55], [1650, 0, "inOut"], [1700, 0]]],
    [C.pOut, [[0, 0], [400, 0.15, "out"], [1300, 0.12], [1700, 0, "inOut"]]],
  ],
  // "ha – ha – ha"
  mouth: [[0, 0], [150, 0.9, "out"], [300, 0.3], [450, 0.9], [600, 0.3], [750, 0.85], [900, 0.25], [1050, 0.7], [1250, 0.2], [1450, 0.5], [1700, 0]],
  lids: [[0, 0], [280, 0, "linear"], [300, 1, "linear"], [1150, 1], [1170, 0, "linear"]],
};

const LAUGH_GIGGLE: SpeakClip = {
  name: "laugh.giggle",
  exact: true,
  dur: 1450,
  tracks: [
    // hand in front of the mouth
    // measured on speaking-buddy: the hand ends just in front of the mouth
    [C.pFwd, [[0, 0], [150, -0.06, "inOut"], [420, 1.55, "out"], [1100, 1.52], [1400, 0, "inOut"], [1450, 0]]],
    [C.pElb, [[0, 0], [420, 0.75, "out"], [1100, 0.73], [1400, 0, "inOut"], [1450, 0]]],
    [C.pOut, [[0, 0], [210, 0, "inOut"], [420, -0.85, "out"], [1100, -0.83], [1400, 0, "inOut"], [1450, 0]]], // the arm comes forward first, then in (no hand through the belly)
    [C.pElbIn, [[0, 0], [210, 0, "inOut"], [420, -0.55, "out"], [1100, -0.53], [1400, 0, "inOut"], [1450, 0]]],
    [C.rootY, [[0, 0], [300, 0], ...wag(300, 1100, 5, 2, 1), [1300, 0, "inOut"], [1450, 0]]],
    [C.headPitch, [[0, 0], [420, 0.08, "out"], [1100, 0.06], [1450, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [420, 0.1, "out"], [1100, 0.09], [1450, 0, "inOut"]]],
    [C.twist, [[0, 0], [420, 0.08, "out"], [1100, 0.07], [1450, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [300, 0.5, "out"], [450, 0.15], [600, 0.5], [750, 0.15], [900, 0.45], [1100, 0]],
  lids: [[0, 0], [330, 0, "linear"], [350, 1, "linear"], [950, 1], [970, 0, "linear"]],
};

// Hand to the chin. On a front view the hinged arm needs the forearm turned in (pElbIn) to reach the chin.
const THINK_CHIN: SpeakClip = {
  name: "think.chin",
  exact: true,
  dur: 2300,
  holdAt: 1300,
  tracks: [
    // measured on speaking-buddy: the knuckles end under the chin
    [C.pFwd, [[0, 0], [150, -0.08, "inOut"], [560, 1.05, "out"], [1850, 1.03], [2200, -0.03, "inOut"], [2300, 0, "out"]]],
    [C.pElb, [[0, 0], [150, 0.1], [560, 1.05, "out"], [1300, 0.97, "sine"], [1500, 1.08, "sine"], [1850, 1.03], [2200, 0, "inOut"], [2300, 0]]],
    [C.pOut, [[0, 0], [280, 0, "inOut"], [560, -0.9, "out"], [1850, -0.88], [2200, 0, "inOut"], [2300, 0]]], // the arm comes forward first, then in (no hand through the belly)
    [C.pElbIn, [[0, 0], [280, 0, "inOut"], [560, -0.75, "out"], [1850, -0.73], [2200, 0, "inOut"], [2300, 0]]],
    [C.headPitch, [[0, 0], [600, -0.13, "inOut"], [1850, -0.12], [2300, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [600, 0.09, "inOut"], [1850, 0.1], [2300, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [600, 0.14, "inOut"], [1200, 0.08, "sine"], [1850, 0.16, "sine"], [2300, 0, "inOut"]]],
    [C.lean, [[0, 0], [600, -0.02, "inOut"], [1850, -0.02], [2300, 0, "inOut"]]],
  ],
};

const THINK_SCRATCH: SpeakClip = {
  name: "think.scratch",
  dur: 2000,
  holdAt: 1600,
  tracks: [
    // hand to the back of the head, a few scratches
    [C.pOut, [[0, 0], [150, -0.05, "inOut"], [520, 1.85, "out"], [1600, 1.8], [1900, 0, "inOut"], [2000, 0]]],
    [C.pElbIn, [[0, 0], [520, 1.9, "out"], ...wag(600, 1300, 6, 0.12, 1.9), [1600, 1.85], [1900, 0, "inOut"], [2000, 0]]],
    [C.pFwd, [[0, 0], [520, 0.3, "out"], [1600, 0.28], [2000, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [600, 0.12, "inOut"], [1600, 0.12], [2000, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [600, -0.08, "inOut"], [1600, -0.06], [2000, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [600, -0.1, "inOut"], [1300, -0.05, "sine"], [1600, -0.1], [2000, 0, "inOut"]]],
  ],
};

// "now you": both palms open toward the learner (the scripts asked for an open palm, never a finger; the owner's
// sample points with the index finger, so point_to_you.index is the first variant now and these two stay as options)
const POINT_YOU: SpeakClip = {
  name: "point_to_you.both_palms",
  dur: 1500,
  tracks: [
    [C.pFwd, [[0, 0], [150, -0.06, "inOut"], [450, 0.7, "out"], [1100, 0.68], [1400, 0, "inOut"], [1500, 0]]],
    [C.pElb, [[0, 0], [450, 0.75, "out"], [1100, 0.7], [1400, 0, "inOut"], [1500, 0]]],
    [C.pElbIn, [[0, 0], [450, -0.25, "out"], [1100, -0.22], [1400, 0, "inOut"], [1500, 0]]],
    [C.wFwd, [[0, 0], [180, -0.06, "inOut"], [480, 0.7, "out"], [1100, 0.68], [1420, 0, "inOut"], [1500, 0]]],
    [C.wElb, [[0, 0], [480, 0.75, "out"], [1100, 0.7], [1420, 0, "inOut"], [1500, 0]]],
    [C.wElbIn, [[0, 0], [480, -0.25, "out"], [1100, -0.22], [1420, 0, "inOut"], [1500, 0]]],
    [C.headPitch, [[0, 0], [450, 0.08, "out"], [650, -0.02, "inOut"], [1500, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [450, 0.08, "out"], [1100, 0.07], [1500, 0, "inOut"]]],
    [C.lean, [[0, 0], [450, 0.06, "out"], [1100, 0.05], [1500, 0, "inOut"]]],
  ],
};

const POINT_PALM: SpeakClip = {
  name: "point_to_you.palm",
  dur: 1500,
  tracks: [
    // "your turn": an open hand offered to the learner
    [C.pFwd, [[0, 0], [150, -0.06, "inOut"], [450, 0.85, "out"], [1100, 0.82], [1400, 0, "inOut"], [1500, 0]]],
    [C.pElb, [[0, 0], [450, 0.55, "out"], [1100, 0.5], [1400, 0, "inOut"], [1500, 0]]],
    [C.pOut, [[0, 0], [450, 0.12, "out"], [1100, 0.1], [1500, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [450, -0.3, "out"], [1100, -0.28], [1500, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [450, 0.12, "out"], [1100, 0.1], [1500, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [450, 0.06, "out"], [650, -0.02, "inOut"], [1500, 0, "inOut"]]],
    [C.lean, [[0, 0], [450, 0.06, "out"], [1100, 0.05], [1500, 0, "inOut"]]],
  ],
};

const FIST_PUMP: SpeakClip = {
  name: "celebrate.pump",
  dur: 1450,
  tracks: [
    [C.pOut, [[0, 0], [140, -0.06, "inOut"], [320, 2.2, "out"], [1100, 2.15], [1380, 0, "inOut"], [1450, 0]]],
    [C.pElbIn, [[0, 0], [320, 1.4, "out"], [480, 0.85, "inOut"], [640, 1.3, "inOut"], [800, 0.85, "inOut"], [960, 1.3, "inOut"], [1100, 1.3], [1230, 0.35, "inOut"], [1380, 0, "inOut"], [1450, 0]]],
    [C.rootY, [[0, 0], [140, -5, "inOut"], [320, 6, "out"], [480, 0, "inOut"], [640, 6, "inOut"], [800, 0, "inOut"], [960, 5, "inOut"], [1200, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [320, -0.1, "out"], [1100, -0.06], [1450, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [320, 0.06, "out"], [1100, 0.05], [1450, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [250, 0.85, "out"], [700, 0.75], [1000, 0.3], [1200, 0]],
};

const FACEPALM: SpeakClip = {
  name: "oops.facepalm",
  exact: true,
  dur: 1700,
  tracks: [
    // measured on speaking-buddy: the hand ends over the eyes / cheek, the head drops into it
    [C.pFwd, [[0, 0], [150, -0.06, "inOut"], [450, 1.67, "out"], [1300, 1.64], [1600, 0, "inOut"], [1700, 0]]],
    [C.pElb, [[0, 0], [450, 0.87, "out"], [1300, 0.85], [1600, 0, "inOut"], [1700, 0]]],
    [C.pOut, [[0, 0], [220, 0, "inOut"], [450, -0.67, "out"], [1300, -0.65], [1600, 0, "inOut"], [1700, 0]]], // the arm comes forward first, then in (no hand through the belly)
    [C.pElbIn, [[0, 0], [220, 0, "inOut"], [450, -0.52, "out"], [1300, -0.5], [1600, 0, "inOut"], [1700, 0]]],
    [C.headPitch, [[0, 0], [300, -0.04, "inOut"], [520, 0.2, "out"], [1300, 0.18], [1700, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [550, 0, "inOut"], ...wag(550, 1200, 4, 0.1, 0, 0.8), [1300, 0], [1700, 0]]],
    [C.lean, [[0, 0], [500, 0.04, "out"], [1300, 0.04], [1700, 0, "inOut"]]],
    [C.rootY, [[0, 0], [500, -4, "out"], [1300, -3], [1700, 0, "inOut"]]],
  ],
  lids: [[0, 0], [430, 0, "linear"], [450, 1, "linear"], [1250, 1], [1270, 0, "linear"]],
};

const WINCE: SpeakClip = {
  name: "oops.wince",
  dur: 1250,
  tracks: [
    [C.squash, [[0, 0], [180, -0.03, "out"], [800, -0.025], [1250, 0, "inOut"]]],
    [C.lean, [[0, 0], [180, -0.04, "out"], [800, -0.035], [1250, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [180, -0.06, "out"], [800, -0.04], [1250, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [180, 0.22, "out"], [800, 0.18], [1250, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [180, 0.12, "out"], [800, 0.1], [1250, 0, "inOut"]]],
    // both hands come up in front of the chest: "eek"
    [C.pFwd, [[0, 0], [200, 0.35, "out"], [800, 0.33], [1200, 0, "inOut"], [1250, 0]]],
    [C.pElb, [[0, 0], [200, 1.3, "out"], [800, 1.25], [1200, 0, "inOut"], [1250, 0]]],
    [C.pOut, [[0, 0], [200, -0.15, "out"], [800, -0.14], [1200, 0, "inOut"], [1250, 0]]],
    [C.pElbIn, [[0, 0], [200, -0.45, "out"], [800, -0.42], [1200, 0, "inOut"], [1250, 0]]],
    [C.wFwd, [[0, 0], [230, 0.35, "out"], [800, 0.33], [1220, 0, "inOut"], [1250, 0]]],
    [C.wElb, [[0, 0], [230, 1.3, "out"], [800, 1.25], [1220, 0, "inOut"], [1250, 0]]],
    [C.wOut, [[0, 0], [230, -0.15, "out"], [800, -0.14], [1220, 0, "inOut"], [1250, 0]]],
    [C.wElbIn, [[0, 0], [230, -0.45, "out"], [800, -0.42], [1220, 0, "inOut"], [1250, 0]]],
  ],
  mouth: [[0, 0], [150, 0.4, "out"], [600, 0.35], [800, 0]],
  lids: [[0, 0], [150, 0, "linear"], [170, 1, "linear"], [650, 1], [670, 0, "linear"]],
};

// Three claps at chest height. Measured on speaking-buddy (v2: the palm is 38 px thick): each clap stops with the
// knuckles ≈ 40 px apart (palms just touching, no overlap), "out" ≈ 140 px. The first two claps are quick, so their
// "in" is over-aimed (the springs round them off); the last one has time to arrive and is aimed true.
const clapKeys = (inV: number, outV: number, lastIn = inV): Key[] => [
  [0, 0], [220, outV, "out"], [340, inV, "in"], [470, outV, "out"], [590, inV, "in"], [720, outV, "out"], [840, lastIn, "in"],
  [1050, outV, "inOut"], [1300, 0, "inOut"], [1350, 0],
];
const CLAP: SpeakClip = {
  name: "clap.three",
  exact: true,
  dur: 1350,
  mirror: false,
  tracks: [
    [C.pFwd, clapKeys(0.83, 0.5)],
    [C.wFwd, clapKeys(0.83, 0.5)],
    [C.pOut, clapKeys(-1.21, -0.45, -0.83)],
    [C.wOut, clapKeys(-1.21, -0.45, -0.83)],
    [C.pElb, clapKeys(0.58, 1.17)],
    [C.wElb, clapKeys(0.58, 1.17)],
    [C.pElbIn, clapKeys(-0.4, -0.6)],
    [C.wElbIn, clapKeys(-0.4, -0.6)],
    [C.headPitch, [[0, 0], [340, 0.05], [590, 0.0, "sine"], [840, 0.05, "sine"], [1350, 0, "inOut"]]],
    [C.rootY, [[0, 0], [340, 2], [470, 0], [590, 2], [720, 0], [840, 2], [1100, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [250, 0.45, "out"], [900, 0.4], [1150, 0]],
};

const CLAP_HIGH: SpeakClip = {
  ...CLAP,
  name: "clap.high",
  // the same claps a little higher, in front of the face
  tracks: CLAP.tracks.map(([ch, keys]) => [ch, ch === C.pFwd || ch === C.wFwd ? keys.map(([t, v, e]) => [t, v * 1.25, e] as Key) : keys] as const),
};

/** the cup_ear arm pose (measured on the v3 rig with the shoulder lift: the cupped hand just behind the ear) */
const CUP = { out: 1.68, elb: 2.55, elbIn: 0.38, fwd: 0.05 };

const CUP_EAR: SpeakClip = {
  name: "cup_ear.lean",
  exact: true,
  dur: 1800,
  tracks: [
    // hand up beside the ear, leans in, ear turned to the learner
    // measured on speaking-buddy: the cupped hand ends just behind the ear
    [C.pOut, [[0, 0], [150, -0.05, "inOut"], [450, 1.68, "out"], [1400, 1.65], [1700, 0, "inOut"], [1800, 0]]],
    [C.pElb, [[0, 0], [450, 2.55, "out"], [1400, 2.5], [1700, 0, "inOut"], [1800, 0]]],
    [C.pElbIn, [[0, 0], [450, 0.38, "out"], [1400, 0.37], [1700, 0, "inOut"], [1800, 0]]],
    [C.pFwd, [[0, 0], [450, 0.05, "out"], [1400, 0.05], [1800, 0, "inOut"]]],
    [C.lean, [[0, 0], [500, 0.08, "out"], [1400, 0.07], [1800, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [500, -0.28, "out"], [1400, -0.25], [1800, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [500, 0.08, "out"], [1400, 0.07], [1800, 0, "inOut"]]],
  ],
};

const CUP_EAR_QUICK: SpeakClip = {
  ...CUP_EAR,
  name: "cup_ear.quick",
  dur: 1400,
  tracks: CUP_EAR.tracks.map(([ch, keys]) => [ch, keys.map(([t, v, e]) => [t <= 450 ? t : Math.round(450 + (t - 450) * (950 / 1350)), v, e] as Key)] as const),
};

// right hand on the heart (the character's right arm is the shW side), small bow: the Uzbek greeting gesture
const HAND_ON_HEART: SpeakClip = {
  name: "hand_on_heart.bow",
  exact: true,
  dur: 1700,
  mirror: false,
  tracks: [
    // measured on speaking-buddy: the right hand ends flat on the chest, on his heart side of the centre
    [C.wFwd, [[0, 0], [150, -0.05, "inOut"], [450, 0.95, "out"], [1350, 0.93], [1650, 0, "inOut"], [1700, 0]]],
    [C.wElb, [[0, 0], [450, 0.3, "out"], [1350, 0.3], [1650, 0, "inOut"], [1700, 0]]],
    [C.wOut, [[0, 0], [220, 0, "inOut"], [450, -0.7, "out"], [1350, -0.69], [1650, 0, "inOut"], [1700, 0]]], // the arm comes forward first, then in (no hand through the belly)
    [C.wElbIn, [[0, 0], [220, 0, "inOut"], [450, -0.98, "out"], [1350, -0.96], [1650, 0, "inOut"], [1700, 0]]],
    [C.headPitch, [[0, 0], [450, 0.02], [750, 0.18, "inOut"], [1100, 0.12, "inOut"], [1500, 0, "inOut"], [1700, 0]]],
    [C.lean, [[0, 0], [450, 0.01], [750, 0.07, "inOut"], [1100, 0.05, "inOut"], [1500, 0, "inOut"], [1700, 0]]],
  ],
};

const HAND_ON_HEART_SMILE: SpeakClip = {
  ...HAND_ON_HEART,
  name: "hand_on_heart.nod",
  dur: 1500,
  tracks: HAND_ON_HEART.tracks.map(([ch, keys]) =>
    [ch, ch === C.headPitch ? ([[0, 0], [450, 0.02], [650, 0.12, "inOut"], [850, 0.02, "inOut"], [1050, 0.1, "inOut"], [1500, 0, "inOut"]] as Key[]) : keys.map(([t, v, e]) => [Math.round(t * (1500 / 1700)), v, e] as Key)] as const,
  ),
};

// pretend phone at the ear; held while a phone role-play line lasts
const PHONE: SpeakClip = {
  name: "phone_call.ear",
  exact: true,
  dur: 1500,
  holdAt: 600,
  tracks: [
    // measured on speaking-buddy: the hand ends at the ear
    [C.pFwd, [[0, 0], [150, -0.05, "inOut"], [500, 0.2, "out"], [600, 0.2], [1200, 0.2], [1450, 0, "inOut"], [1500, 0]]],
    [C.pElb, [[0, 0], [500, 2.5, "out"], [600, 2.5], [1200, 2.45], [1450, 0, "inOut"], [1500, 0]]],
    [C.pOut, [[0, 0], [500, 1.6, "out"], [600, 1.6], [1200, 1.57], [1500, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [500, 0.3, "out"], [600, 0.3], [1200, 0.29], [1450, 0, "inOut"], [1500, 0]]],
    [C.headRoll, [[0, 0], [500, 0.13, "out"], [600, 0.13], [1200, 0.12], [1500, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [500, 0.08, "out"], [600, 0.08], [1200, 0.06], [1500, 0, "inOut"]]],
  ],
};

const PHONE_LEAN: SpeakClip = {
  ...PHONE,
  name: "phone_call.lean",
  tracks: [...PHONE.tracks, [C.lean, [[0, 0], [500, -0.03, "out"], [600, -0.03], [1200, -0.03], [1500, 0, "inOut"]]], [C.twist, [[0, 0], [500, 0.08, "out"], [600, 0.08], [1200, 0.07], [1500, 0, "inOut"]]]],
};

// "over there": arm out to the side, looks there, then back to the learner
const POINT_AWAY: SpeakClip = {
  name: "point_away.side",
  dur: 1900,
  tracks: [
    [C.pOut, [[0, 0], [150, -0.06, "inOut"], [450, 1.45, "out"], [1350, 1.42], [1750, 0, "inOut"], [1900, 0]]],
    [C.pFwd, [[0, 0], [450, 0.4, "out"], [1350, 0.38], [1800, 0, "inOut"]]],
    [C.pElb, [[0, 0], [150, 0.3], [450, 0.08, "out"], [1350, 0.1], [1800, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [400, 0.45, "out"], [1100, 0.42], [1400, 0.05, "inOut"], [1900, 0, "inOut"]]],
    [C.twist, [[0, 0], [450, 0.12, "out"], [1300, 0.1], [1900, 0, "inOut"]]],
  ],
};

const POINT_AHEAD: SpeakClip = {
  name: "point_away.ahead",
  dur: 1800,
  tracks: [
    // "go straight": arm forward and a bit out, looks past the learner's shoulder
    [C.pFwd, [[0, 0], [150, -0.08, "inOut"], [450, 1.35, "out"], [1300, 1.32], [1700, 0, "inOut"], [1800, 0]]],
    [C.pOut, [[0, 0], [450, 0.45, "out"], [1300, 0.43], [1800, 0, "inOut"]]],
    [C.pElb, [[0, 0], [150, 0.3], [450, 0.06, "out"], [1300, 0.08], [1800, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [400, 0.3, "out"], [1050, 0.28], [1350, 0, "inOut"], [1800, 0]]],
    [C.lean, [[0, 0], [450, 0.03, "out"], [1300, 0.03], [1800, 0, "inOut"]]],
  ],
};


// ── v3: the owner's sample (docs/characters/english-teacher-refs/sample.mp4) ─────────────────────────
// Folded arms → wave → (open hand) → points at you → hand to the ear, leaning in → laugh → thumbs up. Authored on
// the boy's own skeleton (86 / 88 px arms); the arm values were found by a search on the real bones (see the
// model-v3 report). Keys arrive with "out" and leave with "inOut"; the driver adds the overlap (chest after waist,
// head after neck), the wrist drag and the shoulder lift, so a key's stop is never a dead stop.

// arms folded across the chest, right forearm on top, chin up, a smug blink. Holdable: he stays folded while
// he listens / waits (released by releaseCue()).
const FOLD_ARMS: SpeakClip = {
  name: "fold_arms.cool",
  exact: true,
  mirror: false,
  dur: 2600,
  holdAt: 1300,
  tracks: [
    // the hands come up in front first, then the forearms cross (no hand through the belly)
    [C.pFwd, [[0, 0], [320, 0.55, "out"], [620, 0.65, "inOut"], [1900, 0.65], [2450, 0, "inOut"], [2600, 0]]],
    [C.pElb, [[0, 0], [320, 1.25, "out"], [620, 0.65, "inOut"], [1900, 0.65], [2150, 1.1, "inOut"], [2450, 0, "inOut"], [2600, 0]]],
    [C.pOut, [[0, 0], [320, -0.15, "out"], [620, -0.6, "inOut"], [1900, -0.6], [2450, 0, "inOut"], [2600, 0]]],
    [C.pElbIn, [[0, 0], [320, -0.45, "out"], [620, -1.0, "inOut"], [1900, -1.0], [2450, 0, "inOut"], [2600, 0]]],
    [C.wFwd, [[0, 0], [80, 0], [400, 0.75, "out"], [700, 0.9, "inOut"], [1850, 0.9], [2400, 0, "inOut"], [2600, 0]]],
    [C.wElb, [[0, 0], [80, 0], [400, 1.3, "out"], [700, 0.6, "inOut"], [1850, 0.6], [2100, 1.1, "inOut"], [2400, 0, "inOut"], [2600, 0]]],
    [C.wOut, [[0, 0], [80, 0], [400, -0.12, "out"], [700, -0.55, "inOut"], [1850, -0.55], [2400, 0, "inOut"], [2600, 0]]],
    [C.wElbIn, [[0, 0], [80, 0], [400, -0.45, "out"], [700, -1.0, "inOut"], [1850, -1.0], [2400, 0, "inOut"], [2600, 0]]],
    [C.lean, [[0, 0], [700, -0.04, "inOut"], [1900, -0.035], [2500, 0, "inOut"]]],
    [C.roll, [[0, 0], [700, 0.03, "inOut"], [1900, 0.03], [2500, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [750, 0.11, "out"], [1900, 0.1], [2500, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [750, -0.05, "out"], [1900, -0.04], [2500, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [750, 0.06, "out"], [1900, 0.05], [2500, 0, "inOut"]]],
    [C.legLOut, [[0, 0], [600, 0.04, "inOut"], [1900, 0.04], [2500, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [600, 0], [800, 0.2, "out"], [1100, 0]],
  lids: [[0, 0], [700, 0, "linear"], [720, 1, "linear"], [1050, 1], [1070, 0, "linear"]],
  hands: { p: "relaxed", w: "relaxed" },
  palm: { p: "down", w: "down" },
};

// "hi!": the arm swings up and out, the forearm wags from the elbow while the wrist flaps behind it (three
// waves), the head tilts toward the hand; then the hand drops to an open palm, offered ("so…").
const WAVE_HELLO: SpeakClip = {
  name: "wave.hello",
  dur: 2700,
  tracks: [
    [C.pOut, [[0, 0], [120, -0.05, "inOut"], [420, 1.3, "out"], [1450, 1.26], [1850, 0.38, "inOut"], [2300, 0.36], [2650, 0, "inOut"], [2700, 0]]],
    [C.pElbIn, [[0, 0], [420, 1.3, "out"], ...wag(420, 1380, 3, 0.26, 1.3, 0.85), [1450, 1.3], [1850, 0.25, "inOut"], [2300, 0.22], [2650, 0, "inOut"], [2700, 0]]],
    [C.pFwd, [[0, 0], [420, 0.32, "out"], [1450, 0.3], [1850, 0.38, "inOut"], [2300, 0.36], [2700, 0, "inOut"]]],
    [C.pElb, [[0, 0], [420, 0.15, "out"], [1450, 0.15], [1850, 1.1, "inOut"], [2300, 1.05], [2650, 0, "inOut"], [2700, 0]]],
    [C.headRoll, [[0, 0], [420, 0.12, "out"], [1400, 0.1], [1850, 0.04, "inOut"], [2700, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [300, -0.07, "out"], [650, 0.03, "inOut"], [1850, 0.05], [2700, 0, "inOut"]]],
    [C.roll, [[0, 0], [420, -0.035, "out"], [1400, -0.03], [1900, 0, "inOut"]]],
    [C.lean, [[0, 0], [1600, 0], [1950, 0.04, "inOut"], [2400, 0.03], [2700, 0, "inOut"]]],
  ],
  wrist: { p: [[0, 0], [420, -0.1, "out"], ...wag(500, 1420, 3, 0.32, 0, 0.85), [1450, 0], [2700, 0]] },
  mouth: [[0, 0], [250, 0.55, "out"], [600, 0.3], [900, 0]],
  hands: { p: "wave" },
  palm: { p: "forward" },
};

// "you!": the index finger points straight at the learner, a small push on "you", the body leans in and turns
// toward the pointing arm, the head tilts. (The sample's move; the open-palm "your turn" is the other variant.)
const POINT_YOU_INDEX: SpeakClip = {
  name: "point_to_you.index",
  dur: 1800,
  tracks: [
    [C.pFwd, [[0, 0], [150, -0.06, "inOut"], [430, 1.0, "out"], [560, 1.1, "out"], [720, 0.98, "inOut"], [1350, 0.96], [1700, 0, "inOut"], [1800, 0]]],
    [C.pElb, [[0, 0], [430, 0.75, "out"], [560, 0.5, "out"], [720, 0.7, "inOut"], [1350, 0.68], [1700, 0, "inOut"], [1800, 0]]],
    // a little out to his side and aimed back in at the learner, so the finger reads in profile (straight at the
    // camera it foreshortens into a fist)
    [C.pOut, [[0, 0], [430, 0.22, "out"], [1350, 0.2], [1800, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [430, 0.1, "out"], [1350, 0.09], [1800, 0, "inOut"]]],
    [C.lean, [[0, 0], [480, 0.08, "out"], [1350, 0.07], [1800, 0, "inOut"]]],
    [C.twist, [[0, 0], [480, -0.12, "out"], [1350, -0.1], [1800, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [480, 0.1, "out"], [1350, 0.09], [1800, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [430, 0.02], [560, 0.09, "out"], [760, 0, "inOut"], [1800, 0, "inOut"]]],
  ],
  wrist: { p: [[0, 0], [430, 0.08, "out"], [560, -0.12, "out"], [760, 0.02, "inOut"], [1800, 0]] },
  mouth: [[0, 0], [480, 0], [600, 0.5, "out"], [850, 0]],
  hands: { p: "point" },
  palm: { p: "in" },
};

// hand cupped behind the ear, the ear turned to the learner, a real lean in ("I can't hear you!"). Holdable.
const CUP_EAR_LEAN_IN: SpeakClip = {
  name: "cup_ear.lean_in",
  exact: true,
  dur: 2300,
  holdAt: 1400,
  tracks: [
    [C.pOut, [[0, 0], [150, -0.05, "inOut"], [480, CUP.out, "out"], [1800, CUP.out - 0.02], [2200, 0, "inOut"], [2300, 0]]],
    [C.pElb, [[0, 0], [480, CUP.elb, "out"], [1800, CUP.elb - 0.04], [2200, 0, "inOut"], [2300, 0]]],
    [C.pElbIn, [[0, 0], [480, CUP.elbIn, "out"], [1800, CUP.elbIn], [2200, 0, "inOut"], [2300, 0]]],
    [C.pFwd, [[0, 0], [480, CUP.fwd, "out"], [1800, CUP.fwd], [2300, 0, "inOut"]]],
    // the lean comes after the hand (overlap), and the hips stay
    [C.lean, [[0, 0], [300, 0], [800, 0.15, "out"], [1800, 0.14], [2300, 0, "inOut"]]],
    [C.twist, [[0, 0], [300, 0], [800, 0.1, "out"], [1800, 0.09], [2300, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [550, -0.28, "out"], [1800, -0.26], [2300, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [550, 0.14, "out"], [1800, 0.13], [2300, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [800, 0.06, "out"], [1800, 0.05], [2300, 0, "inOut"]]],
    [C.rootY, [[0, 0], [400, 0], [800, -6, "out"], [1800, -6], [2300, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [700, 0], [850, 0.35, "out"], [1100, 0.1]],
  hands: { p: "cupped" },
  palm: { p: "forward" },
};

// a big laugh: head thrown back and to the side, eyes shut, the shoulders bounce ("ha-ha-ha"), a hand comes
// forward toward the learner as if to say "you're funny"
const LAUGH_HEARTY: SpeakClip = {
  name: "laugh.hearty",
  dur: 1900,
  tracks: [
    [C.lean, [[0, 0], [150, 0.03, "inOut"], [420, -0.08, "out"], [1100, 0.06, "inOut"], [1500, 0.03], [1900, 0, "inOut"]]],
    [C.squash, [[0, 0], [200, 0], ...wag(200, 1350, 7, 0.035, 0, 0.85), [1500, 0, "inOut"]]],
    [C.rootY, [[0, 0], [200, 0], ...wag(200, 1350, 7, 2.5, 1, 0.85), [1500, 0, "inOut"], [1900, 0]]],
    [C.headPitch, [[0, 0], [420, -0.24, "out"], [1000, -0.18], [1300, 0.06, "inOut"], [1900, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [420, 0.15, "out"], [1300, 0.1], [1900, 0, "inOut"]]],
    [C.twist, [[0, 0], [500, 0.06, "out"], [1300, 0.05], [1900, 0, "inOut"]]],
    [C.pFwd, [[0, 0], [500, 0.55, "out"], [1350, 0.52], [1800, 0, "inOut"], [1900, 0]]],
    [C.pElb, [[0, 0], [500, 1.05, "out"], [1350, 1.0], [1800, 0, "inOut"], [1900, 0]]],
    [C.pOut, [[0, 0], [500, 0.1, "out"], [1350, 0.08], [1800, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [500, -0.2, "out"], [1350, -0.18], [1800, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [150, 0.95, "out"], [300, 0.35], [450, 0.95], [600, 0.35], [750, 0.9], [900, 0.3], [1050, 0.8], [1250, 0.25], [1450, 0.55], [1700, 0]],
  lids: [[0, 0], [250, 0, "linear"], [270, 1, "linear"], [1250, 1], [1270, 0, "linear"]],
  wrist: { p: [[0, 0], [500, -0.15, "out"], [1350, -0.12], [1900, 0, "inOut"]] },
  hands: { p: "present" },
  palm: { p: "offer" },
};

// thumbs up in front of the chest, pushed a little toward the learner, a lean in and a grin ("great job!")
const THUMBS_UP_PUSH: SpeakClip = {
  name: "thumbs_up.push",
  dur: 1900,
  tracks: [
    [C.pFwd, [[0, 0], [150, -0.05, "inOut"], [420, 0.95, "out"], [560, 1.05, "out"], [760, 0.95, "inOut"], [1450, 0.93], [1800, 0, "inOut"], [1900, 0]]],
    [C.pElb, [[0, 0], [420, 1.45, "out"], [560, 1.25, "out"], [760, 1.42, "inOut"], [1450, 1.4], [1800, 0, "inOut"], [1900, 0]]],
    [C.pOut, [[0, 0], [420, -0.2, "out"], [1450, -0.18], [1800, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [420, -0.5, "out"], [1450, -0.48], [1800, 0, "inOut"]]],
    [C.lean, [[0, 0], [480, 0.09, "out"], [1450, 0.08], [1900, 0, "inOut"]]],
    [C.twist, [[0, 0], [480, -0.08, "out"], [1450, -0.07], [1900, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [480, 0.1, "out"], [1450, 0.09], [1900, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [420, 0], [560, 0.08, "out"], [780, -0.02, "inOut"], [1900, 0, "inOut"]]],
  ],
  wrist: { p: [[0, 0], [420, -0.1, "out"], [560, 0.12, "out"], [780, 0, "inOut"], [1900, 0]] },
  mouth: [[0, 0], [350, 0.7, "out"], [800, 0.55], [1300, 0.2], [1600, 0]],
  hands: { p: "thumbs_up" },
  palm: { p: "in" },
};

const YEAH: Key[] = [[0, 0], [400, 0.85, "out"], [1000, 0.7], [1400, 0.2], [1700, 0]];


// ── board cues: he has just written a phrase and faces the learner again ────────────────────────
// The arm reach is solved by IK toward the phrase (aim), so these work wherever the phrase is; the
// channel keys add the body: a half turn, a lean, a nod. Authored for the p (left) arm; the host
// mirrors them when the phrase is on his right.
const PRESENT_OPEN: SpeakClip = {
  name: "present_board.open",
  dur: 2300,
  mirror: false,
  aimKind: "present",
  aim: [[0, 0], [150, 0], [520, 1, "inOut"], [1700, 1], [2150, 0, "inOut"], [2300, 0]],
  look: [[0, 0], [250, 1, "out"], [1050, 1], [1450, 0, "inOut"], [2300, 0]],
  turn: [[0, 0], [480, 1, "out"], [1650, 0.9], [2200, 0, "inOut"], [2300, 0]],
  tracks: [
    [C.lean, [[0, 0], [500, 0.03, "out"], [1600, 0.03], [2200, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [600, 0.07, "out"], [1600, 0.06], [2200, 0, "inOut"]]],
    [C.rootY, [[0, 0], [150, -3, "inOut"], [450, 2, "out"], [800, 0, "inOut"], [2300, 0]]],
  ],
  hands: { p: "present" },
  palm: { p: "offer" },
};

// "check this out": the far hand opens too, a little nod at the end
const PRESENT_BOTH: SpeakClip = {
  name: "present_board.both",
  dur: 2400,
  mirror: false,
  aimKind: "present",
  aim: [[0, 0], [120, 0], [500, 1, "inOut"], [1800, 1], [2250, 0, "inOut"], [2400, 0]],
  look: [[0, 0], [200, 1, "out"], [900, 1], [1300, 0, "inOut"], [2400, 0]],
  turn: [[0, 0], [450, 0.8, "out"], [1800, 0.7], [2300, 0, "inOut"], [2400, 0]],
  tracks: [
    [C.wOut, [[0, 0], [500, 0.28, "out"], [1800, 0.26], [2300, 0, "inOut"], [2400, 0]]],
    [C.wElb, [[0, 0], [500, 0.75, "out"], [1800, 0.7], [2300, 0, "inOut"], [2400, 0]]],
    [C.wFwd, [[0, 0], [500, 0.3, "out"], [1800, 0.28], [2300, 0, "inOut"], [2400, 0]]],
    [C.headPitch, [[0, 0], [1500, 0], [1700, 0.12, "inOut"], [1900, 0, "inOut"], [2400, 0]]],
    [C.lean, [[0, 0], [500, 0.025, "out"], [1800, 0.025], [2300, 0, "inOut"]]],
  ],
  hands: { p: "present", w: "present" },
  palm: { p: "offer", w: "up" },
};

// point at one word on the board (index finger), a small "tap" of the head on it
const POINT_BOARD_TAP: SpeakClip = {
  name: "point_board.tap",
  dur: 1900,
  mirror: false,
  aimKind: "point",
  aim: [[0, 0], [120, 0], [450, 1, "inOut"], [1400, 1], [1800, 0, "inOut"], [1900, 0]],
  look: [[0, 0], [200, 1, "out"], [1300, 1], [1700, 0, "inOut"], [1900, 0]],
  turn: [[0, 0], [420, 1, "out"], [1400, 0.95], [1850, 0, "inOut"], [1900, 0]],
  tracks: [
    [C.headPitch, [[0, 0], [550, 0], [700, 0.1, "inOut"], [850, 0, "inOut"], [1900, 0]]],
    [C.lean, [[0, 0], [450, 0.04, "out"], [1400, 0.04], [1850, 0, "inOut"]]],
  ],
  hands: { p: "point" },
  palm: { p: "down" },
};

// point and keep pointing while he explains the word (hold: true), then back
const POINT_BOARD_HOLD: SpeakClip = {
  name: "point_board.hold",
  dur: 2200,
  mirror: false,
  holdAt: 900,
  aimKind: "point",
  aim: [[0, 0], [100, 0], [420, 1, "inOut"], [1700, 1], [2100, 0, "inOut"], [2200, 0]],
  look: [[0, 0], [180, 1, "out"], [700, 1], [1100, 0.35, "inOut"], [1700, 0.35], [2050, 0, "inOut"], [2200, 0]],
  turn: [[0, 0], [400, 1, "out"], [1700, 0.95], [2150, 0, "inOut"], [2200, 0]],
  tracks: [[C.lean, [[0, 0], [420, 0.035, "out"], [1700, 0.035], [2150, 0, "inOut"]]]],
  hands: { p: "point" },
  palm: { p: "down" },
};

// proud little "ta-da" after a phrase: arms open low and wide, palms out, chin up, a smile
const TA_DA_OPEN: SpeakClip = {
  name: "ta_da.open",
  dur: 1500,
  tracks: [
    [C.pOut, [[0, 0], [120, -0.04, "inOut"], [380, 0.62, "out"], [1050, 0.58], [1450, 0, "inOut"], [1500, 0]]],
    [C.wOut, [[0, 0], [120, -0.04, "inOut"], [380, 0.62, "out"], [1050, 0.58], [1450, 0, "inOut"], [1500, 0]]],
    [C.pElb, [[0, 0], [380, 0.45, "out"], [1050, 0.42], [1450, 0, "inOut"]]],
    [C.wElb, [[0, 0], [380, 0.45, "out"], [1050, 0.42], [1450, 0, "inOut"]]],
    [C.pFwd, [[0, 0], [380, 0.3, "out"], [1050, 0.28], [1450, 0, "inOut"]]],
    [C.wFwd, [[0, 0], [380, 0.3, "out"], [1050, 0.28], [1450, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [380, -0.1, "out"], [1000, -0.08], [1450, 0, "inOut"]]],
    [C.headRoll, [[0, 0], [380, 0.08, "out"], [1000, 0.07], [1450, 0, "inOut"]]],
    [C.rootY, [[0, 0], [120, -4, "inOut"], [380, 5, "out"], [600, 0, "inOut"], [1500, 0]]],
    [C.lean, [[0, 0], [380, -0.03, "out"], [1000, -0.03], [1450, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [250, 0.55, "out"], [550, 0.35], [800, 0]],
  hands: { p: "open", w: "open" },
  palm: { p: "forward", w: "forward" },
};

// the cool one: brushes the chalk dust off his hands (two quick brushes), then a satisfied nod
const TA_DA_DUST: SpeakClip = {
  name: "ta_da.dust",
  exact: true,
  dur: 1700,
  mirror: false,
  tracks: [
    // measured on speaking-buddy: these values bring the two palms together in front of the belly (y ≈ 440)
    [C.pFwd, [[0, 0], [250, 0.6, "out"], [1150, 0.58], [1600, 0, "inOut"], [1700, 0]]],
    [C.wFwd, [[0, 0], [250, 0.6, "out"], [1150, 0.58], [1600, 0, "inOut"], [1700, 0]]],
    [C.pElb, [[0, 0], [250, 0.9, "out"], [1150, 0.88], [1600, 0, "inOut"]]],
    [C.wElb, [[0, 0], [250, 0.9, "out"], [1150, 0.88], [1600, 0, "inOut"]]],
    [C.pElbIn, [[0, 0], [250, -0.9, "out"], [1150, -0.88], [1600, 0, "inOut"]]],
    [C.wElbIn, [[0, 0], [250, -0.9, "out"], [1150, -0.88], [1600, 0, "inOut"]]],
    [C.pOut, [[0, 0], [250, -0.6, "out"], ...wag(250, 1050, 4, 0.1, -0.6), [1150, -0.6], [1600, 0, "inOut"]]],
    [C.wOut, [[0, 0], [250, -0.6, "out"], ...wag(250, 1050, 4, -0.1, -0.6), [1150, -0.6], [1600, 0, "inOut"]]],
    [C.headPitch, [[0, 0], [250, 0.12, "out"], [1050, 0.1], [1250, -0.06, "inOut"], [1450, 0.05, "inOut"], [1700, 0, "inOut"]]],
    [C.headYaw, [[0, 0], [1100, 0], [1300, 0.1, "out"], [1700, 0, "inOut"]]],
  ],
  mouth: [[0, 0], [1150, 0], [1300, 0.3, "out"], [1500, 0]],
  hands: { p: "open", w: "open" },
  palm: { p: "in", w: "in" },
};

/** Finger poses and palm goals of the older clips (by variant name). */
const HAND_FX: Readonly<Record<string, Partial<SpeakClip>>> = {
  "wave.casual": { hands: { p: "wave" }, palm: { p: "forward" } },
  "shrug.both": { hands: { p: "open", w: "open" }, palm: { p: "up", w: "up" } },
  "shrug.palm": { hands: { p: "open" }, palm: { p: "up" } },
  "thumbs_up.up": { hands: { p: "thumbs_up" }, palm: { p: "in" } },
  "thumbs_up.pump": { hands: { p: "thumbs_up" }, palm: { p: "in" } },
  "laugh.big": { hands: { w: "open" }, palm: { w: "self" } },
  "laugh.giggle": { hands: { p: "cupped" }, palm: { p: "self" } },
  "think.chin": { hands: { p: "cupped" }, palm: { p: "self" } },
  "think.scratch": { hands: { p: "cupped" }, palm: { p: "self" } },
  "point_to_you.both_palms": { hands: { p: "present", w: "present" }, palm: { p: "offer", w: "offer" } },
  "point_to_you.palm": { hands: { p: "present" }, palm: { p: "offer" } },
  "celebrate.jump": { hands: { p: "fist", w: "fist" }, palm: { p: "forward", w: "forward" } },
  "celebrate.pump": { hands: { p: "fist" }, palm: { p: "in" } },
  "oops.facepalm": { hands: { p: "open" }, palm: { p: "self" } },
  "oops.wince": { hands: { p: "cupped", w: "cupped" } },
  "clap.three": { hands: { p: "open", w: "open" }, palm: { p: "in", w: "in" } },
  "clap.high": { hands: { p: "open", w: "open" }, palm: { p: "in", w: "in" } },
  "cup_ear.lean": { hands: { p: "cupped" }, palm: { p: "forward" } },
  "cup_ear.quick": { hands: { p: "cupped" }, palm: { p: "forward" } },
  "hand_on_heart.bow": { hands: { w: "open" }, palm: { w: "self" } },
  "hand_on_heart.nod": { hands: { w: "open" }, palm: { w: "self" } },
  "phone_call.ear": { hands: { p: "phone" }, palm: { p: "in" } },
  "phone_call.lean": { hands: { p: "phone" }, palm: { p: "in" } },
  "point_away.side": { hands: { p: "point" }, palm: { p: "down" } },
  "point_away.ahead": { hands: { p: "point" }, palm: { p: "down" } },
};
const fx = (c: SpeakClip): SpeakClip => (HAND_FX[c.name] ? { ...c, ...HAND_FX[c.name] } : c);

/** Every one-shot cue → its variants (at least 2). */
const RAW_CLIPS: Record<OneShotCue, readonly SpeakClip[]> = {
  wave: [WAVE_HELLO, WAVE_CASUAL],
  nod: [named("nod.double", CLIPS.nod, { mirror: false }), { ...NOD_SINGLE, mirror: false }],
  head_shake: [named("head_shake.firm", CLIPS.shake), SHAKE_GENTLE],
  shrug: [named("shrug.both", CLIPS.shrug), SHRUG_ONE],
  thumbs_up: [THUMBS_UP_PUSH, named("thumbs_up.up", CLIPS.thumbsUp)],
  laugh: [LAUGH_HEARTY, LAUGH_BIG, LAUGH_GIGGLE],
  think: [THINK_CHIN, THINK_SCRATCH],
  point_to_you: [POINT_YOU_INDEX, POINT_PALM, POINT_YOU],
  celebrate: [named("celebrate.jump", CLIPS.celebrate, { mouth: YEAH }), FIST_PUMP],
  oops: [FACEPALM, WINCE],
  clap: [CLAP, CLAP_HIGH],
  cup_ear: [CUP_EAR_LEAN_IN, CUP_EAR, CUP_EAR_QUICK],
  hand_on_heart: [HAND_ON_HEART, HAND_ON_HEART_SMILE],
  phone_call: [PHONE, PHONE_LEAN],
  point_away: [POINT_AWAY, POINT_AHEAD],
  present_board: [PRESENT_OPEN, PRESENT_BOTH],
  point_board: [POINT_BOARD_TAP, POINT_BOARD_HOLD],
  ta_da: [TA_DA_OPEN, TA_DA_DUST],
  fold_arms: [FOLD_ARMS, { ...FOLD_ARMS, name: "fold_arms.relaxed", tracks: FOLD_ARMS.tracks.filter(([ch]) => ch !== C.legLOut && ch !== C.headYaw) }],
};
export const SPEAK_CLIPS: Record<OneShotCue, readonly SpeakClip[]> = Object.fromEntries(
  Object.entries(RAW_CLIPS).map(([k, vs]) => [k, vs.map(fx)]),
) as unknown as Record<OneShotCue, readonly SpeakClip[]>;

/** Arm channels: a clip that animates one of these REPLACES the base pose there (no stacked angles). */
export const ARM_CHANNELS: readonly number[] = [C.pOut, C.pFwd, C.pElb, C.pElbIn, C.wOut, C.wFwd, C.wElb, C.wElbIn];

/** Channel pairs swapped by a mirror; channels negated by a mirror. */
export const MIRROR_SWAP: readonly (readonly [number, number])[] = [
  [C.pOut, C.wOut],
  [C.pFwd, C.wFwd],
  [C.pElb, C.wElb],
  [C.pElbIn, C.wElbIn],
  [C.legL, C.legR],
  [C.legLOut, C.legROut],
];
export const MIRROR_NEGATE: readonly number[] = [C.roll, C.twist, C.headYaw, C.headRoll];
