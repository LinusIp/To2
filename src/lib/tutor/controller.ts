// Tutor runtime controller (docs/interfaces-v4.md §2): drives one Tripo rig (hinged rigid parts,
// public/models/tripo/README.md) with layered, eased, seeded motion.
//
// Layers, bottom to top (each frame, no allocation):
//   1. base idle   — breathing (body bob + tiny torso scale), a slow weight shift between the legs
//                    every 3.5–7 s, seeded head drift, arms hanging with a slight elbow bend;
//      + postures  — talk / ask / write, each a weight that crossfades in 150–250 ms (eased);
//   2. locomotion  — turns with anticipation, walk cycle tied to distance (no foot sliding), sidesteps
//                    along the board while writing;
//   3. gesture     — keyframed additive clips (gestures.ts), crossfaded when one interrupts another;
//   4. look-at     — head (and a little body) toward the learner / board / chalk / answers, eased,
//                    with eye-dart offsets and hard limits (yaw ±35°, pitch ±10°; Lola ±10° roll);
//   5. face        — lip-sync frames from the audio amplitude (lipsync.ts) and blinks (blink.ts).
// Postures + look-at go through critically damped springs (eased, never a snap); periodic motion
// (breathing, walk cycle, gestures, beats) is added after the springs so it isn't flattened.
// While writing, the writing arm is solved by 2-bone IK (ik.ts) and blended over the FK pose.
//
// Timing: everything runs on an internal clock advanced by update(dt) (dt clamped to 1/30 s), so a
// hidden tab that stops calling update() simply freezes the tutor. Every promise also has a
// wall-clock safety timeout, so an awaiting lesson never hangs if update() stops for good.
import * as THREE from "three";
import { CHALK_HIDDEN, type TripoId, type TripoRig } from "./load";
import { forceBlink, newBlink, stepBlink } from "./blink";
import { C, CLIPS, N_CH, sampleClip, type Clip } from "./gestures";
import { solveTwoBone, newIKResult } from "./ik";
import { mouth as appMouth } from "@/lib/audio/lipsync";
import {
  AUDIO_LEAD_MS, ENV_STEP_MS, analyserFor, analyserLevel, envelopeLevel, estimateSpeechMs, newMouth, sampleTextEnvelope, stepMouth, textEnvelope,
} from "./lipsync";
import { LOLA_ROLL_MAX, PITCH_MAX, YAW_MAX, lookAngles, newGaze, stepGaze } from "./lookat";
import {
  DEG, angleDelta, clamp, clampDt, easeInOutCubic, fadeTo, fadeValue, follow, lerp, newFade, newRng, noise1, rand, randRange, springStep,
} from "./math";
import { ARM_AMP, legAmpFor, newTurn, phaseAdvance, turnDip, turnDuration, turnYaw, walkBob, walkDuration, walkProgress, walkSpeed } from "./walk";

/** "ponder": the long think pose the lesson holds while an answer is being written (loops; never in lesson scripts) */
export type GestureName = "wave" | "point" | "thumbsUp" | "cheer" | "think" | "nod" | "shake" | "shrug" | "celebrate" | "encourage" | "ponder";
export type LessonEvent = "speakStart" | "speakEnd" | "writeStart" | "writeEnd" | "askQuestion" | "answerRight" | "answerWrong" | "idle";
export type LookTarget = THREE.Vector3 | "learner" | "board" | "chalk" | "answers" | null;
export const GESTURES: readonly GestureName[] = ["wave", "point", "thumbsUp", "cheer", "think", "nod", "shake", "shrug", "celebrate", "encourage", "ponder"];
export const LESSON_EVENTS: readonly LessonEvent[] = ["speakStart", "speakEnd", "writeStart", "writeEnd", "askQuestion", "answerRight", "answerWrong", "idle"];

export interface TutorController {
  root: THREE.Object3D; // feet at y = 0, faces +Z, no lights of its own
  update(dt: number): void; // call once per frame; no per-frame allocations
  say(text: string, audio?: HTMLAudioElement | null, sync?: SaySync): Promise<void>; // lip-sync from the playing audio; resolves at the end
  lookAt(target: LookTarget): void;
  gesture(name: GestureName): Promise<void>;
  walkTo(spot: THREE.Vector3): Promise<void>;
  write(path: THREE.Vector3[], durationMs: number): Promise<void>; // world points of one chalk stroke, in order; IK follows
  penUp(): void; // pause between strokes / lines
  event(e: LessonEvent): void;
  setCalm(calm: boolean): void;
  dispose(): void;
  /**
   * Optional: a named animation cue (a custom tutor's own clips, e.g. the speaking tutor's present_board). Tutors
   * without it play `fallback` as a gesture. The board tutors don't implement it.
   */
  cue?(name: string, fallback?: GestureName): Promise<void>;
}

/**
 * How say() follows the line that is actually playing (all optional; extension of the §2 API).
 * The mouth, talk posture, beat nods and gestures requested meanwhile wait for playback to START: the 'playing' event
 * of `audio`, the app mouth (src/lib/audio/lipsync.ts) turning on, or `started` resolving.
 */
export interface SaySync {
  /** the server's lip-sync envelope for THIS clip (x-tts-env: one byte per `stepMs`), read at audio.currentTime */
  envelope?: Uint8Array | null;
  /** ms per envelope byte (default 20) */
  stepMs?: number;
  /** how far the mouth leads the sound, ms (default 45) */
  leadMs?: number;
  /** a live 0..1 level of what is playing (e.g. the app's analyser), used when there is no envelope */
  level?: () => number;
  /** resolves when the voice has started, with the line's duration in ms (0 = it never played) */
  started?: Promise<number>;
  /** resolves when the line has been said or was stopped */
  ended?: Promise<unknown>;
}

/** Optional world-space anchors for the named look targets (extension of the §2 API). */
export interface TutorAnchors {
  learner?: THREE.Vector3;
  board?: THREE.Vector3;
  answers?: THREE.Vector3;
  /** world direction pointing OUT of the board into the room; default: toward the learner */
  boardNormal?: THREE.Vector3;
}

/** Read-only snapshot for dev tools (no allocation: one object, refreshed in update). */
export interface TutorDebug {
  mode: "front" | "board";
  talking: boolean;
  walking: boolean;
  turning: boolean;
  gesture: GestureName | null;
  mouth: number;
  blinking: boolean;
  look: string;
  yaw: number;
  amp: number;
  /** the chalk is on the board (a stroke is being written) */
  penDown: boolean;
  /** distance from the solved chalk tip to its target (rig units; 0 when not writing) */
  ikErr: number;
}

export interface TutorControllerEx extends TutorController {
  setAnchors(a: TutorAnchors): void;
  readonly debug: TutorDebug;
  /**
   * Heights above the tutor's feet (world units, i.e. rig units × root scale) that the chalk can reach.
   * Keep written rows inside this band (the arms are rigid blocks: lower rows can't be reached).
   */
  writeBand(): { low: number; high: number };
}

