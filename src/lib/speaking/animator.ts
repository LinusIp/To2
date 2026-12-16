// Speaking-mode animator: a relaxed, friendly teen who talks, listens and reacts while he faces the
// learner. Pure TypeScript (no three.js), allocation-free per frame, deterministic for a seed, unit-tested
// (speaking.test.ts). It fills a pose (the board tutor's semantic channels, src/lib/tutor/gestures.ts),
// two finger poses + palm goals (hands.ts), the board-cue aim / look / turn weights, a mouth frame and an
// eyelid flag. The board writing (walk, turn, IK) is not here: ./boardFlow.ts does it and ./speakingTutor.ts
// mixes the two (the gestures fade out while he faces the board) and drives the bones (./bones.ts).
//
// Layers, bottom to top:
//  1. BASE STATE (idle | speaking | listening | thinking) writes a target pose with its own slow,
//     never-repeating motion (weight shift, glances, gesture poses). A state change snapshots the
//     blended target and crossfades to the new one over 200 ms (ease-in-out).
//  2. SPRINGS: every channel follows that target with a critically damped spring, so nothing snaps.
//  3. FAST LAYERS on top of the springs (a spring would flatten them): breathing, speech beats (hand
//     down-strokes + head bobs on stressed syllables), listening nods.
//  4. ONE-SHOT CUE (wave, nod, …): keyframed clip, faded in over 180 ms and out over 220 ms. On arm
//     channels it REPLACES the base (no stacked angles), elsewhere it adds. A new cue crossfades the
//     old one out over 200 ms.
//  5. OUTPUT FILTER: one stiff spring (k 28) over the result, so even a fast clip key or a cue
//     interrupting another starts and stops with continuous velocity.
//  6. FACE: lip-sync from the voice level (src/lib/tutor/lipsync.ts) or a clip's mouth track; blinks
//     every 2.5–5 s (slow ones while thinking) or a clip's eyelid track.
//  7. HANDS: finger poses (relaxed / explaining / thinking) followed with a spring, a clip's hand poses
//     and palm goals blended in by its weight; mirrored with the clip.
// While he faces the board (setFacing(false)) a new gesture cue is queued and plays when he turns back
// to the learner; the board cues (present_board, point_board, ta_da) are never queued.
// Reduced motion: no jumps / squash / bob, slow motion at 35 %, gestures at 60 %; lip-sync and blinks unchanged.
import { C, N_CH } from "@/lib/tutor/gestures";
import { clamp, clampDt, newRng, noise1, rand, smoothstep, springStep, type Rng } from "@/lib/tutor/math";
import { newMouth, stepMouth } from "@/lib/tutor/lipsync";
import { forceBlink, newBlink, stepBlink } from "@/lib/tutor/blink";
import { ARM_CHANNELS, MIRROR_NEGATE, MIRROR_SWAP, SPEAK_CLIPS, type SpeakClip } from "./clips";
import { BASE_CUE_STATE, BOARD_CUES, isOneShot, resolveCue, type BaseCue, type OneShotCue, type SpeakState } from "./cues";
import { HAND_N, HAND_POSES, PALM_GOALS, blendHand, type HandPoseName, type PalmGoalName } from "./hands";
import { sampleKeys } from "./sample";

export { C, N_CH };

/** What the host passes every frame. */
export interface SpeakInput {
  /** his own line is playing (audio or a fake envelope) */
  talking: boolean;
  /** 0..1 voice level of that line (drives the mouth and the speech beats) */
  amp: number;
  /** the learner's mic is open */
  listening?: boolean;
  /** waiting for the AI / thinking about an answer */
  thinking?: boolean;
  /** 0..1 level of the learner's voice while listening (more frequent nods when they talk) */
  micLevel?: number;
}

export interface SpeakingAnimatorOptions {
  seed?: number;
  reducedMotion?: boolean;
}

export const STATE_FADE_MS = 200;
export const CUE_IN_MS = 180;
export const CUE_OUT_MS = 220;
export const CUE_SWAP_MS = 200;
/** after the voice stops, stay in "speaking" this long (pauses between phrases don't drop to idle) */
export const TALK_HOLD_MS = 450;

// spring stiffness per channel (1/s)
const K = new Float32Array(N_CH).fill(9);
K[C.lean] = K[C.roll] = K[C.twist] = 7;
K[C.headPitch] = K[C.headYaw] = K[C.headRoll] = 11;
for (const ch of [C.pOut, C.pFwd, C.wOut, C.wFwd]) K[ch] = 12;
for (const ch of [C.pElb, C.pElbIn, C.wElb, C.wElbIn]) K[ch] = 10;

