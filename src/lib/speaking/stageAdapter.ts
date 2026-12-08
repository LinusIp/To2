// The speaking tutor (speaking-buddy, a skinned model) behind the classroom stage's TutorController interface
// (src/lib/tutor/controller.ts), so speaking lessons run on the same stage + lesson runner as the maths lessons.
//
// The stage (src/components/stage/scene3d.ts setTutor) scales `root` by TUTOR_HEIGHT / height, puts it at the front
// spot, sets root.position.y every frame (the feet line: towards the board is up the screen) and draws the shadow at
// root.position. So:
//   - he is built at TUTOR_HEIGHT world px (the skinned model's holder carries the scale) and reports that height:
//     the stage's own root scale is 1 and every distance of his board flow is already in world px;
//   - his board flow moves root.position.x / .z (walks, sidesteps): the shadow follows him; y stays the stage's;
//   - stage points (world) go into his parent's space (the stage's scene: the same numbers);
//   - his board plane is the stage's (BOARD_Z), and "chalkW" (on his chalk tip) lets the stage's writer wait for his hand.
// Gestures and lesson events become his cues (gestureCue / eventCue below); lesson cue lines reach playCue via cue().
import * as THREE from "three";
import { BOARD_Z, SPOTS_IMG, TUTOR_HEIGHT } from "@/components/stage/geometry";
import { mouth as appMouth } from "@/lib/audio/lipsync";
import type { GestureName, LessonEvent, LookTarget, SaySync, TutorAnchors, TutorControllerEx, TutorDebug } from "@/lib/tutor/controller";
import {
  AUDIO_LEAD_MS, ENV_STEP_MS, analyserFor, analyserLevel, envelopeLevel, estimateSpeechMs, sampleTextEnvelope, textEnvelope,
} from "@/lib/tutor/lipsync";
import { resolveCue, type CueName } from "./cues";
import { createSpeakingTutor, type SpeakingTutor, type SpeakingTutorOptions } from "./speakingTutor";

// ── pure mapping (unit-tested) ────────────────────────────────────────────────────────────────

export interface CuePlay {
  cue: string;
  hold?: boolean;
}

/**
 * The stage's gesture names → his cues. `atBoard` = the line looks at the board (a "point" then points at the
 * phrase; to the learner it is an open palm, "your turn"). Kid-safe and never mocking: a gentle "encourage" is a nod.
 */
export function gestureCue(g: GestureName, atBoard: boolean): CuePlay {
  switch (g) {
    case "wave":
      return { cue: "wave" };
    case "point":
      return atBoard ? { cue: "point_board" } : { cue: "point_to_you" };
    case "thumbsUp":
      return { cue: "thumbs_up" };
    case "cheer":
      return { cue: "clap" };
    case "celebrate":
      return { cue: "celebrate" };
    case "think":
      return { cue: "think" };
    case "ponder":
      return { cue: "think", hold: true };
    case "nod":
      return { cue: "nod" };
    case "shake":
      return { cue: "head_shake" };
    case "shrug":
      return { cue: "shrug" };
    case "encourage":
      return { cue: "nod" };
  }
}

/** praise after a right answer (picked in turn) and the gentle reaction after a miss */
export const PRAISE_CUES = ["thumbs_up", "clap", "nod"] as const;
export const GENTLE_CUE = "nod";

/** a lesson event → the cue he plays for it (null = a state change only) */
export function eventCue(e: LessonEvent, k = 0): CuePlay | null {
  switch (e) {
    case "askQuestion":
      return { cue: "point_to_you" };
    case "answerRight":
      return { cue: PRAISE_CUES[k % PRAISE_CUES.length] };
    case "answerWrong":
      return { cue: GENTLE_CUE };
    // writeEnd: none. The runner steps him aside at once (toFront); a ta-da there threw his arms up over the text he
    // had just written (owner, 5 Dec: the tutor steps aside from the board). The line after it plays its own cue.
    default:
      return null;
  }
}

/**
 * The chalk heights he reaches, in world px above his feet at `scale` world px per model px. Measured on his
 * skeleton: the arm alone reaches 260–640 model px; bending (knees + lean, speakingTutor.ts) adds ≈ 70 below.
 */
export function speakingWriteBand(scale: number) {
  return { low: 195 * scale, high: 640 * scale };
}

/** a stage walk target: the wall under the board (a step along it) or anywhere else (back to the front) */
export const isBoardSpot = (spotY: number) => Math.abs(spotY + SPOTS_IMG.board.y) < 2;

// ── the controller ────────────────────────────────────────────────────────────────────────────