// ── tuning ─────────────────────────────────────────────────────────────────────────────────
const FADE_MS = 200;
const K_SLOW = new Float32Array(N_CH).fill(7);
K_SLOW[C.headPitch] = K_SLOW[C.headYaw] = K_SLOW[C.headRoll] = 9;
for (const c of [C.pOut, C.pFwd, C.pElb, C.pElbIn, C.wOut, C.wFwd, C.wElb, C.wElbIn]) K_SLOW[c] = 10;
K_SLOW[C.legL] = K_SLOW[C.legR] = K_SLOW[C.legLOut] = K_SLOW[C.legROut] = 9;
const REACTION: Record<TripoId, GestureName> = { ziyo: "cheer", blokbek: "thumbsUp", lola: "celebrate" };
const SAFETY_MS = 2500;
/** how long a say() waits for its sound to start before giving up (TTS fetch + decode) */
const ARM_MS = 15000;
/** grace before say() wires its own analyser (the host's player may drive the app mouth instead) */
const OWN_ANALYSER_AFTER_MS = 120;

interface Pending {
  resolve: (() => void) | null;
  timer: ReturnType<typeof setTimeout> | null;
}
const newPending = (): Pending => ({ resolve: null, timer: null });

class Controller implements TutorControllerEx {
  readonly root = new THREE.Group();
  readonly debug: TutorDebug = { mode: "front", talking: false, walking: false, turning: false, gesture: null, mouth: -1, blinking: false, look: "learner", yaw: 0, amp: 0, penDown: false, ikErr: 0 };
  private readonly rig: TripoRig;
  private calm: boolean;
  private readonly seed: number;
  private readonly rng;
  private now = 0; // internal clock, ms
  private disposed = false;

  // pose buffers
  private readonly slowT = new Float32Array(N_CH); // spring targets (postures, look-at, idle drift)
  private readonly slow = new Float32Array(N_CH); // springed values
  private readonly slowV = new Float32Array(N_CH);
  private readonly fast = new Float32Array(N_CH); // additive periodic layers
  private readonly pose = new Float32Array(N_CH);

  // rig measurements (rig units)
  private readonly hipH: number;
  private readonly shoulderY: number;
  private readonly reach: number;
  private readonly headPos = new THREE.Vector3();
  private readonly isLola: boolean;

  // layer weights (crossfades)
  private readonly fTalk = newFade();
  private readonly fAsk = newFade();
  private readonly fWrite = newFade();
  private readonly fWalk = newFade();
  private readonly fArmIK = newFade();

  // idle
  private shiftSide = 0;
  private readonly fShift = newFade();
  private nextShift = 0;
  private bodyX = 0;

  // facing / turning
  private yaw = 0;
  private readonly turn = newTurn();
  private turning = false;
  private facingOverride: number | null = null;
  private mode: "front" | "board" = "front";

  // walking
  private walking = false;
  private sidestep = false;
  private readonly wStart = new THREE.Vector3();
  private readonly wEnd = new THREE.Vector3();
  private wDist = 0; // rig units
  private wDur = 0;
  private wT = 0;
  private wP = 0;
  private phase = 0;
  private legAmp = 0;
  private readonly walkDone = newPending();
  private readonly turnDone = newPending();

  // gestures
  private gClip: Clip | null = null;
  private gName: GestureName | null = null;
  private gT0 = 0;
  private gPrev: Clip | null = null;
  private gPrevT0 = 0;
  private readonly fGest = newFade(); // weight of the previous clip while the new one takes over
  private readonly gestureDone = newPending();
  private thinkingUntil = 0;

  // look-at
  private lookMode: "learner" | "board" | "chalk" | "answers" | "point" | "auto" = "auto";
  private readonly lookPoint = new THREE.Vector3();
  private readonly anchors = { learner: new THREE.Vector3(), board: new THREE.Vector3(), answers: new THREE.Vector3() };
  private readonly hasAnchor = { learner: false, board: false, answers: false };
  private readonly boardNormal = new THREE.Vector3(0, 0, 1);
  private hasBoardNormal = false;
  private readonly gaze = newGaze();
  private glanceUntil = 0;
  private lastGlance = -1e9;
  private answersUntil = 0;

  // speech
  private speechGen = 0;
  private speaking = false;
  private speechStart = 0;
  private speechDur = 0;
  private speechEnv: Float32Array | null = null;
  private speechAudio: HTMLAudioElement | null = null;
  private speechAnalyser: AnalyserNode | null = null;
  private babble = false; // speakStart without say(): generic mouth motion
  private readonly sayDone = newPending();
  private audioCleanup: (() => void) | null = null;
  /** the line's sound is playing: mouth, talk posture, beats and deferred gestures run (speaking = a say() is active) */
  private playing = false;
  /** started without playback (captions only): text envelope on the internal clock */
  private speechClock = false;
  private speechSync: SaySync | null = null;
  private playT0 = 0;
  private appWasSpeaking = false;
  private appSeen = false;
  private triedAnalyser = false;
  private pendingGesture: GestureName | null = null;
  private readonly pendingDone = newPending();
  private readonly mouth = newMouth();
  private beatNodT0 = -1e9;
  private beatHandT0 = -1e9;
  private readonly blink = newBlink();

  // writing
  private path: Float32Array = new Float32Array(0); // world xyz
  private pathTimes: Float32Array = new Float32Array(0); // ms at which each point is reached
  private strokeT0 = 0;
  private strokeDur = 0;
  /** pen state: 0 = lifted (or no stroke), 1 = in the air on the way to a stroke, 2 = on the board */
  private pen: 0 | 1 | 2 = 0;
  private penLifted = true;
  private lastPenAt = -1e9;
  private readonly tipWorld = new THREE.Vector3();
  private readonly tipFrom = new THREE.Vector3();
  private tipFromT0 = -1e9;
  private readonly tipSmooth = new THREE.Vector3();
  private tipValid = false;
  /** the lifted hand, in the BODY frame (it travels with the body while he sidesteps) */
  private readonly liftLocal = new THREE.Vector3();
  private hasLift = false;
  private apT0 = -1; // approach start (ms), −1 = not started (waiting for a sidestep to end)
  private apDur = 0;
  private readonly apFrom = new THREE.Vector3();
  private readonly writeDone = newPending();
  private bend = 0;
  private bendPlan = 0;

  // scratch
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly ik = newIKResult();
  private readonly look = { headYaw: 0, headPitch: 0, bodyTwist: 0 };

  constructor(rig: TripoRig, opts: { calm: boolean; seed?: number }) {
    this.rig = rig;
    this.calm = opts.calm;
    this.seed = (opts.seed ?? 1) >>> 0;
    this.rng = newRng(this.seed);
    this.root.name = `tutor-${rig.id}`;
    this.root.add(rig.root);
    this.isLola = rig.id === "lola";
    this.hipH = Math.max(80, (rig.legL.position.y + rig.legR.position.y) / 2);
    this.shoulderY = rig.shW.position.y;
    this.reach = rig.elW.position.length() + rig.chalkW.position.length();
    this.headPos.copy(rig.head.position);
    this.nextShift = randRange(this.rng, 2000, 4000);
    this.shiftSide = rand(this.rng) < 0.5 ? -1 : 1;
    fadeTo(this.fShift, this.shiftSide, 0, 1, true);
  }

  // ── public API ─────────────────────────────────────────────────────────────────────────
  setAnchors(a: TutorAnchors) {
    this.byawAt = -1;
    if (a.boardNormal && a.boardNormal.lengthSq() > 1e-9) {
      this.boardNormal.copy(a.boardNormal).normalize();
      this.hasBoardNormal = true;
    }
    for (const k of ["learner", "board", "answers"] as const) {
      const v = a[k];
      if (v) {
        this.anchors[k].copy(v);
        this.hasAnchor[k] = true;
      }
    }
  }

  setCalm(calm: boolean) {
    this.calm = calm;
  }