/** output filter stiffness (1/s): lag ≈ 2/k ≈ 70 ms */
export const K_OUT = 28;

const IS_ARM = new Uint8Array(N_CH);
for (const ch of ARM_CHANNELS) IS_ARM[ch] = 1;
const MIRROR_TO = new Int8Array(N_CH).map((_, i) => i);
for (const [a, b] of MIRROR_SWAP) {
  MIRROR_TO[a] = b;
  MIRROR_TO[b] = a;
}
const MIRROR_SIGN = new Int8Array(N_CH).fill(1);
for (const ch of MIRROR_NEGATE) MIRROR_SIGN[ch] = -1;

// ── arm poses for the base states: [channel, value] lists for the P arm side; mirrored at random ──
type ArmPose = readonly (readonly [number, number])[];
const RELAXED: ArmPose = [[C.pOut, 0.07], [C.wOut, 0.07], [C.pElb, 0.15], [C.wElb, 0.12], [C.pFwd, 0.03], [C.wFwd, 0.03]];
const REST_POSES: readonly ArmPose[] = [
  RELAXED,
  // hands loosely together in front
  [[C.pFwd, 0.32], [C.pElb, 1.05], [C.pOut, -0.28], [C.wFwd, 0.32], [C.wElb, 1.05], [C.wOut, -0.28]],
  // one hand on the hip
  [[C.pOut, 0.5], [C.pElbIn, -1.05], [C.pFwd, -0.08], [C.pElb, 0.1], [C.wOut, 0.07], [C.wElb, 0.12]],
  // hands behind the back
  [[C.pFwd, -0.25], [C.wFwd, -0.25], [C.pElb, 0.25], [C.wElb, 0.25], [C.pOut, -0.04], [C.wOut, -0.04]],
];
const TALK_POSES: readonly ArmPose[] = [
  // one hand explaining
  [[C.pFwd, 0.55], [C.pElb, 1.3], [C.pOut, 0.05], [C.pElbIn, -0.1], [C.wOut, 0.07], [C.wElb, 0.15]],
  // both hands explaining, palms up
  [[C.pFwd, 0.42], [C.pElb, 1.15], [C.pOut, 0.1], [C.pElbIn, -0.2], [C.wFwd, 0.42], [C.wElb, 1.15], [C.wOut, 0.1], [C.wElbIn, -0.2]],
  // hands open to the sides ("like, you know")
  [[C.pOut, 0.35], [C.pElbIn, 0.45], [C.pFwd, 0.25], [C.pElb, 0.55], [C.wOut, 0.35], [C.wElbIn, 0.45], [C.wFwd, 0.25], [C.wElb, 0.55]],
  // calm, hands low
  [[C.pElb, 0.4], [C.wElb, 0.35], [C.pFwd, 0.1], [C.wFwd, 0.08], [C.pOut, 0.06], [C.wOut, 0.06]],
  // one hand mid, one low
  [[C.pFwd, 0.35], [C.pElb, 0.95], [C.wElb, 0.3], [C.wOut, 0.06]],
  // one hand on the hip, the other explaining
  [[C.wOut, 0.5], [C.wElbIn, -1.05], [C.wFwd, -0.08], [C.pFwd, 0.5], [C.pElb, 1.2]],
];
// hand at the chin (forearm turned in to reach it), the other arm across the belly under the elbow
const THINK_POSE: ArmPose = [
  [C.pFwd, 1.15], [C.pElb, 1.85], [C.pOut, -0.35], [C.pElbIn, -0.95],
  [C.wFwd, 0.35], [C.wElb, 1.45], [C.wOut, -0.22], [C.wElbIn, -0.6],
];

interface Slot {
  clip: SpeakClip | null;
  cue: OneShotCue | null;
  t0: number;
  /** >1 = slower */
  timeScale: number;
  amp: number;
  mirror: boolean;
  /** when it started fading out (-1 = not fading) */
  outT0: number;
  /** stopped at clip.holdAt until releaseCue() */
  held: boolean;
}
const newSlot = (): Slot => ({ clip: null, cue: null, t0: 0, timeScale: 1, amp: 1, mirror: false, outT0: -1, held: false });

export interface PlayCueOptions {
  /** keep a holdable cue (think, phone_call, point_board) in its key pose until releaseCue() */
  hold?: boolean;
  /** play it on the other arm (board cues: the host mirrors when the phrase is on his right) */
  mirror?: boolean;
}

/** hand spring stiffness (1/s) */
const K_HAND = 14;

