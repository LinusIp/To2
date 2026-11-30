// The animated 3D tutor as a building block that lives in ANY three.js scene — the one code path for
// the lesson (TutorCanvas), the picker hero (TutorHero → TutorCanvas) and games (e.g. 3D Blok minorasi).
//
//   const tutor = await createTutor(scene, "lola", { height: 1.6 });   // world units, feet at y = 0
//   tutor.root.position.set(2, 0, -1);                                  // place / rotate it like any object
//   // every frame:
//   tutor.update(dt, { praiseCount, focusCount, waveCount, speaking, lookAt });
//   // when done:
//   tutor.dispose();
//
// - Same model loading as before: the hinged Tripo GLB (Draco, public/draco/) when the tutor has one,
//   else the box-built voxel rig (makeChar). Same animator (springs, crossfades, lip-sync, blinks).
// - It adds NO lights: the host scene owns its lights (and its one shadow-casting light). To match the
//   lesson's look, use addTutorLights() / TUTOR_TONE below.
// - World mode (default): `height` world units tall (default 1), feet at y = 0, facing +Z, casts and
//   receives shadows. Stage mode (`view` given): the lesson's 1600×900 stage pixels, identity transform.
import * as THREE from "three";
import { getCharacter } from "@/config/characters";
import { mouth } from "@/lib/audio/lipsync";
import type { Speech } from "@/lib/audio/player";
import { FLOOR, FRONT_YAW, TutorAnimator, newInput, setFaceUpdater, type AnimInput, type AnimView, type Emotion } from "./anim/animator";
import { makeChar, updateFace, type VoxelChar } from "./voxel";
import { hasGlb, loadGlb, makeGlbChar, releaseGlb } from "./glbTutor";

setFaceUpdater(updateFace);

/** What a host passes every frame (all optional; counters: bump by 1 to trigger once). */
export interface TutorInput {
  /** +1 → the tutor's praise move (Blokbek thumbs-up, Lola wave, Ziyo double jump) */
  praiseCount?: number;
  /** +1 → point at `focus` (world point) for ~1.5 s — world mode only; or a board element in stage mode */
  focusCount?: number;
  /** +1 → wave hello (any tutor) */
  waveCount?: number;
  /** the Speech playing this tutor's line (speak() in src/lib/audio/player): lip-sync while it plays */
  speaking?: Speech | null;
  /** turn to face this world point (around Y); null/undefined → face +Z of `root` */
  lookAt?: THREE.Vector3 | null;
  emotion?: Emotion;
  listening?: boolean;
  thinking?: boolean;
}

export interface Tutor {
  /** add, move and rotate this in your scene (createTutor already added it to `parent`) */
  root: THREE.Group;
  /** world height of the tutor (world mode), or its height in stage px (stage mode) */
  height: number;
  /** advanced: the rig and the animator (state, speed, reducedMotion…) */
  ch: VoxelChar;
  anim: TutorAnimator;
  /** one frame of animation from simple inputs (world mode) */
  update(dt: number, input?: TutorInput): void;
  /** one frame from a full animator input (the lesson stage: chalk tip, rest spot, …) */
  step(dt: number, inp: AnimInput, view?: AnimView): void;
  /**
   * Remove it from the scene and free its own geometries/materials/textures. The GLB model stays cached
   * for the next tutor (they share GPU data); `releaseModel: true` frees that too.
   */
  dispose(opts?: { releaseModel?: boolean }): void;
}

export interface CreateTutorOptions {
  /** world mode: height in world units (default 1) */
  height?: number;
  /** world mode: cast + receive shadows (default true; the host's light must have castShadow on) */
  shadows?: boolean;
  /** stage mode (the lesson): animate in stage px for this view; the transform stays identity */
  view?: AnimView;
  /** load a model instead of public/models/tripo/<id>.glb (tests) */
  load?: (id: string) => Promise<THREE.Group>;
}

/** The view the animator uses in world mode: one tutor standing at x = 0. */
const WORLD_VIEW: AnimView = { x0: -500, w: 1000, s: 1, frontX: 0 };