  writeBand() {
    const b = writeBandOf(this.shoulderY, this.reach);
    const s = this.scale();
    return { low: b.low * s, high: b.high * s };
  }

  lookAt(target: LookTarget) {
    if (target === null) this.lookMode = "auto";
    else if (typeof target === "string") this.lookMode = target;
    else {
      this.lookPoint.copy(target);
      this.lookMode = "point";
    }
  }

  gesture(name: GestureName): Promise<void> {
    const clip = CLIPS[name];
    if (!clip) return Promise.resolve();
    // Queued, never started inline: it starts on the next update(), or — when a say() is armed by then (the runner
    // asks for a line's gesture a few microtasks before its say()) — together with that line's sound, which can be
    // seconds later (TTS fetch). One queued gesture at a time; a newer one replaces it.
    this.finish(this.pendingDone);
    this.pendingGesture = name;
    return this.waitWall(this.pendingDone, ARM_MS + clip.dur + SAFETY_MS);
  }

  private startGesture(name: GestureName, clip: Clip): Promise<void> {
    // crossfade: the clip being played keeps going and fades out while the new one comes in
    if (this.gClip) {
      this.gPrev = this.gClip;
      this.gPrevT0 = this.gT0;
      this.fGest.from = 1;
      this.fGest.to = 0;
      this.fGest.t0 = this.now;
      this.fGest.dur = FADE_MS;
    }
    this.finish(this.gestureDone);
    this.gClip = clip;
    this.gName = name;
    this.gT0 = this.now;
    if (name === "think") {
      this.thinkingUntil = this.now + clip.dur;
      forceBlink(this.blink, this.now + 250);
    }
    return this.wait(this.gestureDone, clip.dur);
  }

  walkTo(spot: THREE.Vector3): Promise<void> {
    const parent = this.root.parent;
    this.v1.copy(spot);
    if (parent) parent.worldToLocal(this.v1);
    this.v1.y = this.root.position.y; // stay on the floor
    const s = this.scale();
    const dist = this.v1.distanceTo(this.root.position) / s;
    this.finish(this.walkDone);
    if (dist < 4) {
      this.walking = false;
      return Promise.resolve();
    }
    this.wStart.copy(this.root.position);
    this.wEnd.copy(this.v1);
    this.wDist = dist;
    this.sidestep = this.mode === "board" && dist < this.reach * 2.5;
    // sidesteps along the board are quick shuffles (the stroke is already being written)
    this.wDur = walkDuration(dist) * (this.sidestep ? 0.7 : 1) * 1000;
    this.wT = 0;
    this.wP = 0;
    this.walking = true;
    if (!this.sidestep) {
      // face the way we walk; the walk starts once the (anticipated) turn is mostly done
      this.facingOverride = this.yawToParentPoint(this.wEnd);
    }
    fadeTo(this.fWalk, 1, this.now, FADE_MS);
    return this.wait(this.walkDone, this.wDur + 1200);
  }