/** clip time (ms) of a slot now: frozen at holdAt while held */
const clipTime = (s: Slot, t: number) => {
  const e = (t - s.t0) / s.timeScale;
  return s.held && s.clip?.holdAt !== undefined ? Math.min(e, s.clip.holdAt) : e;
};

export class SpeakingAnimator {
  /** current base state */
  state: SpeakState = "idle";
  /** a state set by setState() / a base cue; null = follow the input */
  forced: SpeakState | null = null;
  /** `forced` came from a base cue: the next cue or releaseCue() clears it */
  private forcedByCue = false;
  reducedMotion: boolean;
  /** playback speed (dev slider) */
  speed = 1;

  /** OUTPUT: pose channels (src/lib/tutor/gestures.ts C), mouth frame (−1 rest, 0..3) and eyelids */
  readonly pose = new Float32Array(N_CH);
  /** the pose before the output filter */
  private raw = new Float32Array(N_CH);
  private outVel = new Float32Array(N_CH);
  mouth = -1;
  lids = false;
  /** OUTPUT: finger poses of the p (left) and w (right) hand (hands.ts layout) */
  readonly handP = new Float32Array(HAND_N);
  readonly handW = new Float32Array(HAND_N);
  /** OUTPUT: palm goals [out, up, fwd, weight] */
  readonly palmP = new Float32Array(4);
  readonly palmW = new Float32Array(4);
  /** OUTPUT: wrist flex of the p / w hand (rad, + = toward the palm) from a clip's wrist track, smoothed (v3 rig) */
  wristP = 0;
  wristW = 0;
  private wristRawP = 0;
  private wristRawW = 0;
  private wristVel = new Float32Array(2);
  private wristOut = new Float32Array(2);
  /** OUTPUT (board cues): reach toward the aim target 0..1, with which arm (1 = p / left, −1 = w / right) and how */
  aimW = 0;
  aimSide: 1 | -1 = 1;
  aimKind: "present" | "point" = "present";
  /** OUTPUT (board cues): look at the aim target 0..1; half-turn toward it 0..1 */
  lookW = 0;
  turnW = 0;

  private palmRawP = new Float32Array(4);
  private palmRawW = new Float32Array(4);
  private handBaseP = new Float32Array(HAND_N);
  private handBaseW = new Float32Array(HAND_N);
  private handTgtP = new Float32Array(HAND_N);
  private handTgtW = new Float32Array(HAND_N);
  private facing = true;
  private queued: { name: string; opts?: PlayCueOptions } | null = null;

  private t = 0;
  private rng: Rng;
  private seed: number;
  private st = new Float32Array(N_CH);
  private prev = new Float32Array(N_CH);
  private tgt = new Float32Array(N_CH);
  private cur = new Float32Array(N_CH);
  private vel = new Float32Array(N_CH);
  private fadeT0 = -1e9;
  private lastTalkAt = -1e9;

  // base-state choices (re-rolled over time)
  private restPose = 0;
  private restMirror = false;
  private restUntil = 0;
  private talkPose = 0;
  private talkMirror = false;
  private talkJitter = new Float32Array(N_CH).fill(1);
  private talkUntil = 0;
  private talkPoseActive = new Uint8Array(2); // [P arm busy, W arm busy] in the current talk pose
  private glanceAt = 0;
  private glanceUntil = 0;
  private glanceYaw = 0;
  private glancePitch = 0;
  private tiltSide = 1;
  private tiltUntil = 0;
  private thinkMirror = false;
  private weightPhase = 0;

  // fast layers
  private beatT0 = -1e9;
  private beatNod = 0;
  private beatArm = 0;
  private nextFakeBeat = 0;
  private nodT0 = -1e9;
  private nodNext = 0;
  private nodDouble = false;

  // cues
  private slotA = newSlot();
  private slotB = newSlot();
  private lastVariant = new Map<OneShotCue, number>();
  /** name of the variant playing now (dev page), e.g. "wave.casual" */
  cueVariant: string | null = null;

  private mouthState = newMouth();
  private blink = newBlink();

  constructor(opts: SpeakingAnimatorOptions = {}) {
    this.seed = (opts.seed ?? 1) >>> 0;
    this.rng = newRng(this.seed || 1);
    this.reducedMotion = !!opts.reducedMotion;
    this.weightPhase = rand(this.rng) * Math.PI * 2;
    this.restUntil = 6000 + rand(this.rng) * 5000;
    this.glanceAt = 1500 + rand(this.rng) * 2000;
    this.writeState("idle");
    this.cur.set(this.st);
    this.tgt.set(this.st);
    this.prev.set(this.st);
    this.pose.set(this.st);
    this.raw.set(this.st);
    this.handBaseP.set(HAND_POSES.relaxed);
    this.handBaseW.set(HAND_POSES.relaxed);
    this.handP.set(HAND_POSES.relaxed);
    this.handW.set(HAND_POSES.relaxed);
    this.handTgtP.set(HAND_POSES.relaxed);
    this.handTgtW.set(HAND_POSES.relaxed);
  }