/** how long a say() waits for its sound to start (TTS fetch + decode), as the board controller */
const ARM_MS = 15000;
const OWN_ANALYSER_AFTER_MS = 120;
/** wall-clock safety on every promise, so a lesson never hangs if frames stop (hidden tab) */
const SAFETY_MS = 2500;
/** one "ponder" lasts this long (the runner repeats it while it waits) */
const PONDER_MS = 2200;
/** on the stage he stands a little closer to the board than on the dev page: every row from top to bottom is in reach */
export const STAGE_STAND_OFF = 110;
/**
 * At the front spot the board cues (present_board, point_board) keep the hand this close (share of the clip's reach):
 * the arm still points at the board but bends, so the hand never reaches over the chalk he stands clear of.
 */
export const FRONT_AIM_REACH = 0.5;
/** he is at the front (not at the wall under the board): feet below the midpoint, as the stage's front-safe rule */
export const isAtFront = (rootY: number) => -rootY > (SPOTS_IMG.front.y + SPOTS_IMG.board.y) / 2;
/**
 * At the front spot (owner, 5 Dec: he steps aside so the board is fully readable) the clips that reach past the stage's
 * front envelope (tutorEnvelope.ts: the stage picks the spot so that envelope covers no chalk) become calm ones. Measured
 * on his skeleton (stageAdapter.test.ts "front spot"): wave / celebrate / ta_da / point_away swing an arm out or up
 * (≈ 280–330 px right of his feet), cup_ear and phone_call hold an elbow out at chest height (≈ 270 px).
 */
export const FRONT_CUE: Readonly<Partial<Record<CueName, CueName>>> = {
  wave: "nod",
  celebrate: "thumbs_up",
  ta_da: "thumbs_up",
  point_away: "point_to_you",
  cup_ear: "point_to_you",
  phone_call: "nod",
};

const wallCap = <T>(p: Promise<T>, ms: number) => Promise.race([p.then(() => undefined), new Promise<void>((r) => setTimeout(r, ms))]);

export interface SpeakingStageController extends TutorControllerEx {
  /** a lesson cue line (speaking scripts: wave, present_board, point_board, ta_da…); unknown names are ignored */
  cue(name: string, fallback?: GestureName): Promise<void>;
  readonly tutor: SpeakingTutor;
}