export async function createTutor(parent: THREE.Object3D, id: string, opts: CreateTutorOptions = {}): Promise<Tutor> {
  const stage = !!opts.view;
  const view = opts.view ?? WORLD_VIEW;
  const root = new THREE.Group();
  root.name = `tutor:${id}`;
  // the rig lives in `holder`: in world mode it maps stage px → world units, feet to y = 0, faces +Z
  const holder = new THREE.Group();
  root.add(holder);

  const cfg = getCharacter(id).voxel;
  let ch: VoxelChar | null = null;
  const load = opts.load ?? (hasGlb(id) ? loadGlb : null);
  if (load) {
    try {
      ch = makeGlbChar(await load(id), cfg, holder);
    } catch (e) {
      console.warn("[tutor] GLB failed, using voxel rig", e);
    }
  }
  if (!ch) ch = makeChar(cfg, holder, false);

  // height of the rig at rest, in rig px (GLB tutors ~750, the box rig ~650)
  ch.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ch.root);
  const rigH = Math.max(1, box.max.y - box.min.y);
  const height = stage ? rigH * view.s : (opts.height ?? 1);

  if (!stage) {
    const k = height / rigH;
    holder.scale.setScalar(k);
    holder.position.y = -(900 - FLOOR) * k; // the animator stands the feet on stage y = FLOOR
    const shadows = opts.shadows ?? true;
    ch.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = shadows;
        m.receiveShadow = shadows;
      }
    });
  }
  parent.add(root);

  const anim = new TutorAnimator(ch, id, view);
  const inp = newInput();
  anim.prime(inp);
  const local = new THREE.Vector3();
  const rig = ch;

  return {
    root,
    height,
    ch: rig,
    anim,
    step(dt, i, v) {
      anim.update(dt, i, v ?? view);
    },
    update(dt, input = {}) {
      const talking = !!input.speaking && mouth.speaking;
      inp.talking = talking;
      inp.amp = talking ? mouth.amp : 0;
      inp.listening = !!input.listening;
      inp.thinking = !!input.thinking;
      inp.emotion = input.emotion ?? "neutral";
      inp.tipActive = false;
      inp.praiseCount = input.praiseCount ?? inp.praiseCount;
      inp.focusCount = input.focusCount ?? inp.focusCount;
      inp.waveCount = input.waveCount ?? inp.waveCount;
      inp.restX = view.frontX;
      anim.update(dt, inp, view);
      if (!stage) {
        // face +Z (undo the lesson's 3/4 turn toward the board), or turn toward lookAt around Y
        let yaw = -FRONT_YAW;
        if (input.lookAt) {
          local.copy(input.lookAt);
          root.worldToLocal(local);
          if (local.x * local.x + local.z * local.z > 1e-8) yaw += Math.atan2(local.x, local.z);
        }
        holder.rotation.y = yaw;
      }
    },
    dispose(o) {
      rig.dispose();
      root.removeFromParent();
      if (o?.releaseModel) void releaseGlb(id);
    },
  };
}

// ── the lesson's light (M6), for hosts that want the same look ───────────────────────────────────
// The tutors' textures carry painted shading, so a soft rig: a raised near-white hemisphere, a soft key,
// a cool fill and a rim, through Neutral tone mapping. Intensities are ×π (three.js physical lights).

export type LightName = "aces" | "neutral" | "agx";
export interface LightPreset {
  tone: LightName;
  exposure: number;
  /** hemisphere sky / ground colour and intensity */
  sky: number;
  ground: number;
  hemi: number;
  keyColor: number;
  key: number;
  fill: number;
  rim: number;
}
const WARM = { sky: 0xfff1dc, ground: 0x6a5440, keyColor: 0xffe0b5 }; // the pre-M6 colours
/** "neutral" is the lesson; "aces" = before M6; "agx" = three.js AgX (greyer than the Blender portraits) */
export const LESSON_LIGHT: Record<LightName, LightPreset> = {
  aces: { tone: "aces", exposure: 1.05, ...WARM, hemi: 0.95, key: 1.25, fill: 0.32, rim: 0.35 },
  neutral: { tone: "neutral", exposure: 1.18, sky: 0xf7f6f3, ground: 0x8a8580, hemi: 1.45, keyColor: 0xfff3e4, key: 0.6, fill: 0.32, rim: 0.4 },
  agx: { tone: "agx", exposure: 1.3, sky: 0xf4f5ff, ground: 0x8c8278, hemi: 1.45, keyColor: 0xfff3e4, key: 0.6, fill: 0.32, rim: 0.4 },
};

/** Set the renderer's tone mapping + exposure for a preset (default: the lesson's). */
export function applyTutorTone(renderer: THREE.WebGLRenderer, preset: LightPreset = LESSON_LIGHT.neutral) {
  renderer.toneMapping = preset.tone === "aces" ? THREE.ACESFilmicToneMapping : preset.tone === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
  renderer.toneMappingExposure = preset.exposure;
}

/**
 * Add the lesson's lights to a scene (hemisphere + key + fill + rim) and return them. Directions are in
 * the lesson's stage px (key from the upper left front); `scale` shrinks the positions for a world-unit
 * scene. Shadows are the host's choice: e.g. `lights.key.castShadow = true` + set its shadow camera.
 */
export function addTutorLights(scene: THREE.Object3D, preset: LightPreset = LESSON_LIGHT.neutral, scale = 1) {
  const PI = Math.PI;
  const hemi = new THREE.HemisphereLight(preset.sky, preset.ground, preset.hemi * PI);
  const key = new THREE.DirectionalLight(preset.keyColor, preset.key * PI);
  key.position.set(-700 * scale, 900 * scale, 900 * scale);
  const fill = new THREE.DirectionalLight(0x9fc3ff, preset.fill * PI);
  fill.position.set(900 * scale, 200 * scale, 600 * scale);
  const rim = new THREE.DirectionalLight(0xffffff, preset.rim * PI);
  rim.position.set(300 * scale, 600 * scale, -900 * scale);
  scene.add(hemi, key, fill, rim);
  return { hemi, key, fill, rim };
}