  /**
   * He faces the learner (true) or the board (false). While false, gesture cues wait in a queue (the
   * latest one wins) and play when he faces the learner again; board cues and base cues play at once.
   */
  setFacing(front: boolean) {
    this.facing = front;
    if (front && this.queued) {
      const q = this.queued;
      this.queued = null;
      this.playCue(q.name, q.opts);
    }
  }

  /** the cue waiting for him to face the learner (dev page / tests) */
  get queuedCue(): string | null {
    return this.queued?.name ?? null;
  }

  /** the cue playing now (null when none) */
  get cue(): OneShotCue | null {
    return this.slotA.clip ? this.slotA.cue : null;
  }

  /** ms on the animator's clock (tests, dev page) */
  get now(): number {
    return this.t;
  }

  /**
   * Play a cue by name (any spelling in cues.ts CUE_ALIASES works). One-shots play once on top of the
   * current state. `hold: true` keeps a holdable cue (think, phone_call) in its key pose until
   * releaseCue(); other one-shots ignore it. Base cues (idle_chill / talk_casual / listen) set the
   * state until the next cue or releaseCue(). Returns false (and does nothing) for an unknown name.
   */
  playCue(name: string, opts?: PlayCueOptions): boolean {
    const c = resolveCue(name);
    if (!c) return false;
    if (!this.facing && isOneShot(c) && !BOARD_CUES.includes(c)) {
      this.queued = { name: c, opts };
      return true;
    }
    if (this.forcedByCue) {
      this.forced = null;
      this.forcedByCue = false;
    }
    if (!isOneShot(c)) {
      this.forced = BASE_CUE_STATE[c as BaseCue];
      this.forcedByCue = true;
      return true;
    }
    let variants = SPEAK_CLIPS[c];
    // asked to hold: only the variants that can hold (point_board.hold)
    if (opts?.hold && variants.some((x) => x.holdAt !== undefined)) variants = variants.filter((x) => x.holdAt !== undefined);
    let v = Math.floor(rand(this.rng) * variants.length);
    // the same variant twice in a row only 25 % of the time
    if (variants.length > 1 && v === this.lastVariant.get(c) && rand(this.rng) < 0.75) v = (v + 1) % variants.length;
    this.lastVariant.set(c, v);
    const clip = variants[v];
    // the playing cue fades out under the new one
    if (this.slotA.clip) {
      const b = this.slotB;
      Object.assign(b, this.slotA);
      b.outT0 = this.t;
    }
    const a = this.slotA;
    a.clip = clip;
    a.cue = c;
    a.t0 = this.t;
    a.timeScale = 0.95 + rand(this.rng) * 0.2; // a touch slower on average: relaxed
    const amp = 0.88 + rand(this.rng) * 0.24; // drawn even for an exact clip: the same seed stays the same sequence
    a.amp = clip.exact ? 1 : amp;
    a.mirror = opts?.mirror ?? (clip.mirror !== false && rand(this.rng) < 0.5);
    a.outT0 = -1;
    a.held = !!opts?.hold && clip.holdAt !== undefined;
    this.cueVariant = clip.name + (a.mirror ? " (mirrored)" : "");
    if (rand(this.rng) < 0.4) forceBlink(this.blink, this.t);
    return true;
  }

  /** Force a base state (e.g. from a script); null = follow the per-frame input again. */
  setState(s: SpeakState | null) {
    this.forced = s;
    this.forcedByCue = false;
  }

  /**
   * End of a scripted line: a held cue plays out from its hold pose to the end, and a base cue's
   * state is released (back to following the input). Call it when the line (or the wait) is over.
   */
  releaseCue() {
    const a = this.slotA;
    if (a.clip && a.held) {
      a.t0 = this.t - clipTime(a, this.t) * a.timeScale;
      a.held = false;
    }
    if (this.forcedByCue) {
      this.forced = null;
      this.forcedByCue = false;
    }
  }

  /** stop the cue now (it fades out over 200 ms) */
  stopCue() {
    if (!this.slotA.clip) return;
    Object.assign(this.slotB, this.slotA);
    this.slotB.outT0 = this.t;
    this.slotA.clip = null;
    this.slotA.cue = null;
    this.cueVariant = null;
  }