export function speakingStageController(t: SpeakingTutor, opts: { calm: boolean }): SpeakingStageController {
  const root = t.root;
  const par = () => root.parent;
  const v = new THREE.Vector3();
  let calm = opts.calm;
  let now = 0; // internal clock (ms)
  let disposed = false;
  let lookBoard = false;
  let writing = false;
  let asking = false;
  let praiseK = 0;
  let holding: string | null = null;
  // the phrase written since writeStart (parent space)
  const box = { min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity) };
  const anchors = { learner: new THREE.Vector3(0, 0, 3000), board: new THREE.Vector3(), hasBoard: false };

  // ── speech (the board controller's lip-sync order: envelope, level, app mouth, own analyser, caption text) ──
  let gen = 0;
  let speaking = false; // a say() is armed
  let playing = false;
  let clock = false; // captions only: the text envelope on our clock
  let babble = false; // speakStart without a say()
  let audio: HTMLAudioElement | null = null;
  let sync: SaySync | null = null;
  let env: Float32Array | null = null;
  let dur = 0;
  let playT0 = 0;
  let appWas = false;
  let appSeen = false;
  let analyser: AnalyserNode | null = null;
  let triedAnalyser = false;
  let cleanup: (() => void) | null = null;
  let sayDone: (() => void) | null = null;

  const endSpeech = () => {
    cleanup?.();
    cleanup = null;
    speaking = playing = clock = false;
    audio = null;
    sync = null;
    env = null;
    analyser = null;
    const d = sayDone;
    sayDone = null;
    d?.();
  };
  const beginPlayback = () => {
    if (!speaking || playing) return;
    playing = true;
    playT0 = now;
    appSeen = false;
    triedAnalyser = false;
    releaseHold();
  };
  const speechAmp = (tSec: number): number => {
    if (babble) return appMouth.speaking ? appMouth.amp : 0.3 + 0.4 * Math.abs(Math.sin(tSec * 13) * Math.sin(tSec * 4.1));
    if (!playing) return 0;
    if (clock) {
      if (appMouth.speaking) {
        appSeen = true;
        return appMouth.amp;
      }
      const p = (now - playT0) / dur;
      if (appSeen || p >= 1) {
        endSpeech();
        return 0;
      }
      return env ? sampleTextEnvelope(env, p, tSec) : 0;
    }
    const a = audio;
    if (!a || a.paused) return 0; // paused (barge-in): the mouth rests, the line is not over
    const s = sync;
    if (s?.envelope && s.envelope.length) return envelopeLevel(s.envelope, a.currentTime, (s.leadMs ?? AUDIO_LEAD_MS) * (a.playbackRate || 1), s.stepMs ?? ENV_STEP_MS);
    if (s?.level) return THREE.MathUtils.clamp(s.level(), 0, 1);
    if (appMouth.speaking) return appMouth.amp;
    if (!triedAnalyser && now - playT0 >= OWN_ANALYSER_AFTER_MS && typeof window !== "undefined") {
      triedAnalyser = true;
      analyser = analyserFor(a);
    }
    if (analyser) return analyserLevel(analyser);
    const d = a.duration;
    return env && Number.isFinite(d) && d > 0 ? sampleTextEnvelope(env, a.currentTime / d, tSec) : 0;
  };

  // ── cues ──
  const releaseHold = () => {
    if (!holding) return;
    holding = null;
    t.releaseCue();
  };
  const playCue = (c: CuePlay): Promise<void> => {
    if (disposed) return Promise.resolve();
    const asked = resolveCue(c.cue);
    if (!asked) return Promise.resolve();
    const name = isAtFront(root.position.y) ? (FRONT_CUE[asked] ?? asked) : asked;
    if (c.hold && holding === name) return new Promise((r) => setTimeout(r, PONDER_MS)); // still holding: just wait
    releaseHold();
    if (name === "present_board" || name === "point_board") {
      if (box.max.x > box.min.x) t.setAimTarget(v.addVectors(box.min, box.max).multiplyScalar(0.5));
      else if (anchors.hasBoard) t.setAimTarget(anchors.board);
    }
    if (!t.playCue(name, { hold: c.hold })) return Promise.resolve();
    if (c.hold) {
      holding = name;
      return new Promise((r) => setTimeout(r, PONDER_MS));
    }
    return new Promise((r) => setTimeout(r, 1700)); // ≈ a clip (the lesson never waits on it for long)
  };

  const toParent = (p: THREE.Vector3, out: THREE.Vector3) => {
    out.copy(p);
    const P = par();
    if (P) {
      P.updateWorldMatrix(true, false);
      P.worldToLocal(out);
    }
    return out;
  };

  const debug: TutorDebug = { mode: "front", talking: false, walking: false, turning: false, gesture: null, mouth: -1, blinking: false, look: "learner", yaw: 0, amp: 0, penDown: false, ikErr: 0 };
  const input = { talking: false, amp: 0, listening: false, thinking: false, micLevel: 0 };

  const ctl: SpeakingStageController = {
    root,
    tutor: t,
    debug,

    update(dtIn) {
      if (disposed) return;
      const dt = Math.min(Math.max(dtIn, 0), 1 / 30);
      if (dt <= 0) return;
      now += dt * 1000;
      if (speaking && !playing && appMouth.speaking && !appWas) beginPlayback();
      appWas = appMouth.speaking;
      const amp = speechAmp(now / 1000);
      input.talking = playing || babble;
      input.amp = amp;
      input.listening = asking && !input.talking && !writing;
      t.setAimReach(isAtFront(root.position.y) ? FRONT_AIM_REACH : 1);
      t.update(dt, input);
      const d = t.debug;
      debug.mode = d.mode === "board" ? "board" : "front";
      debug.talking = input.talking;
      debug.walking = d.walking;
      debug.turning = d.mode === "turning";
      debug.mouth = d.mouth;
      debug.amp = amp;
      debug.penDown = d.penDown;
      debug.ikErr = d.ikErr;
      debug.yaw = root.rotation.y;
      debug.look = lookBoard ? "board" : "learner";
    },

    say(text, a, s) {
      endSpeech();
      const g = ++gen;
      speaking = true;
      playing = false;
      clock = false;
      babble = false;
      env = textEnvelope(text);
      audio = a ?? null;
      sync = s ?? null;
      dur = estimateSpeechMs(text);
      appWas = appMouth.speaking; // only a rising edge counts
      const done = wallCap(new Promise<void>((r) => (sayDone = r)), ARM_MS + dur + SAFETY_MS);
      if (a) {
        const onPlaying = () => g === gen && beginPlayback();
        const onEnd = () => g === gen && playing && !clock && endSpeech();
        const onError = () => g === gen && (playing || !s) && endSpeech();
        a.addEventListener("playing", onPlaying);
        a.addEventListener("ended", onEnd);
        a.addEventListener("emptied", onEnd);
        a.addEventListener("error", onError);
        cleanup = () => {
          a.removeEventListener("playing", onPlaying);
          a.removeEventListener("ended", onEnd);
          a.removeEventListener("emptied", onEnd);
          a.removeEventListener("error", onError);
        };
        if (!a.paused && !a.ended && a.currentTime < 0.25) beginPlayback();
      } else if (!s) {
        clock = true;
        beginPlayback();
      }
      s?.started?.then(
        (ms) => {
          if (g !== gen || playing) return;
          if (a && !a.paused && !a.ended) beginPlayback();
          else if (ms > 0) {
            dur = ms;
            clock = true;
            beginPlayback();
          } else endSpeech();
        },
        () => {},
      );
      s?.ended?.then(
        () => g === gen && endSpeech(),
        () => {},
      );
      return done;
    },

    lookAt(target: LookTarget) {
      lookBoard = target === "board";
    },

    gesture(name) {
      return playCue(gestureCue(name, lookBoard));
    },

    cue(name, fallback) {
      if (resolveCue(name)) return playCue({ cue: name });
      // "write_board" and other script-only names: the stage's write path does the motion; else the old gesture
      return fallback ? ctl.gesture(fallback) : Promise.resolve();
    },

    walkTo(spot) {
      if (disposed) return Promise.resolve();
      toParent(spot, v);
      const flow = t.flow;
      const dx = Math.abs(v.x - flow.x);
      // a short step along the board while writing: his own follow keeps the chalk in reach (a walk would drop the arm)
      if (writing && dx < 200 * t.scale) return Promise.resolve();
      if (dx < 2) return Promise.resolve();
      let p: Promise<void>;
      if (!writing && !isBoardSpot(spot.y) && flow.yaw !== 0) {
        // back to the front: turn to the learner first, then walk (never backwards across the room)
        void t.faceLearner();
        p = t.walkTo(v.x);
      } else {
        p = t.walkTo(v.x);
        // to the wall under the board: turn to it on arrival, so the chalk can start with the voice
        if (!writing && isBoardSpot(spot.y)) void t.faceBoard();
      }
      return wallCap(p, 600 + (dx / t.scale) * 6 + SAFETY_MS);
    },

    write(path, ms) {
      if (disposed || !path.length) return Promise.resolve();
      const pts = path.map((p) => {
        const q = toParent(p, new THREE.Vector3());
        box.min.min(q);
        box.max.max(q);
        return q;
      });
      if (!writing) ctl.event("writeStart");
      // the stage paces the strokes (it waits for the hand): a new stroke replaces the one in progress
      t.flow.dropStrokes();
      return wallCap(t.write(pts, ms), ms + 4000 + SAFETY_MS);
    },

    penUp() {
      t.penUp();
    },

    event(e) {
      switch (e) {
        case "speakStart":
          releaseHold();
          if (!speaking) babble = true;
          break;
        case "speakEnd":
          babble = false;
          if (speaking) endSpeech();
          break;
        case "writeStart":
          if (!writing) {
            box.min.set(Infinity, Infinity, Infinity);
            box.max.set(-Infinity, -Infinity, -Infinity);
          }
          writing = true;
          asking = false;
          releaseHold();
          t.setState(null);
          if (t.flow.yaw === 0 && !t.flow.busy) void t.faceBoard();
          break;
        case "writeEnd": {
          if (!writing) break;
          writing = false;
          t.penUp();
          if (box.max.x > box.min.x) t.setAimTarget(v.addVectors(box.min, box.max).multiplyScalar(0.5));
          void t.faceLearner();
          break;
        }
        case "askQuestion":
          asking = true;
          void playCue(eventCue("askQuestion")!);
          break;
        case "answerRight":
          asking = false;
          void playCue(eventCue("answerRight", praiseK++)!);
          break;
        case "answerWrong":
          asking = false;
          void playCue(eventCue("answerWrong")!);
          break;
        case "idle":
          asking = false;
          babble = false;
          releaseHold();
          if (speaking) endSpeech();
          t.setState(null);
          lookBoard = false;
          break;
      }
    },

    setCalm(c) {
      calm = c;
      t.anim.reducedMotion = c;
    },

    setAnchors(a: TutorAnchors) {
      if (a.learner) anchors.learner.copy(a.learner);
      if (a.board) {
        anchors.board.copy(a.board);
        anchors.hasBoard = true;
        if (!(box.max.x > box.min.x)) t.setAimTarget(toParent(a.board, v));
      }
    },

    writeBand() {
      return speakingWriteBand(t.scale);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      endSpeech();
      t.flow.cancel();
      t.dispose();
    },
  };
  return ctl;
}

/** what SPEAKING_TUTOR_3D.load resolves: his controller and his height (world px: the stage's root scale stays 1) */
export async function loadForStage(calm: boolean, opts: SpeakingTutorOptions = {}): Promise<{ ctl: SpeakingStageController; height: number }> {
  const parent = new THREE.Group(); // the stage re-parents the root into its scene (same space: identity)
  const t = await createSpeakingTutor(parent, {
    height: TUTOR_HEIGHT,
    boardZ: BOARD_Z,
    x: SPOTS_IMG.front.x,
    standOff: STAGE_STAND_OFF,
    reducedMotion: calm || undefined,
    shadows: false, // the stage draws its own floor shadow
    ...opts,
  });
  return { ctl: speakingStageController(t, { calm }), height: TUTOR_HEIGHT };
}