  write(path: THREE.Vector3[], durationMs: number): Promise<void> {
    this.finish(this.writeDone);
    if (!path.length) return Promise.resolve();
    if (this.mode !== "board") this.event("writeStart");
    // world path + a timeline: hand speed eases in and out, tiny pauses at sharp corners
    const n = path.length;
    this.path = new Float32Array(n * 3);
    this.pathTimes = new Float32Array(n);
    let total = 0;
    const segLen = new Float32Array(Math.max(1, n - 1));
    for (let i = 0; i < n; i++) {
      this.path[i * 3] = path[i].x;
      this.path[i * 3 + 1] = path[i].y;
      this.path[i * 3 + 2] = path[i].z;
      if (i > 0) total += segLen[i - 1] = path[i].distanceTo(path[i - 1]);
    }
    const dur = Math.max(1, durationMs);
    let dwellTotal = 0;
    const dwell = new Float32Array(n);
    if (!this.calm)
      for (let i = 1; i < n - 1; i++) {
        this.v1.subVectors(path[i], path[i - 1]);
        this.v2.subVectors(path[i + 1], path[i]);
        if (this.v1.lengthSq() > 1e-6 && this.v2.lengthSq() > 1e-6 && this.v1.angleTo(this.v2) > 60 * DEG) {
          dwell[i] = randRange(this.rng, 40, 90);
          dwellTotal += dwell[i];
        }
      }
    const dScale = dwellTotal > dur * 0.25 ? (dur * 0.25) / dwellTotal : 1;
    const moving = dur - dwellTotal * dScale;
    let t = 0;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        // arc-length → time through an ease-in-out blended with linear (speeds up, slows at the end)
        const a0 = total > 0 ? acc / total : 1;
        acc += segLen[i - 1];
        const a1 = total > 0 ? acc / total : 1;
        t += (invEase(a1) - invEase(a0)) * moving;
      }
      this.pathTimes[i] = t;
      t += dwell[i] * dScale;
    }
    this.strokeDur = dur;
    // 1. step along the board first if the stroke is out of comfortable reach, 2. move the hand to
    // the stroke start in the air, 3. touch down and write the stroke exactly (stepTip)
    this.pen = 1;
    this.apT0 = -1;
    this.penLifted = false;
    this.lastPenAt = this.now;
    if (this.now < this.glanceUntil) this.glanceUntil = Math.min(this.glanceUntil, this.now + 120);
    this.planStance(path);
    const walkMs = this.walking ? this.wDur - this.wT : 0;
    return this.wait(this.writeDone, walkMs + 300 + dur);
  }

  penUp() {
    this.finish(this.writeDone);
    if (this.pen === 0) return;
    const wasDown = this.pen === 2;
    this.pen = 0;
    this.penLifted = true;
    this.lastPenAt = this.now;
    if (!this.tipValid) return;
    // the hand comes off the board: back toward the body and a little up, then travels with the body
    this.rig.root.getWorldDirection(this.v3); // rig +Z in world (toward the board while writing)
    const s = this.scale();
    this.v1.copy(this.tipSmooth).addScaledVector(this.v3, -22 * s);
    this.v1.y += 8 * s;
    this.rig.body.updateMatrixWorld(true);
    this.liftLocal.copy(this.rig.body.worldToLocal(this.v1));
    this.hasLift = true;
    this.tipFrom.copy(this.tipSmooth);
    this.tipFromT0 = this.now;
    if (!wasDown) return;
    // between lines: a quick look over the shoulder at the learner (not every time)
    if (!this.calm && this.now - this.lastGlance > 3000 && rand(this.rng) < 0.7) {
      this.glanceUntil = this.now + randRange(this.rng, 550, 800);
      this.lastGlance = this.now;
    }
  }

  /**
   * Lip-sync on the AUDIO clock. The host owns playback (say() never calls play()). The mouth stays at rest until
   * this line's sound starts, then follows, in order: sync.envelope at audio.currentTime (no analyser latency),
   * sync.level(), the app mouth (src/lib/audio/lipsync.ts, which the player drives from the same envelope), an own
   * AnalyserNode, the caption text along currentTime. Pause → rest; ended / stopped → rest and resolve.
   */
  say(text: string, audio?: HTMLAudioElement | null, sync?: SaySync): Promise<void> {
    this.endSpeech(false); // a gesture queued for this line stays queued
    const gen = ++this.speechGen;
    this.speaking = true;
    this.playing = false;
    this.speechClock = false;
    this.babble = false;
    fadeTo(this.fTalk, 0, this.now, FADE_MS); // the talk posture comes in with the voice
    this.speechEnv = textEnvelope(text);
    this.speechAudio = audio ?? null;
    this.speechAnalyser = null;
    this.speechSync = sync ?? null;
    this.speechDur = estimateSpeechMs(text);
    this.appWasSpeaking = appMouth.speaking; // only a rising edge counts (the last line may still be on)
    const done = this.waitWall(this.sayDone, ARM_MS + this.speechDur);
    if (audio) {
      const onPlaying = () => {
        if (gen === this.speechGen) this.beginPlayback();
      };
      const onEnd = () => {
        // an 'ended' before this line played belongs to the previous clip
        if (gen === this.speechGen && this.playing && !this.speechClock) this.endSpeech();
      };
      const onError = () => {
        if (gen === this.speechGen && (this.playing || !sync)) this.endSpeech();
      };
      audio.addEventListener("playing", onPlaying);
      audio.addEventListener("ended", onEnd);
      audio.addEventListener("emptied", onEnd); // the player loaded the next clip
      audio.addEventListener("error", onError);
      this.audioCleanup = () => {
        audio.removeEventListener("playing", onPlaying);
        audio.removeEventListener("ended", onEnd);
        audio.removeEventListener("emptied", onEnd);
        audio.removeEventListener("error", onError);
      };
      // the host started playback just before say()
      if (!audio.paused && !audio.ended && audio.currentTime < 0.25) this.beginPlayback();
    } else if (!sync) {
      this.speechClock = true; // nothing to wait for: talk now (follows the app mouth if it turns on)
      this.beginPlayback();
    }
    sync?.started?.then(
      (ms) => {
        if (gen !== this.speechGen || this.playing) return;
        if (audio && !audio.paused && !audio.ended) this.beginPlayback();
        else if (ms > 0) {
          this.speechDur = ms; // captions only: the line's own duration
          this.speechClock = true;
          this.beginPlayback();
        } else this.endSpeech();
      },
      () => {},
    );
    sync?.ended?.then(
      () => {
        if (gen === this.speechGen) this.endSpeech();
      },
      () => {},
    );
    return done;
  }

  event(e: LessonEvent) {
    const now = this.now;
    switch (e) {
      case "speakStart":
        // with a say() armed, the talk posture waits for the sound (beginPlayback)
        if (!this.speaking) {
          fadeTo(this.fTalk, 1, now, FADE_MS);
          this.babble = true;
        }
        break;
      case "speakEnd":
        this.babble = false;
        if (this.speaking) this.endSpeech();
        fadeTo(this.fTalk, 0, now, 250);
        break;
      case "writeStart":
        this.mode = "board";
        this.lastPenAt = now; // the idle-pen safety (6 s) counts from here, not from the last lesson
        fadeTo(this.fWrite, 1, now, FADE_MS);
        fadeTo(this.fArmIK, 1, now, 250);
        fadeTo(this.fAsk, 0, now, FADE_MS);
        break;
      case "writeEnd":
        this.leaveBoard();
        break;
      case "askQuestion":
        if (this.mode === "board") this.leaveBoard();
        fadeTo(this.fAsk, 1, now, 250);
        this.answersUntil = now + 900;
        break;
      case "answerRight":
        fadeTo(this.fAsk, 0, now, FADE_MS);
        this.answersUntil = 0;
        void this.gesture(REACTION[this.rig.id] ?? "thumbsUp");
        break;
      case "answerWrong":
        fadeTo(this.fAsk, 0, now, FADE_MS);
        this.answersUntil = 0;
        void this.gesture("encourage");
        break;
      case "idle":
        if (this.mode === "board") this.leaveBoard();
        this.babble = false;
        if (this.speaking) this.endSpeech();
        fadeTo(this.fTalk, 0, now, FADE_MS);
        fadeTo(this.fAsk, 0, now, FADE_MS);
        this.lookMode = "auto";
        break;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.pendingGesture = null;
    this.endSpeech();
    this.pendingGesture = null;
    for (const p of [this.walkDone, this.turnDone, this.gestureDone, this.writeDone, this.sayDone, this.pendingDone]) this.finish(p);
    this.rig.dispose();
    this.root.removeFromParent();
  }

  // ── frame ──────────────────────────────────────────────────────────────────────────────
  update(dtIn: number) {
    if (this.disposed) return;
    const dt = clampDt(dtIn);
    if (dt <= 0) return;
    this.now += dt * 1000;
    const now = this.now;
    const t = now / 1000;
    const calm = this.calm;
    const idleAmp = calm ? 0.3 : 1;
    const rig = this.rig;
    const slowT = this.slowT;
    const fast = this.fast;
    slowT.fill(0);
    fast.fill(0);

    const wTalk = fadeValue(this.fTalk, now);
    const wAsk = fadeValue(this.fAsk, now);
    const wWrite = fadeValue(this.fWrite, now);

    // ── 2. locomotion state (before the pose: it moves the root) ──
    this.stepFacing(dt);
    this.stepWalk(dt);
    const wWalk = fadeValue(this.fWalk, now);

    // ── 1. base idle ──
    const quiet = 1 - 0.6 * wWalk;
    const breath = Math.sin((t * 2 * Math.PI) / 3.6 + 0.4 * noise1(this.seed + 7, t * 0.1));
    fast[C.squash] += 0.009 * breath * idleAmp * quiet;
    fast[C.rootY] += 1.4 * breath * idleAmp * quiet;
    fast[C.pFwd] += 0.015 * breath * idleAmp * quiet;
    fast[C.wFwd] += 0.015 * breath * idleAmp * quiet;
    // weight shift every 3.5–7 s: the body tilts over one leg, the legs stay vertical
    if (now >= this.nextShift) {
      this.shiftSide = -Math.sign(this.shiftSide || 1) * randRange(this.rng, 0.55, 1);
      fadeTo(this.fShift, this.shiftSide, now, randRange(this.rng, 1100, 1700), true);
      this.nextShift = now + randRange(this.rng, 3500, 7000);
    }
    const shift = fadeValue(this.fShift, now) * idleAmp * quiet * (1 - 0.7 * wWrite);
    const roll = 0.02 * shift;
    slowT[C.roll] += roll;
    slowT[C.legLOut] += -roll * (rig.legL.position.x < 0 ? -1 : 1);
    slowT[C.legROut] += -roll * (rig.legR.position.x < 0 ? -1 : 1);
    slowT[C.headRoll] += -roll * 0.6;
    slowT[C.legL] += shift > 0 ? 0.035 * shift : 0; // the unweighted leg relaxes forward a touch
    slowT[C.legR] += shift < 0 ? -0.035 * shift : 0;
    this.bodyX = 5 * shift;
    // head drift (seeded value noise: never repeats)
    const drift = idleAmp * (1 + 0.6 * wTalk);
    slowT[C.headYaw] += 0.06 * drift * noise1(this.seed + 11, t * 0.17);
    slowT[C.headPitch] += 0.03 * drift * noise1(this.seed + 13, t * 0.21);
    slowT[C.headRoll] += 0.035 * drift * noise1(this.seed + 17, t * 0.14);
    // arms hang with a slight elbow bend and a little life
    slowT[C.pOut] += 0.07 + 0.02 * idleAmp * noise1(this.seed + 19, t * 0.25);
    slowT[C.wOut] += 0.07 + 0.02 * idleAmp * noise1(this.seed + 23, t * 0.23);
    slowT[C.pElb] += 0.16 + 0.04 * idleAmp * noise1(this.seed + 29, t * 0.2);
    slowT[C.wElb] += 0.16 + 0.04 * idleAmp * noise1(this.seed + 31, t * 0.19);

    // postures (crossfaded weights)
    slowT[C.headPitch] += -0.02 * wTalk;
    slowT[C.pElb] += 0.3 * wTalk * (1 - wWrite);
    slowT[C.pFwd] += 0.12 * wTalk * (1 - wWrite);
    slowT[C.lean] += 0.045 * wAsk;
    slowT[C.headRoll] += 0.07 * wAsk;
    slowT[C.headPitch] += -0.02 * wAsk;
    slowT[C.lean] += (0.07 + this.bend) * wWrite; // bends at the hips for low rows
    slowT[C.pOut] += 0.04 * wWrite;
    slowT[C.pElb] += 0.1 * wWrite;

    // locomotion: walk cycle / sidestep (added after the springs)
    if (wWalk > 0) {
      const sinP = Math.sin(this.phase);
      const a = this.legAmp * wWalk;
      if (this.sidestep) {
        const side = this.sidestepSign();
        fast[C.legLOut] += Math.max(0, sinP * side) * a * 0.55;
        fast[C.legROut] += Math.max(0, -sinP * side) * a * 0.55;
        fast[C.rootY] += walkBob(this.phase, a * 0.5, this.hipH);
      } else {
        fast[C.legL] += a * sinP;
        fast[C.legR] += -a * sinP;
        fast[C.pFwd] += -ARM_AMP * (a / 0.42) * sinP; // arms counter-swing
        fast[C.wFwd] += ARM_AMP * (a / 0.42) * sinP * (1 - wWrite);
        fast[C.rootY] += walkBob(this.phase, a, this.hipH);
        fast[C.lean] += 0.06 * wWalk * clamp(this.legAmp / 0.42, 0, 1);
        fast[C.roll] += 0.012 * sinP * wWalk;
      }
    }
    if (this.turning) fast[C.rootY] += -5 * turnDip(this.turn);

    // ── 3. gestures ──
    if (this.pendingGesture && !(this.speaking && !this.playing)) this.runPendingGesture();
    if (this.gClip) {
      const gt = now - this.gT0;
      if (gt >= this.gClip.dur) {
        this.gClip = null;
        this.gName = null;
        this.finish(this.gestureDone);
      } else sampleClip(this.gClip, gt, 1, calm, fast);
    }
    if (this.gPrev) {
      const w = fadeValue(this.fGest, now);
      const pt = now - this.gPrevT0;
      if (w <= 0 || pt >= this.gPrev.dur) this.gPrev = null;
      else sampleClip(this.gPrev, pt, w, calm, fast);
    }

    // ── 5a. speech amplitude + beats ──
    if (this.speaking && !this.playing) {
      // the app's player turned its mouth on for a new clip → this line's sound has started
      if (appMouth.speaking && !this.appWasSpeaking) this.beginPlayback();
      this.appWasSpeaking = appMouth.speaking;
    }
    const amp = this.speechAmp(t);
    // paused (barge-in) counts as silence: after REST_AFTER_MS the mouth is at mouth_rest, not mouth_0
    const a = this.speechAudio;
    const voiced = this.playing && (this.speechClock || !a || !a.paused);
    const frame = stepMouth(this.mouth, now, dt * 1000, voiced || this.babble, amp);
    if (this.mouth.beat && !this.gClip) {
      if (rand(this.rng) < 0.6 || wWrite > 0.5) this.beatNodT0 = now;
      else this.beatHandT0 = now;
    }
    const beatScale = calm ? 0.3 : 1;
    const nodU = (now - this.beatNodT0) / 300;
    if (nodU < 1) fast[C.headPitch] += 0.07 * beatScale * Math.sin(Math.PI * nodU);
    const handU = (now - this.beatHandT0) / 450;
    if (handU < 1) {
      const b = Math.sin(Math.PI * handU) * beatScale * (1 - wWrite);
      fast[C.pElb] += 0.35 * b;
      fast[C.pFwd] += 0.14 * b;
    }

    // ── 4. look-at (spring target) ──
    this.stepLook(now);
    slowT[C.headYaw] += this.look.headYaw + this.gaze.yaw;
    slowT[C.headPitch] += -(this.look.headPitch + this.gaze.pitch);
    slowT[C.twist] += this.look.bodyTwist;

    // springs on the slow layer, then add the fast one
    const pose = this.pose;
    for (let i = 0; i < N_CH; i++) {
      springStep(this.slow, this.slowV, i, slowT[i], K_SLOW[i], dt);
      pose[i] = this.slow[i] + fast[i];
    }
    // hard limits on the head (look-at limits + room for nods); Lola's hair
    pose[C.headYaw] = clamp(pose[C.headYaw], -YAW_MAX - 5 * DEG, YAW_MAX + 5 * DEG);
    pose[C.headPitch] = this.isLola ? clamp(pose[C.headPitch], -PITCH_MAX, PITCH_MAX) : clamp(pose[C.headPitch], -12 * DEG, 16 * DEG);
    pose[C.headRoll] = this.isLola ? clamp(pose[C.headRoll], -LOLA_ROLL_MAX, LOLA_ROLL_MAX) : clamp(pose[C.headRoll], -14 * DEG, 14 * DEG);

    this.applyPose();

    // ── writing arm IK over the FK pose ──
    const wIK = fadeValue(this.fArmIK, now);
    // chalk in hand: grows in/out with the writing arm's weight (never visible=false, see load.ts)
    const cs = wIK > CHALK_HIDDEN ? wIK : CHALK_HIDDEN;
    if (rig.chalk.scale.x !== cs) rig.chalk.scale.setScalar(cs);
    if (wIK > 0.001) this.solveArm(wIK, t, dt);
    else {
      this.tipValid = false;
      this.bend = follow(this.bend, 0, 4, dt);
    }

    // ── 5b. face ──
    const blinking = stepBlink(this.blink, now, this.rng, now < this.thinkingUntil);
    rig.lids[0].visible = blinking;
    rig.lids[1].visible = blinking;
    rig.mouthRest.visible = frame < 0;
    for (let i = 0; i < 4; i++) rig.mouths[i].visible = frame === i;

    // safety: auto-leave the board if the pen has been idle for long
    if (this.mode === "board" && this.penLifted && !this.walking && now - this.lastPenAt > 6000) this.leaveBoard();

    const d = this.debug;
    d.mode = this.mode;
    d.talking = this.playing || this.babble;
    d.walking = this.walking;
    d.turning = this.turning;
    d.gesture = this.gName;
    d.mouth = frame;
    d.blinking = blinking;
    d.yaw = this.yaw;
    d.amp = amp;
    d.penDown = this.pen === 2;
  }

  // ── internals ──────────────────────────────────────────────────────────────────────────
  private scale() {
    return Math.abs(this.root.scale.x) || 1;
  }

  /** yaw (inner rig rotation) that faces a point given in the wrapper's PARENT frame */
  private yawToParentPoint(p: THREE.Vector3) {
    this.v3.copy(p);
    if (this.root.parent) this.root.parent.localToWorld(this.v3);
    this.root.worldToLocal(this.v3);
    return Math.atan2(this.v3.x, this.v3.z);
  }

  /** a named anchor in the WRAPPER's local frame (rig units) */
  private anchorLocal(name: "learner" | "board" | "answers", out: THREE.Vector3) {
    if (this.hasAnchor[name]) return this.root.worldToLocal(out.copy(this.anchors[name]));
    const h = this.rig.height;
    if (name === "learner") return out.set(0, h * 0.85, 3000);
    if (name === "board") return out.set(0, h * 0.8, -500);
    return out.set(120, h * 0.25, 900);
  }

  private learnerYaw() {
    this.anchorLocal("learner", this.v3);
    return Math.atan2(this.v3.x, this.v3.z);
  }

  /** yaw that faces the board squarely (against its normal), in the wrapper's frame */
  private boardYaw(): number {
    // once per frame: getWorldQuaternion walks (and updates) the whole parent chain
    if (this.byawAt === this.now) return this.byaw;
    this.byawAt = this.now;
    if (!this.hasBoardNormal) return (this.byaw = this.learnerYaw() + Math.PI);
    this.root.getWorldQuaternion(this.q1).invert();
    this.v3.copy(this.boardNormal).applyQuaternion(this.q1);
    return (this.byaw = Math.atan2(-this.v3.x, -this.v3.z));
  }
  private byaw = 0;
  private byawAt = -1;

  private desiredYaw(): number {
    if (this.facingOverride !== null) return this.facingOverride;
    const ly = this.learnerYaw();
    if (this.mode === "board") return this.boardYaw();
    // a 3/4 view, opened a little toward the board side (like the prototype)
    let bias = 0;
    if (this.hasAnchor.board) {
      this.anchorLocal("board", this.v3);
      const by = Math.atan2(this.v3.x, this.v3.z);
      bias = clamp(angleDelta(ly, by), -1, 1) * 0.3;
    }
    return ly + bias;
  }

  private stepFacing(dt: number) {
    const want = this.desiredYaw();
    const err = angleDelta(this.yaw, want);
    if (this.turning) {
      this.turn.t += dt;
      if (Math.abs(angleDelta(this.turn.to, want)) > 0.25) this.startTurn(want);
      this.yaw = turnYaw(this.turn);
      if (this.turn.t >= this.turn.dur) {
        this.turning = false;
        this.yaw = this.turn.to;
        this.finish(this.turnDone);
      }
    } else if (Math.abs(err) > 0.12) {
      this.startTurn(want);
    } else {
      this.yaw = follow(this.yaw, this.yaw + err, 5, dt);
    }
    this.rig.root.rotation.y = this.yaw;
  }

  private startTurn(want: number) {
    const d = angleDelta(this.yaw, want);
    this.turn.from = this.yaw;
    this.turn.to = this.yaw + d;
    this.turn.t = 0;
    this.turn.dur = turnDuration(d) * (this.calm ? 0.8 : 1);
    this.turn.calm = this.calm;
    this.turning = true;
    if (Math.abs(d) > 0.6) forceBlink(this.blink, this.now); // people blink as they turn
  }

  private stepWalk(dt: number) {
    if (!this.walking) {
      if (fadeValue(this.fWalk, this.now) > 0) {
        // finish the step while the walk fades out
        this.phase = follow(this.phase, Math.round(this.phase / Math.PI) * Math.PI, 10, dt);
      }
      return;
    }
    // full walks wait for the turn toward the destination (it has its own anticipation)
    if (!this.sidestep && this.turning && this.turn.t < this.turn.dur * 0.7) return;
    this.wT += dt * 1000;
    const p = walkProgress(this.wT / 1000, this.wDur / 1000);
    const ds = (p - this.wP) * this.wDist; // rig units
    this.wP = p;
    const speed = walkSpeed(this.wT / 1000, this.wDur / 1000, this.wDist); // rig units / s
    this.legAmp = legAmpFor(speed) * (this.sidestep ? 0.7 : 1);
    this.phase += phaseAdvance(ds, this.hipH, this.legAmp);
    this.root.position.lerpVectors(this.wStart, this.wEnd, p);
    if (this.wT >= this.wDur) {
      this.walking = false;
      this.root.position.copy(this.wEnd);
      this.facingOverride = null;
      fadeTo(this.fWalk, 0, this.now, 250);
      this.finish(this.walkDone);
    }
  }

  /** +1 when a sidestep moves toward the tutor's local +X */
  private sidestepSign() {
    this.v3.subVectors(this.wEnd, this.wStart);
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    // local X axis of the rig in the parent frame (ignoring host rotation) = (cos, 0, −sin)
    return this.v3.x * c - this.v3.z * s >= 0 ? 1 : -1;
  }

  /**
   * Keep the stroke inside a comfortable zone of the writing shoulder; if it isn't, sidestep along the
   * board BEFORE the pen goes down (the approach waits for the step). Writing runs outward (toward the
   * writing arm's side), so after a step the stroke starts near the inner edge of the zone and the
   * next glyphs fit without another step. Low strokes plan a hip bend (lean), which moves the shoulder
   * toward the board, so the stance backs off by the same amount.
   */
  private planStance(path: THREE.Vector3[]) {
    if (this.walking) return;
    const parent = this.root.parent;
    const s = this.scale();
    const R = this.reach;
    const yaw = this.boardYaw();
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    // world (parent-frame) direction from the body to the writing shoulder, when facing the board
    const side = this.rig.shW.position.x >= 0 ? 1 : -1;
    const ax = Math.cos(yaw) * side;
    const az = -Math.sin(yaw) * side;
    const shOut = Math.abs(this.rig.shW.position.x);
    const rx = this.root.position.x;
    const rz = this.root.position.z;
    let aMin = Infinity;
    let aMax = -Infinity;
    let dSum = 0;
    let yMin = Infinity;
    for (let i = 0; i < path.length; i++) {
      this.v1.copy(path[i]);
      if (parent) parent.worldToLocal(this.v1);
      const dx = this.v1.x - rx;
      const dz = this.v1.z - rz;
      const a = (dx * ax + dz * az) / s - shOut; // + = outward past the shoulder
      if (a < aMin) aMin = a;
      if (a > aMax) aMax = a;
      dSum += (dx * fx + dz * fz) / s;
      const y = (this.v1.y - this.root.position.y) / s;
      if (y < yMin) yMin = y;
    }
    const d = dSum / path.length;
    this.bendPlan = bendFor(this.shoulderY, R, yMin);
    // comfortable standoff: shoulder ≈ 0.45 reach from the board after the writing lean (hip pivot)
    const lean = 0.07 + this.bendPlan;
    // the deeper the bend, the closer the shoulder comes to the board (the arm hangs more vertically)
    const k = 0.45 - 0.25 * (this.bendPlan / BEND_MAX);
    const d0 = R * k + this.rig.shW.position.z + (this.shoulderY - this.hipH) * Math.sin(lean);
    // lateral zone around the writing shoulder; after a step the stroke starts at LEAD, just outside
    // the shoulder, so the body doesn't hide the line and the next glyphs still fit
    const IN = -0.45 * R;
    const OUT = 0.75 * R;
    const LEAD = -0.1 * R;
    const okSide = aMin >= IN && aMax <= OUT;
    const okDepth = Math.abs(d - d0) <= 0.2 * R;
    if (okSide && okDepth) return;
    let da = 0;
    if (!okSide) da = aMax - aMin > OUT - LEAD ? (aMin + aMax) / 2 - (IN + OUT) / 2 : aMin - LEAD;
    const dd = d - d0;
    this.v2.set(rx + (ax * da + fx * dd) * s, this.root.position.y, rz + (az * da + fz * dd) * s);
    if (parent) parent.localToWorld(this.v2);
    void this.walkTo(this.v2);
  }

  private leaveBoard() {
    this.mode = "front";
    this.pen = 0;
    this.penLifted = true;
    this.hasLift = false;
    this.finish(this.writeDone);
    fadeTo(this.fWrite, 0, this.now, 250);
    fadeTo(this.fArmIK, 0, this.now, 250);
  }

  private stepLook(now: number) {
    let m = this.lookMode;
    if (m === "auto") m = this.mode === "board" ? (this.penLifted && this.playing ? "learner" : "chalk") : "learner";
    if (now < this.answersUntil) m = "answers";
    if (now < this.glanceUntil) m = "learner";
    if (m === "chalk" && !this.tipValid) m = this.mode === "board" ? "board" : "learner";
    this.debug.look = m;
    const p = this.v2;
    if (m === "point") this.root.worldToLocal(p.copy(this.lookPoint));
    else if (m === "chalk") this.root.worldToLocal(p.copy(this.tipSmooth));
    else this.anchorLocal(m, p);
    // into the rig's (yawed) frame
    const c = Math.cos(-this.yaw);
    const s = Math.sin(-this.yaw);
    const x = p.x * c + p.z * s;
    const z = -p.x * s + p.z * c;
    let tx = x;
    // straight behind (learner while facing the board): look over the free shoulder
    if (z < 0 && Math.abs(x) < -z * 0.2) tx = Math.abs(z) * 0.2;
    lookAngles(this.look, this.headPos.x, this.headPos.y, this.headPos.z, tx, p.y, z);
    stepGaze(this.gaze, now, this.rng, m === "chalk" ? 0.3 : 1);
  }

  private applyPose() {
    const p = this.pose;
    const r = this.rig;
    const body = r.body;
    // lean pivots at the hips, not the feet: the body origin is at the feet, so shift it back/up by
    // the hip's arc and counter-rotate the legs (below) — the feet stay planted, no sliding
    const lean = p[C.lean];
    const h = this.hipH;
    body.position.set(this.bodyX, p[C.rootY] + h * (1 - Math.cos(lean)), -h * Math.sin(lean));
    body.rotation.set(lean, p[C.twist], p[C.roll]);
    const sy = 1 + p[C.squash];
    const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    body.scale.set(sxz, sy, sxz);
    r.head.rotation.set(p[C.headPitch], p[C.headYaw], p[C.headRoll]);
    // arms: P on +X (out = +z), W on −X (mirrored); forward swing = −x
    const pSide = r.shP.position.x >= 0 ? 1 : -1;
    const wSide = r.shW.position.x >= 0 ? 1 : -1;
    r.shP.rotation.set(-p[C.pFwd], 0, pSide * p[C.pOut]);
    r.elP.rotation.set(-p[C.pElb], 0, pSide * p[C.pElbIn]);
    r.shW.rotation.set(-p[C.wFwd], 0, wSide * p[C.wOut]);
    r.elW.rotation.set(-p[C.wElb], 0, wSide * p[C.wElbIn]);
    const lSide = r.legL.position.x >= 0 ? 1 : -1;
    const rSide = r.legR.position.x >= 0 ? 1 : -1;
    r.legL.rotation.set(-(p[C.legL] + lean), 0, lSide * p[C.legLOut]);
    r.legR.rotation.set(-(p[C.legR] + lean), 0, rSide * p[C.legROut]);
  }

  /** chalk tip target for this frame (world) */
  private stepTip(t: number, dt: number) {
    const now = this.now;
    const s = this.scale();
    const P = this.path;
    const body = this.rig.body;
    if (this.pen === 0) {
      // lifted: the hand rests off the board and travels with the body (eased out of the last stroke)
      if (!this.hasLift) return false;
      this.tipWorld.copy(this.liftLocal);
      body.localToWorld(this.tipWorld);
      const tu = (now - this.tipFromT0) / 160;
      if (tu < 1) this.tipSmooth.lerpVectors(this.tipFrom, this.tipWorld, easeInOutCubic(tu));
      else this.tipSmooth.copy(this.tipWorld);
      return (this.tipValid = true);
    }
    if (this.pen === 1) {
      const facing = Math.abs(angleDelta(this.yaw, this.boardYaw())) < 0.3;
      if (this.walking || this.turning || !facing) {
        // waiting for the sidestep: hand held off the board, moving with the body
        if (this.hasLift) body.localToWorld(this.tipWorld.copy(this.liftLocal));
        else if (this.tipValid) this.tipWorld.copy(this.tipSmooth);
        else this.rig.chalkW.getWorldPosition(this.tipWorld);
        if (this.tipValid) {
          const k = 1 - Math.exp(-14 * dt);
          this.tipSmooth.lerp(this.tipWorld, k);
        } else this.tipSmooth.copy(this.tipWorld);
        return (this.tipValid = true);
      }
      if (this.apT0 < 0) {
        // start the approach from where the hand is now (FK pose on the first stroke)
        if (this.tipValid) this.apFrom.copy(this.tipSmooth);
        else this.rig.chalkW.getWorldPosition(this.apFrom);
        this.tipWorld.set(P[0], P[1], P[2]);
        const dist = this.apFrom.distanceTo(this.tipWorld) / s;
        this.apDur = this.calm ? clamp(dist * 1.6, 120, 380) : clamp(dist * 1.1, 90, 280); // ≈ 900 units/s in the air
        this.apT0 = now;
      }
      const u = clamp((now - this.apT0) / this.apDur, 0, 1);
      this.tipWorld.set(P[0], P[1], P[2]);
      this.tipSmooth.lerpVectors(this.apFrom, this.tipWorld, easeInOutCubic(u));
      // a small arc away from the board on the way
      this.rig.root.getWorldDirection(this.v3);
      this.tipSmooth.addScaledVector(this.v3, -10 * s * Math.sin(Math.PI * u));
      if (u >= 1) {
        this.pen = 2; // touch down: the stroke clock starts now
        this.strokeT0 = now;
        this.lastPenAt = now;
        this.tipSmooth.copy(this.tipWorld);
      }
      return (this.tipValid = true);
    }
    // pen on the board: exactly on the stroke, timed by the stroke's own clock
    const n = this.pathTimes.length;
    const st = now - this.strokeT0;
    let i = n - 1;
    let u = 1;
    if (st < this.strokeDur) {
      i = 1;
      while (i < n && this.pathTimes[i] < st) i++;
      if (i >= n) i = n - 1;
      const a = this.pathTimes[i - 1] ?? 0;
      const b = this.pathTimes[i];
      u = b > a ? clamp((st - a) / (b - a), 0, 1) : 1;
    } else this.finish(this.writeDone); // stroke done; the pen stays down until penUp()
    const j = Math.max(0, i - 1);
    this.tipWorld.set(lerp(P[j * 3], P[i * 3], u), lerp(P[j * 3 + 1], P[i * 3 + 1], u), lerp(P[j * 3 + 2], P[i * 3 + 2], u));
    if (!this.calm && st < this.strokeDur) {
      // wrist wobble: ±1.2 units of seeded noise around the true line
      this.tipWorld.x += 1.2 * s * noise1(this.seed + 41, t * 9);
      this.tipWorld.y += 1.2 * s * noise1(this.seed + 43, t * 8.3);
    }
    this.tipSmooth.copy(this.tipWorld);
    this.lastPenAt = now;
    return (this.tipValid = true);
  }

  private solveArm(w: number, t: number, dt: number) {
    if (this.mode !== "board" && !this.tipValid) return;
    const r = this.rig;
    this.root.updateMatrixWorld(true);
    if (this.mode === "board" && !this.stepTip(t, dt)) return;
    // low rows: bend at the hips (planned per stroke, eased)
    this.bend = follow(this.bend, this.pen === 0 && !this.hasLift ? 0 : this.bendPlan, 3, dt);
    // target in the body frame
    const target = r.body.worldToLocal(this.v1.copy(this.tipSmooth));
    const wSide = r.shW.position.x >= 0 ? 1 : -1;
    this.pole.set(wSide * 0.35, -1, -0.5);
    solveTwoBone(this.ik, r.shW.position, target, r.elW.position, r.chalkW.position, this.pole);
    this.q1.copy(r.shW.quaternion).slerp(this.ik.sh, w);
    this.q2.copy(r.elW.quaternion).slerp(this.ik.el, w);
    r.shW.quaternion.copy(this.q1);
    r.elW.quaternion.copy(this.q2);
    if (w > 0.99) {
      r.chalkW.getWorldPosition(this.v3);
      this.debug.ikErr = this.v3.distanceTo(this.tipSmooth) / this.scale();
    } else this.debug.ikErr = 0;
  }

  /** This line's sound has started: open the mouth path, bring in the talk posture, run the deferred gesture. */
  private beginPlayback() {
    if (!this.speaking || this.playing) return;
    this.playing = true;
    this.playT0 = this.now;
    this.appSeen = false;
    this.triedAnalyser = false;
    fadeTo(this.fTalk, 1, this.now, FADE_MS);
    const a = this.speechAudio;
    let left = this.speechDur;
    if (!this.speechClock && a && Number.isFinite(a.duration) && a.duration > 0) left = ((a.duration - a.currentTime) * 1000) / (a.playbackRate || 1);
    this.rearm(this.sayDone, Math.max(0, left) + 4000);
    this.runPendingGesture();
  }

  private runPendingGesture() {
    const name = this.pendingGesture;
    if (!name) return;
    this.pendingGesture = null;
    void this.startGesture(name, CLIPS[name]);
    // the gesture() caller resolves when this clip ends (or is interrupted), like an immediately started one
    const own = this.gestureDone.resolve;
    const caller = this.pendingDone.resolve;
    if (this.pendingDone.timer) clearTimeout(this.pendingDone.timer);
    this.pendingDone.timer = null;
    this.pendingDone.resolve = null;
    this.gestureDone.resolve = () => {
      own?.();
      caller?.();
    };
  }

  private speechAmp(t: number): number {
    if (this.babble) return appMouth.speaking ? appMouth.amp : 0.3 + 0.4 * Math.abs(Math.sin(t * 13) * Math.sin(t * 4.1));
    if (!this.playing) return 0;
    const env = this.speechEnv;
    if (this.speechClock) {
      // captions only / no audio: the app's text mouth if it runs, else our text envelope on the internal clock
      if (appMouth.speaking) {
        this.appSeen = true;
        return appMouth.amp;
      }
      const p = (this.now - this.playT0) / this.speechDur;
      if (this.appSeen || p >= 1) {
        this.endSpeech();
        return 0;
      }
      return env ? sampleTextEnvelope(env, p, t) : 0;
    }
    const a = this.speechAudio;
    if (!a || a.paused) return 0; // paused (barge-in): mouth rests, the line is not over
    const s = this.speechSync;
    if (s?.envelope && s.envelope.length) {
      return envelopeLevel(s.envelope, a.currentTime, (s.leadMs ?? AUDIO_LEAD_MS) * (a.playbackRate || 1), s.stepMs ?? ENV_STEP_MS);
    }
    if (s?.level) return clamp(s.level(), 0, 1);
    if (appMouth.speaking) return appMouth.amp;
    if (!this.triedAnalyser && this.now - this.playT0 >= OWN_ANALYSER_AFTER_MS && typeof window !== "undefined") {
      this.triedAnalyser = true;
      this.speechAnalyser = analyserFor(a);
    }
    if (this.speechAnalyser) return analyserLevel(this.speechAnalyser);
    const d = a.duration;
    return env && Number.isFinite(d) && d > 0 ? sampleTextEnvelope(env, a.currentTime / d, t) : 0;
  }

  private endSpeech(runPending = true) {
    if (this.audioCleanup) {
      this.audioCleanup();
      this.audioCleanup = null;
    }
    const was = this.speaking;
    this.speaking = false;
    this.playing = false;
    this.speechClock = false;
    this.speechAudio = null;
    this.speechAnalyser = null;
    this.speechSync = null;
    this.speechEnv = null;
    if (was) fadeTo(this.fTalk, 0, this.now, 250);
    if (runPending) this.runPendingGesture(); // a gesture that waited for a line that never played still happens
    this.finish(this.sayDone);
  }

  /** Promise resolved by the internal clock (or by a wall-clock safety timeout). */
  private wait(p: Pending, ms: number): Promise<void> {
    return this.waitWall(p, ms + SAFETY_MS);
  }

  private waitWall(p: Pending, wallMs: number): Promise<void> {
    this.finish(p);
    return new Promise<void>((resolve) => {
      p.resolve = resolve;
      p.timer = setTimeout(() => this.onSafety(p), wallMs);
    });
  }

  /** Move a pending promise's wall-clock safety timeout (the promise itself stays). */
  private rearm(p: Pending, wallMs: number) {
    if (!p.resolve) return;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => this.onSafety(p), wallMs);
  }

  private onSafety(p: Pending) {
    if (p === this.walkDone && this.walking) {
      // update() stopped (hidden tab): finish the walk where it was going
      this.walking = false;
      this.root.position.copy(this.wEnd);
      this.facingOverride = null;
      fadeTo(this.fWalk, 0, this.now, 1);
    }
    if (p === this.sayDone && this.speaking) {
      this.endSpeech();
      return;
    }
    this.finish(p);
  }

  private finish(p: Pending) {
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    const r = p.resolve;
    p.resolve = null;
    if (r) r();
  }
}