  private enter(s: SpeakState) {
    if (s === this.state) return;
    this.prev.set(this.tgt);
    this.fadeT0 = this.t;
    this.state = s;
    const r = this.rng;
    if (s === "speaking") this.talkUntil = 0; // pick a fresh gesture pose for the new sentence
    if (s === "listening") {
      this.tiltSide = rand(r) < 0.5 ? -1 : 1;
      this.tiltUntil = this.t + 4000 + rand(r) * 3000;
      this.nodNext = this.t + 700 + rand(r) * 900;
      this.restPose = rand(r) < 0.6 ? 0 : 1;
      this.restMirror = rand(r) < 0.5;
    }
    if (s === "thinking") {
      this.thinkMirror = rand(r) < 0.5;
      forceBlink(this.blink, this.t);
    }
    if (s === "idle") this.restUntil = this.t + 3000 + rand(r) * 4000;
  }

  /** Advance one frame. dtSec is clamped to 1/30 s. */
  update(dtSec: number, inp: SpeakInput) {
    const dt = clampDt(dtSec) * this.speed;
    const dms = dt * 1000;
    this.t += dms;
    const t = this.t;

    // ---- base state ----
    if (inp.talking) this.lastTalkAt = t;
    const auto: SpeakState = inp.thinking ? "thinking" : inp.listening ? "listening" : inp.talking || t - this.lastTalkAt < TALK_HOLD_MS ? "speaking" : "idle";
    this.enter(this.forced ?? auto);
    this.writeState(this.state, inp);
    const k = smoothstep((t - this.fadeT0) / STATE_FADE_MS);
    for (let i = 0; i < N_CH; i++) this.tgt[i] = this.prev[i] + (this.st[i] - this.prev[i]) * k;
    for (let i = 0; i < N_CH; i++) springStep(this.cur, this.vel, i, this.tgt[i], K[i], dt);

    // ---- face first (the speech beats come from the mouth envelope) ----
    this.faceOf(this.slotB, t);
    this.faceOf(this.slotA, t);
    const clipMouth = this.clipMouth;
    const clipLids = this.clipLids;
    this.clipMouth = this.clipLids = 0;
    const talking = inp.talking;
    const level = talking ? inp.amp : clipMouth;
    this.mouth = stepMouth(this.mouthState, t, dms, talking || clipMouth > 0.04, level);
    this.lids = stepBlink(this.blink, t, this.rng, this.state === "thinking") || clipLids > 0.5;

    // ---- fast layers ----
    const calm = this.reducedMotion;
    const p = this.raw;
    p.set(this.cur);
    // breathing (kept in calm mode: it is tiny and makes him look alive)
    p[C.squash] += 0.007 * Math.sin((t / 3400) * 2 * Math.PI);
    if (this.state === "speaking") {
      let beat = this.mouthState.beat;
      // no voice level (a forced talk_casual, captions only): beats on a loose rhythm
      if (!talking && t >= this.nextFakeBeat) {
        beat = true;
        this.nextFakeBeat = t + 420 + rand(this.rng) * 380;
      }
      if (beat && t - this.beatT0 > 240) {
        this.beatT0 = t;
        this.beatNod = rand(this.rng) < 0.55 ? 1 : 0.3;
        this.beatArm = rand(this.rng) < 0.8 ? 1 : 0.4;
      }
    }
    const bu = (t - this.beatT0) / 280;
    const bump = bu > 0 && bu < 1 ? Math.sin(bu * Math.PI) : 0;
    if (bump > 0) {
      const s = calm ? 0.4 : 1;
      if (this.talkPoseActive[0]) {
        p[C.pElb] -= 0.2 * bump * this.beatArm * s;
        p[C.pFwd] += 0.05 * bump * this.beatArm * s;
      }
      if (this.talkPoseActive[1]) {
        p[C.wElb] -= 0.2 * bump * this.beatArm * s;
        p[C.wFwd] += 0.05 * bump * this.beatArm * s;
      }
      p[C.headPitch] += 0.07 * bump * this.beatNod * s;
      if (!calm) p[C.rootY] += 2 * bump * this.beatNod;
    }
    // listening nods
    if (this.state === "listening" && t >= this.nodNext) {
      this.nodT0 = t;
      this.nodDouble = rand(this.rng) < 0.3;
      const busy = (inp.micLevel ?? 0) > 0.15;
      this.nodNext = t + (busy ? 900 + rand(this.rng) * 900 : 1600 + rand(this.rng) * 1600);
    }
    const nu = (t - this.nodT0) / 420;
    if (nu > 0 && nu < (this.nodDouble ? 2 : 1)) p[C.headPitch] += 0.1 * (calm ? 0.5 : 1) * Math.sin((nu % 1) * Math.PI) * (nu > 1 ? 0.6 : 1);

    // ---- hands: the base finger poses follow with a spring ----
    this.baseHands();
    const kh = 1 - Math.exp(-K_HAND * dt);
    for (let i = 0; i < HAND_N; i++) {
      this.handTgtP[i] += (this.handBaseP[i] - this.handTgtP[i]) * kh;
      this.handTgtW[i] += (this.handBaseW[i] - this.handTgtW[i]) * kh;
    }
    this.handP.set(this.handTgtP);
    this.handW.set(this.handTgtW);
    const palmP = this.palmRawP;
    const palmW = this.palmRawW;
    palmP.fill(0);
    palmW.fill(0);
    this.basePalms();
    this.aimW = this.lookW = this.turnW = 0;
    this.wristRawP = this.wristRawW = 0;

    // ---- one-shot cue (the fading one first, then the current one) ----
    this.applySlot(this.slotB, t);
    this.applySlot(this.slotA, t);
    if (!this.slotA.clip) this.cueVariant = null;
    // palm goals: smoothed (a state change or a cue ending never flips the hand)
    followPalm(this.palmP, this.palmRawP, dt);
    followPalm(this.palmW, this.palmRawW, dt);
    // wrist flex: the same stiff spring as the output filter
    const wr = this.wristOut;
    wr[0] = this.wristP;
    wr[1] = this.wristW;
    springStep(wr, this.wristVel, 0, this.wristRawP, K_OUT, dt);
    springStep(wr, this.wristVel, 1, this.wristRawW, K_OUT, dt);
    this.wristP = wr[0];
    this.wristW = wr[1];

    // ---- limits ----
    p[C.headPitch] = clamp(p[C.headPitch], -0.35, 0.35);
    p[C.headYaw] = clamp(p[C.headYaw], -0.7, 0.7);
    p[C.headRoll] = clamp(p[C.headRoll], -0.3, 0.3);
    p[C.lean] = clamp(p[C.lean], -0.15, 0.2);
    p[C.roll] = clamp(p[C.roll], -0.12, 0.12);
    p[C.pElb] = clamp(p[C.pElb], -0.1, 2.6);
    p[C.wElb] = clamp(p[C.wElb], -0.1, 2.6);

    // ---- output filter: a stiff spring on everything, so a clip's first key or a crossfade never
    // starts at full speed (continuous velocity), while 3 Hz waves and beats keep ~75 % of their size ----
    const out = this.pose;
    for (let i = 0; i < N_CH; i++) springStep(out, this.outVel, i, p[i], K_OUT, dt);
    if (calm) {
      if (out[C.rootY] > 0) out[C.rootY] = 0;
      out[C.squash] = clamp(out[C.squash], -0.01, 0.01);
    }
  }

