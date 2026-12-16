// The speaking tutor in three.js: the skinned speaking-buddy (finger bones, docs/plan/speaking/model-report.md)
// driven by three layers:
//   - BoardFlow (./boardFlow.ts): walks, turns his back to write, the chalk follows each stroke (two-bone
//     arm IK + hand aim, the chalk stays in his hand), steps aside when a phrase is done;
//   - SpeakingAnimator (./animator.ts): the teen gestures, talking / listening / thinking, finger poses,
//     the board cues (present_board, point_board, ta_da) — shown while he faces the learner and faded
//     out while he faces the board (a gesture asked for meanwhile waits until he turns back);
//   - BoneDriver (./bones.ts): channels + fingers + IK → bones, lip-sync frames and blinks.
// Separate from the board tutors (src/lib/tutor, src/components/characters/glbTutor.ts): nothing here
// changes how they look or move.
//
//   const tutor = await createSpeakingTutor(scene, { boardZ: -260, x: 1300 });   // rig px world (1 unit = 1 px)
//   await tutor.write(strokePoints, 600); tutor.penUp(); …                     // one call per stroke
//   await tutor.finishPhrase(box);          // steps aside, turns to the learner, "ta-da"
//   tutor.presentBoard();                   // "check this out" toward the phrase
//   tutor.playCue("talk_casual"); …         // any cue / alias in cues.ts
//   tutor.update(dt, { talking, amp, listening, thinking, micLevel });   // every frame
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { SPEAKING_CHARACTER, SPEAKING_MODELS, type SpeakingModel, type SpeakingModelId } from "@/config/speaking";
import { C, N_CH } from "@/lib/tutor/gestures";
import { SpeakingAnimator, type PlayCueOptions, type SpeakInput } from "./animator";
import { BoardFlow, type P3 } from "./boardFlow";
import { BoneDriver } from "./bones";
import { BOARD_CUES, isOneShot, resolveCue, type SpeakState } from "./cues";
import { H, HAND_N, HAND_POSES } from "./hands";
import { bindSpeakSkeleton, type SpeakSkeleton } from "./skeleton";

export interface SpeakingTutorOptions {
  model?: SpeakingModelId;
  /** world height (default: the model's own size, ≈ 750 = rig px) */
  height?: number;
  seed?: number;
  /** default: the user's prefers-reduced-motion */
  reducedMotion?: boolean;
  shadows?: boolean;
  /** the board plane z in the parent's space (it faces +Z); default −260 × scale */
  boardZ?: number;
  /** start x in the parent's space */
  x?: number;
  /** how far he stands from the board while writing, model px (default 125) */
  standOff?: number;
}

export interface SpeakingTutorDebug {
  mode: "front" | "board" | "turning";
  frontness: number;
  writeW: number;
  penDown: boolean;
  walking: boolean;
  ikErr: number;
  cue: string | null;
  cueVariant: string | null;
  queued: string | null;
  state: SpeakState;
  mouth: number;
}

export interface SpeakingTutor {
  /** add / move this in your scene (already added to `parent`); position + yaw are driven by the board flow */
  root: THREE.Group;
  model: SpeakingModel;
  skeleton: SpeakSkeleton;
  anim: SpeakingAnimator;
  flow: BoardFlow;
  driver: BoneDriver;
  /** world units per rig px */
  scale: number;
  update(dt: number, input: SpeakInput): void;
  /** any cue in cues.ts (aliases too); false = unknown name. Gestures wait while he faces the board. */
  playCue(name: string, opts?: PlayCueOptions): boolean;
  releaseCue(): void;
  setState(s: SpeakState | null): void;
  /** write one stroke (points in the parent's space, in order) in `ms`; walks + turns to the board first if needed */
  write(points: readonly (THREE.Vector3 | P3)[], ms: number): Promise<void>;
  penUp(): void;
  /** a phrase is written: step aside, turn to the learner, play `cue` (default ta_da; null = none) */
  finishPhrase(box: { min: THREE.Vector3; max: THREE.Vector3 }, cue?: string | null): Promise<void>;
  /** the point the board cues reach / look at (default: the last finished phrase) */
  setAimTarget(p: THREE.Vector3): void;
  /** how far the board cues' hand reaches out, 0.3..1 (1 = the clip's own reach); eased over ≈ 0.2 s */
  setAimReach(k: number): void;
  /** "check this out" toward the phrase (or `target`) */
  presentBoard(target?: THREE.Vector3): boolean;
  /** point at a word (hold: keeps pointing until releaseCue()) */
  pointBoard(target?: THREE.Vector3, opts?: { hold?: boolean }): boolean;
  walkTo(x: number): Promise<void>;
  faceBoard(): Promise<void>;
  faceLearner(): Promise<void>;
  /** the chalk tip in the parent's space (for the ink) */
  chalkTip(out: THREE.Vector3): THREE.Vector3;
  readonly penDown: boolean;
  readonly debug: SpeakingTutorDebug;
  dispose(): void;
}

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<THREE.Object3D>>();
function getLoader() {
  if (!loader) loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/")).setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Load (cached per URL) and check the skinned speaking-tutor GLB; rejects listing every missing bone. */
export function loadSpeakingTemplate(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    p = getLoader()
      .loadAsync(url)
      .then((g) => {
        bindSpeakSkeleton(g.scene, url); // throws with the missing names
        g.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.frustumCulled = false; // a skinned mesh's bounds don't follow the bones
          for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
            if ("roughness" in m && !/^(mouth_|lid_)/.test(o.name)) {
              m.roughness = Math.max(m.roughness ?? 0.85, 0.8);
              m.metalness = 0;
            }
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          }
        });
        return g.scene;
      });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

const prefersReduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const UP = new THREE.Vector3(0, 1, 0);

/** his stance while he faces the board (the gestures fade into this) */
const STANCE = new Float32Array(N_CH);
STANCE[C.lean] = 0.04;
STANCE[C.pOut] = 0.08;
STANCE[C.pElb] = 0.25;
STANCE[C.pFwd] = 0.05;
STANCE[C.wFwd] = 0.55;
STANCE[C.wElb] = 1.25;
STANCE[C.wOut] = 0.15;
/** the chalk pinch: index + thumb (the right hand always holds the chalk) */
const PINCH_KEYS = [H.i1, H.i2, H.i3, H.t1, H.t2, H.t3, H.thumbOut] as const;
/** low rows (model px above his feet): the bend starts below BEND_FROM and is full BEND_RANGE lower */
const BEND_FROM = 330;
const BEND_RANGE = 110;
/** full bend: forward lean (rad) and knee dip (px; the driver turns a negative lift into bent knees) */
const BEND_LEAN = 0.55; // ≈ 31°, only at the very bottom row (the v2 jacket stays closed past 20°)
const BEND_DIP = 40;

/** Build a speaking tutor on an already-loaded template (tests, or a host that preloads). */
export function speakingTutorFrom(template: THREE.Object3D, parent: THREE.Object3D, opts: SpeakingTutorOptions = {}, model: SpeakingModel = SPEAKING_MODELS["speaking-buddy"]): SpeakingTutor {
  const scene = cloneSkinned(template);
  const sk = bindSpeakSkeleton(scene, model.url);
  const root = new THREE.Group();
  root.name = `speaking:${model.id}`;
  const holder = new THREE.Group();
  root.add(holder);
  holder.add(scene);
  const scale = opts.height ? opts.height / sk.height : 1;
  holder.scale.setScalar(scale);
  const shadows = opts.shadows ?? true;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = m.receiveShadow = shadows && !/^(mouth_|lid_|chalk)/.test(o.name);
  });
  parent.add(root);
  // "chalkW": the board stage tracks the chalk hand by this name (src/components/stage/write.ts); it rides on chalkTip
  const chalkMark = new THREE.Object3D();
  chalkMark.name = "chalkW";
  sk.chalkTip.add(chalkMark);
  /** his parent now (a host may re-parent the root, e.g. the stage adds it to its scene) */
  const par = () => root.parent ?? parent;

  const anim = new SpeakingAnimator({ seed: opts.seed ?? (Math.random() * 2 ** 31) >>> 0, reducedMotion: opts.reducedMotion ?? prefersReduced() });
  const flow = new BoardFlow({ scale, boardZ: opts.boardZ ?? -260 * scale, x: opts.x ?? 0, hipH: sk.bones[0].restP.y, standOff: opts.standOff });
  const pose = new Float32Array(N_CH);
  const driver = new BoneDriver(sk, pose);

  // temps
  const toModel = new THREE.Matrix4();
  const tipW = new THREE.Vector3();
  const aimTarget = new THREE.Vector3(0, 450 * scale, flow.boardZ);
  let aimReach = 1;
  let aimReachTo = 1;
  const tmpHand = new Float32Array(HAND_N);
  let extraYaw = 0;
  /** 0..1 how much he bends (knees + lean) for a low row on the board, eased */
  let bend = 0;
  let fw = 1;
  let disposed = false;
  const rootPrev = new THREE.Vector3(opts.x ?? 0, 0, 0);
  const rootVel = new THREE.Vector3();
  const rootVelPrev = new THREE.Vector3();
  const rootAcc = new THREE.Vector3();
  const accSm = new THREE.Vector3();
  const dbg: SpeakingTutorDebug = {
    mode: "front", frontness: 1, writeW: 0, penDown: false, walking: false, ikErr: 0, cue: null, cueVariant: null, queued: null, state: "idle", mouth: -1,
  };

  /** which arm reaches a target: +1 = his left (p), −1 = his right (w), from where he will stand facing the learner */
  const sideOf = (target: THREE.Vector3) => (target.x >= flow.x ? 1 : -1);

  const playCue = (name: string, o?: PlayCueOptions) => {
    const c = resolveCue(name);
    if (!c) return false;
    const opts2: PlayCueOptions = { ...o };
    if (isOneShot(c) && BOARD_CUES.includes(c) && c !== "ta_da") {
      if (opts2.mirror === undefined) opts2.mirror = sideOf(aimTarget) === -1;
    } else if (isOneShot(c) && opts2.mirror === undefined) {
      // one-hand gestures use his free (left) hand: the right one holds the chalk
      opts2.mirror = false;
    }
    return anim.playCue(c, opts2);
  };

  const tutor: SpeakingTutor = {
    root, model, skeleton: sk, anim, flow, driver, scale,
    update(dt, input) {
      if (disposed) return;
      anim.setFacing(flow.frontness > 0.9 && !flow.busy);
      anim.update(dt, input);
      flow.update(dt);
      // the gesture layer fades in / out over the turn (eased, never faster than ~150 ms)
      fw += (flow.frontness - fw) * (1 - Math.exp(-7 * Math.min(dt, 1 / 30)));
      if (Math.abs(fw - flow.frontness) < 1e-3) fw = flow.frontness;
      const f = fw;
      // ── channels: gestures while he faces the learner, the board stance while he faces the board ──
      const ap = anim.pose;
      for (let i = 0; i < N_CH; i++) pose[i] = ap[i] * f + STANCE[i] * (1 - f);
      pose[C.squash] = ap[C.squash];
      // low rows: bend the knees and lean toward the board (his arm alone reaches down to ≈ 260 px above his feet)
      pose[C.lean] += BEND_LEAN * bend;
      pose[C.rootY] -= BEND_DIP * bend;
      // ── hands ──
      const L = driver.handL;
      const R = driver.handR;
      for (let i = 0; i < HAND_N; i++) {
        L[i] = HAND_POSES.relaxed[i] + (anim.handP[i] - HAND_POSES.relaxed[i]) * f;
        R[i] = HAND_POSES.chalk[i] + (anim.handW[i] - HAND_POSES.chalk[i]) * f;
      }
      // the chalk stays pinched between the thumb and index (owner pick: the chalk stays on his hand)
      // A pointing right hand (point_board toward a phrase on his right) frees the index: the chalk stays in the curled
      // middle / ring / pinky under the thumb (the pinched index made the point read as a fist).
      const pointR = anim.aimKind === "point" && anim.aimSide === -1 ? anim.aimW * f * (1 - flow.writeW) : 0;
      const pinch = Math.max(0.85, flow.writeW);
      tmpHand.set(R);
      for (const k of PINCH_KEYS) {
        const w = k === H.i1 || k === H.i2 || k === H.i3 ? pinch * (1 - pointR) : pinch;
        R[k] = tmpHand[k] + (HAND_POSES.chalk[k] - tmpHand[k]) * w;
      }
      if (flow.writeW > 0) for (let i = 0; i < HAND_N; i++) R[i] += (HAND_POSES.chalk[i] - R[i]) * flow.writeW;
      driver.palmL.set(anim.palmP);
      driver.palmR.set(anim.palmW);
      driver.palmL[3] *= f;
      driver.palmR[3] *= f;
      // a clip's wrist bend (v3 rig), faded out while he faces the board; never on the chalk hand while it writes
      driver.wristL[0] = anim.wristP * f;
      driver.wristR[0] = anim.wristW * f * (1 - flow.writeW);
      // ── root: the flow's spot + a half turn toward the board for the board cues ──
      const ang = Math.atan2(aimTarget.x - flow.x, aimTarget.z - flow.z) - flow.yaw;
      const wantYaw = anim.turnW * THREE.MathUtils.clamp(Math.atan2(Math.sin(ang), Math.cos(ang)) * 0.45, -0.75, 0.75);
      extraYaw += (wantYaw - extraYaw) * Math.min(1, dt * 12);
      // x / z / yaw from the flow; y (the feet line) belongs to the host (0 unless it sets one, e.g. the stage)
      root.position.x = flow.x;
      root.position.z = flow.z;
      root.rotation.set(0, flow.yaw + extraYaw, 0);
      root.updateMatrixWorld(true);
      toModel.copy(sk.root.matrixWorld).invert().multiply(par().matrixWorld);
      // ── IK + look targets (model space) ──
      driver.write.w = flow.writeW;
      driver.write.target.set(flow.tip[0], flow.tip[1], flow.tip[2]).applyMatrix4(toModel);
      // the row height above his feet (model px) sets the bend for the next frame (eased: ≈ 170 ms)
      const lowBy = flow.writeW > 0.01 ? THREE.MathUtils.clamp((BEND_FROM - driver.write.target.y) / BEND_RANGE, 0, 1) * flow.writeW : 0;
      bend += (lowBy - bend) * (1 - Math.exp(-12 * Math.min(dt, 1 / 30)));
      driver.aim.w = anim.aimW * f;
      driver.aim.side = anim.aimSide;
      driver.aim.kind = anim.aimKind;
      driver.aim.target.copy(aimTarget).applyMatrix4(toModel);
      aimReach += (aimReachTo - aimReach) * (1 - Math.exp(-12 * Math.min(dt, 1 / 30)));
      driver.aim.reach = aimReach;
      const lookBoard = anim.lookW * f;
      const lookChalk = flow.writeW * 0.9;
      if (lookChalk >= lookBoard) {
        driver.look.w = lookChalk;
        driver.look.target.copy(driver.write.target);
      } else {
        driver.look.w = lookBoard;
        driver.look.target.copy(driver.aim.target);
      }
      Object.assign(driver.legs, flow.legs);
      // time-based softness in the driver (overlap, wrist drag, follow-through) and the root's acceleration (model
      // frame) for the strings, hood and hem
      driver.dt = Math.min(dt, 1 / 20);
      if (dt > 0) {
        rootVel.set((root.position.x - rootPrev.x) / dt, 0, (root.position.z - rootPrev.z) / dt);
        accSm.lerp(rootAcc.subVectors(rootVel, rootVelPrev).divideScalar(dt), 1 - Math.exp(-20 * dt));
        rootVelPrev.copy(rootVel);
        rootPrev.copy(root.position);
        // world (parent) → model axes: undo his yaw (the holder only scales)
        driver.inertia.copy(accSm).applyAxisAngle(UP, -root.rotation.y).divideScalar(scale);
      } else {
        rootPrev.copy(root.position);
        rootVelPrev.set(0, 0, 0);
      }
      driver.mouth = anim.mouth;
      driver.lids = anim.lids;
      driver.update();
      // debug
      dbg.mode = flow.turning ? "turning" : f > 0.5 ? "front" : "board";
      dbg.frontness = f;
      dbg.writeW = flow.writeW;
      dbg.penDown = flow.penDown;
      dbg.walking = flow.walking;
      dbg.ikErr = driver.ikErr;
      dbg.cue = anim.cue;
      dbg.cueVariant = anim.cueVariant;
      dbg.queued = anim.queuedCue;
      dbg.state = anim.state;
      dbg.mouth = anim.mouth;
    },
    playCue,
    releaseCue: () => anim.releaseCue(),
    setState: (s) => anim.setState(s),
    write(points, ms) {
      const pts: P3[] = points.map((p) => (p instanceof THREE.Vector3 ? ([p.x, p.y, p.z] as const) : p));
      return flow.stroke(pts, ms);
    },
    penUp: () => flow.penUp(),
    async finishPhrase(box, cue = "ta_da") {
      aimTarget.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, flow.boardZ);
      const { done } = flow.stepAside(box.min.x, box.max.x);
      await done;
      if (cue) playCue(cue);
    },
    setAimTarget(p) {
      aimTarget.copy(p);
    },
    setAimReach(k) {
      aimReachTo = THREE.MathUtils.clamp(k, 0.3, 1);
    },
    presentBoard(target) {
      if (target) tutor.setAimTarget(target);
      return playCue("present_board");
    },
    pointBoard(target, o) {
      if (target) tutor.setAimTarget(target);
      return playCue("point_board", { hold: o?.hold });
    },
    walkTo: (x) => flow.walkTo(x),
    faceBoard: () => flow.faceBoard(),
    faceLearner: () => flow.faceLearner(),
    chalkTip(out) {
      // driver.tip is in the model frame → the parent's space
      tipW.copy(driver.tip).applyMatrix4(sk.root.matrixWorld);
      return par().worldToLocal(out.copy(tipW));
    },
    get penDown() {
      return flow.penDown;
    },
    debug: dbg,
    dispose() {
      if (disposed) return;
      disposed = true;
      flow.cancel();
      root.removeFromParent();
      // geometry / textures stay with the cached template (shared by every clone)
    },
  };
  tutor.update(0, { talking: false, amp: 0 });
  return tutor;
}

/** Load the configured speaking tutor (SPEAKING_CHARACTER.model) into `parent`. */
export async function createSpeakingTutor(parent: THREE.Object3D, opts: SpeakingTutorOptions = {}): Promise<SpeakingTutor> {
  const model: SpeakingModel = SPEAKING_MODELS[opts.model ?? SPEAKING_CHARACTER.model];
  const template = await loadSpeakingTemplate(model.url);
  return speakingTutorFrom(template, parent, opts, model);
}