/**
 * Hip bend (rad) for a stroke whose lowest point is `yLow` (rig units above the feet): none down to
 * 0.55 reach below the shoulder, then up to BEND_MAX at 0.95 reach below it (the lowest row he can write).
 */
export const BEND_MAX = 0.4; // rad, ≈ 23°
export function bendFor(shoulderY: number, reach: number, yLow: number): number {
  const below = shoulderY - yLow - 0.55 * reach;
  return clamp(below / (0.4 * reach), 0, 1) * BEND_MAX;
}
/** Board heights the chalk can reach, in rig units above the feet: [shoulder − 0.95 reach, shoulder + 0.85 reach]. */
export const writeBandOf = (shoulderY: number, reach: number) => ({ low: shoulderY - 0.95 * reach, high: shoulderY + 0.85 * reach });

/** speeds the hand up after the pen touches down and slows it before lifting (inverse of the time→arc map) */
export function invEase(a: number): number {
  // time share needed to reach arc share `a`: 60 % linear + 40 % inverse sine ease (slow at both
  // ends, never stopped), monotonic, 0 → 0 and 1 → 1
  const u = clamp(a, 0, 1);
  return 0.6 * u + (0.4 * Math.acos(1 - 2 * u)) / Math.PI;
}

export function createTutorController(rig: TripoRig, opts: { calm: boolean; seed?: number }): TutorControllerEx {
  return new Controller(rig, opts);
}