  private clipMouth = 0;
  private clipLids = 0;
  /** a playing clip's mouth / eyelid tracks (max over both slots) */
  private faceOf(s: Slot, t: number) {
    if (!s.clip) return;
    const e = clipTime(s, t);
    if (e >= s.clip.dur) return;
    const w = this.slotWeight(s, e);
    if (s.clip.mouth) this.clipMouth = Math.max(this.clipMouth, sampleKeys(s.clip.mouth, e) * w);
    if (s.clip.lids) this.clipLids = Math.max(this.clipLids, sampleKeys(s.clip.lids, e) * w);
  }

  private slotWeight(s: Slot, e: number): number {
    const dur = s.clip!.dur;
    let w = smoothstep(e / CUE_IN_MS) * smoothstep((dur - e) / CUE_OUT_MS);
    if (s.outT0 >= 0) w *= 1 - smoothstep((this.t - s.outT0) / CUE_SWAP_MS);
    return w;
  }

  private applySlot(s: Slot, t: number) {
    const clip = s.clip;
    if (!clip) return;
    const e = clipTime(s, t);
    const done = e >= clip.dur || (s.outT0 >= 0 && t - s.outT0 >= CUE_SWAP_MS);
    if (done) {
      s.clip = null;
      s.cue = null;
      return;
    }
    const w = this.slotWeight(s, e);
    if (w <= 0) return;
    const calm = this.reducedMotion;
    const p = this.raw;
    for (let k = 0; k < clip.tracks.length; k++) {
      const src = clip.tracks[k][0];
      let v = sampleKeys(clip.tracks[k][1], e) * s.amp;
      let ch: number = src;
      if (s.mirror) {
        ch = MIRROR_TO[src];
        v *= MIRROR_SIGN[src];
      }
      if (calm) {
        if (ch === C.squash || (ch === C.rootY && v > 0)) continue; // no jumps, no stretch
        v *= 0.6;
      }
      if (IS_ARM[ch]) p[ch] = p[ch] * (1 - w) + v * w;
      else p[ch] += v * w;
    }
    // hands (the p hand is the w hand when mirrored)
    const hp = s.mirror ? clip.hands?.w : clip.hands?.p;
    const hw = s.mirror ? clip.hands?.p : clip.hands?.w;
    if (hp) blendHand(this.handP, hp, w);
    if (hw) blendHand(this.handW, hw, w);
    const pp = s.mirror ? clip.palm?.w : clip.palm?.p;
    const pw = s.mirror ? clip.palm?.p : clip.palm?.w;
    if (pp) addPalm(this.palmRawP, pp, w);
    if (pw) addPalm(this.palmRawW, pw, w);
    if (clip.wrist) {
      const k = (calm ? 0.6 : 1) * w * s.amp;
      const kp = s.mirror ? clip.wrist.w : clip.wrist.p;
      const kw = s.mirror ? clip.wrist.p : clip.wrist.w;
      if (kp) this.wristRawP += sampleKeys(kp, e) * k;
      if (kw) this.wristRawW += sampleKeys(kw, e) * k;
    }
    if (clip.aim) {
      const aw = sampleKeys(clip.aim, e) * w;
      if (aw > this.aimW) {
        this.aimW = aw;
        this.aimSide = s.mirror ? -1 : 1;
        this.aimKind = clip.aimKind ?? "present";
      }
    }
    if (clip.look) this.lookW = Math.max(this.lookW, sampleKeys(clip.look, e) * w);
    if (clip.turn) this.turnW = Math.max(this.turnW, sampleKeys(clip.turn, e) * w * (calm ? 0.6 : 1));
  }

  /** base finger poses: relaxed; an explaining hand opens; the thinking hand cups the chin */
  private baseHands() {
    const P = this.handBaseP;
    const W = this.handBaseW;
    P.set(HAND_POSES.relaxed);
    W.set(HAND_POSES.relaxed);
    if (this.state === "speaking") {
      if (this.talkPoseActive[0]) blendHand(P, "present", 0.8);
      if (this.talkPoseActive[1]) blendHand(W, "present", 0.8);
    } else if (this.state === "thinking") {
      blendHand(this.thinkMirror ? W : P, "cupped", 1);
    }
  }

  /** base palm goals: palms up-ish while explaining */
  private basePalms() {
    if (this.state !== "speaking") return;
    const k = smoothstep((this.t - this.fadeT0) / STATE_FADE_MS) * 0.6;
    if (this.talkPoseActive[0]) addPalm(this.palmRawP, "offer", k);
    if (this.talkPoseActive[1]) addPalm(this.palmRawW, "offer", k);
  }

  /** Target pose of a base state (with its slow procedural motion) into `st`. */
  private writeState(s: SpeakState, inp?: SpeakInput) {
    const st = this.st;
    const t = this.t;
    const r = this.rng;
    const calm = this.reducedMotion ? 0.35 : 1;
    const sd = this.seed;
    st.fill(0);
    // weight shift + a little sway, always (never frozen)
    const ws = Math.sin((t / 5200) * 2 * Math.PI + this.weightPhase) * (0.7 + 0.3 * noise1(sd + 11, t / 7000));
    st[C.roll] = 0.022 * ws * calm;
    st[C.twist] = 0.035 * noise1(sd + 1, t / 3000) * calm;
    st[C.lean] = 0.01 * noise1(sd + 2, t / 4000) * calm;
    st[C.headRoll] = -0.4 * st[C.roll] + 0.03 * noise1(sd + 3, t / 2600) * calm;
    st[C.headYaw] = 0.04 * noise1(sd + 4, t / 2200) * calm;
    st[C.headPitch] = 0.02 * noise1(sd + 5, t / 2900) * calm;

    switch (s) {
      case "idle": {
        if (t >= this.restUntil) {
          // hands relaxed most of the time; now and then in front, on a hip, or behind the back
          const pick = rand(r);
          this.restPose = pick < 0.45 ? 0 : 1 + Math.floor(rand(r) * (REST_POSES.length - 1));
          this.restMirror = rand(r) < 0.5;
          this.restUntil = t + 6000 + rand(r) * 5000;
        }
        this.arm(REST_POSES[this.restPose], this.restMirror, 1);
        // looks around: a glance every 2.5–5 s, held 0.7–1.8 s, then back to the learner
        if (t >= this.glanceAt) {
          this.glanceYaw = (rand(r) < 0.5 ? -1 : 1) * (0.15 + rand(r) * 0.3);
          this.glancePitch = rand(r) < 0.3 ? (rand(r) < 0.5 ? 0.12 : -0.08) : 0;
          this.glanceUntil = t + 700 + rand(r) * 1100;
          this.glanceAt = t + 2500 + rand(r) * 2500;
        }
        if (t < this.glanceUntil) {
          st[C.headYaw] += this.glanceYaw * calm;
          st[C.headPitch] += this.glancePitch * calm;
        }
        break;
      }
      case "speaking": {
        if (t >= this.talkUntil) {
          // a new gesture pose every 1.2–2.8 s; never the same one twice in a row
          let n = Math.floor(rand(r) * TALK_POSES.length);
          if (n === this.talkPose) n = (n + 1 + Math.floor(rand(r) * (TALK_POSES.length - 1))) % TALK_POSES.length;
          this.talkPose = n;
          this.talkMirror = rand(r) < 0.5;
          for (let i = 0; i < N_CH; i++) this.talkJitter[i] = 0.85 + rand(r) * 0.3;
          this.talkUntil = t + 1200 + rand(r) * 1600;
          const pose = TALK_POSES[n];
          let pBusy = 0;
          let wBusy = 0;
          for (const [ch, v] of pose) {
            if (ch === C.pElb && v > 0.6) pBusy = 1;
            if (ch === C.wElb && v > 0.6) wBusy = 1;
          }
          this.talkPoseActive[0] = this.talkMirror ? wBusy : pBusy;
          this.talkPoseActive[1] = this.talkMirror ? pBusy : wBusy;
        }
        this.arm(TALK_POSES[this.talkPose], this.talkMirror, 1, this.talkJitter);
        st[C.lean] += 0.02;
        st[C.headYaw] += 0.08 * noise1(sd + 6, t / 1800) * calm;
        st[C.headRoll] += 0.04 * noise1(sd + 7, t / 2300) * calm;
        // louder → hands a bit higher
        const amp = inp?.talking ? inp.amp : 0;
        if (this.talkPoseActive[0]) st[C.pFwd] += 0.08 * amp;
        if (this.talkPoseActive[1]) st[C.wFwd] += 0.08 * amp;
        break;
      }
      case "listening": {
        if (t >= this.tiltUntil) {
          if (rand(r) < 0.5) this.tiltSide = -this.tiltSide;
          this.tiltUntil = t + 4000 + rand(r) * 3000;
        }
        this.arm(REST_POSES[this.restPose], this.restMirror, 1);
        st[C.lean] += 0.07; // lean in
        st[C.headRoll] += 0.13 * this.tiltSide; // head tilt
        st[C.headPitch] += 0.03;
        break;
      }
      case "thinking": {
        this.arm(THINK_POSE, this.thinkMirror, 1);
        const m = this.thinkMirror ? -1 : 1;
        st[C.headPitch] = -0.12 + 0.02 * noise1(sd + 8, t / 2500) * calm; // eyes / head up
        st[C.headRoll] += 0.09 * m;
        st[C.headYaw] = (0.12 + 0.06 * noise1(sd + 9, t / 3200) * calm) * m;
        st[C.lean] = -0.02;
        break;
      }
    }
  }

  /** add an arm pose (optionally mirrored and jittered) to `st` */
  // (hands: see baseHands)
  private arm(pose: ArmPose, mirror: boolean, scale: number, jitter?: Float32Array) {
    for (const [ch, v] of pose) {
      const to = mirror ? MIRROR_TO[ch] : ch;
      this.st[to] += v * scale * (jitter ? jitter[ch] : 1);
    }
  }
}

/** blend a palm goal into [out, up, fwd, weight] (the direction is the weighted mix, the weight the max) */
function addPalm(out: Float32Array, name: PalmGoalName, w: number) {
  if (w <= 0) return;
  const g = PALM_GOALS[name];
  const k = out[3] > 0 ? w / (out[3] + w) : 1;
  out[0] += (g[0] - out[0]) * k;
  out[1] += (g[1] - out[1]) * k;
  out[2] += (g[2] - out[2]) * k;
  out[3] = Math.max(out[3], w);
}
/** follow a palm goal: the direction only while the goal has weight, the weight always (k 10/s) */
function followPalm(out: Float32Array, raw: Float32Array, dt: number) {
  const k = 1 - Math.exp(-10 * dt);
  if (raw[3] > 0.01) for (let i = 0; i < 3; i++) out[i] += (raw[i] - out[i]) * (out[3] < 0.01 ? 1 : k);
  out[3] += (raw[3] - out[3]) * k;
}
export type { HandPoseName };
