// The speaking tutor in three.js: load a hinged GLB (same node names as the board tutors,
// public/models/tripo/README.md), drive it with the SpeakingAnimator, write the pose + face to it.
// Self-contained: it doesn't touch the board tutors' loader, animator, IK or chalk (no chalk mesh is
// made, chalkW is optional), so nothing here can change how the lesson tutors look or move.
//
//   const tutor = await createSpeakingTutor(scene, { height: 1.6 });   // world units, feet at y = 0, faces +Z
//   tutor.playCue("wave");                                             // any cue / alias from cues.ts
//   tutor.playCue("think", { hold: true }); … tutor.releaseCue();       // held until the line / wait ends
//   // every frame:
//   tutor.update(dt, { talking, amp, listening, thinking, micLevel });
//   tutor.dispose();
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { SPEAKING_CHARACTER, SPEAKING_MODELS, type SpeakingModel, type SpeakingModelId } from "@/config/speaking";
import { C } from "@/lib/tutor/gestures";
import { SpeakingAnimator, type SpeakInput } from "./animator";
import type { SpeakState } from "./cues";

/** Nodes the speaking tutor needs (the board tutors' list minus the chalk tip). */
export const SPEAK_NODES = [
  "tutor", "body", "head", "legL", "legR", "shW", "elW", "shP", "elP",
  "mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R",
] as const;

export interface SpeakRig {
  root: THREE.Object3D;
  body: THREE.Object3D;
  head: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  shP: THREE.Object3D;
  elP: THREE.Object3D;
  shW: THREE.Object3D;
  elW: THREE.Object3D;
  mouthRest: THREE.Object3D;
  mouths: THREE.Object3D[];
  lids: THREE.Object3D[];
  /** rig units (stage px, ≈ 750 tall) */
  height: number;
  /** hip height: lean pivots here so the feet stay planted */
  hipH: number;
  bodyRest: THREE.Vector3;
}

let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<THREE.Object3D>>();
function getLoader() {
  if (!loader) loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/")).setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Load (cached per URL) a hinged speaking-tutor GLB. Rejects on a 404 or missing nodes. */
export function loadSpeakTemplate(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    p = getLoader()
      .loadAsync(url)
      .then((g) => {
        const missing = SPEAK_NODES.filter((n) => !g.scene.getObjectByName(n));
        if (missing.length) throw new Error(`${url} is missing nodes: ${missing.join(", ")}`);
        g.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
            if ("roughness" in m) {
              m.roughness = 0.85;
              m.metalness = 0;
            }
            if (m.map) {
              m.map.colorSpace = THREE.SRGBColorSpace;
              if (/^(mouth_|lid_)/.test(o.name) || /^(mouth_|lid_)/.test(o.parent?.name ?? "")) {
                m.map.magFilter = THREE.NearestFilter; // pixel-art face frames stay crisp
                m.map.needsUpdate = true;
              }
            }
          }
          mesh.frustumCulled = false; // hinged parts swing; never pop out
        });
        return g.scene;
      });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** One clone of a loaded template as a SpeakRig. */
export function speakRigFrom(template: THREE.Object3D): SpeakRig {
  const root = template.clone(true).getObjectByName("tutor");
  if (!root) throw new Error("missing node tutor");
  root.removeFromParent();
  const g = (n: string) => {
    const o = root.getObjectByName(n);
    if (!o) throw new Error(`missing node ${n}`);
    return o;
  };
  for (const n of ["body", "head", "legL", "legR", "shW", "elW", "shP", "elP"]) g(n).quaternion.identity();
  const mouthRest = g("mouth_rest");
  const mouths = [g("mouth_0"), g("mouth_1"), g("mouth_2"), g("mouth_3")];
  const lids = [g("lid_L"), g("lid_R")];
  mouthRest.visible = true;
  mouths.forEach((m) => (m.visible = false));
  lids.forEach((l) => (l.visible = false));
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const height = Number.isFinite(box.max.y) ? box.max.y - Math.min(0, box.min.y) : 750;
  const legL = g("legL");
  return {
    root, body: g("body"), head: g("head"), legL, legR: g("legR"),
    shP: g("shP"), elP: g("elP"), shW: g("shW"), elW: g("elW"),
    mouthRest, mouths, lids, height,
    hipH: Math.max(100, legL.position.y),
    bodyRest: g("body").position.clone(),
  };
}

/** Write a pose (channels C) and the face to the rig. Same conventions as the board tutor's applyPose. */
export function applySpeakPose(r: SpeakRig, p: Float32Array, mouth: number, lids: boolean, tune?: Pick<SpeakingModel, "armScale" | "headScale">) {
  const as = tune?.armScale ?? 1;
  const hs = tune?.headScale ?? 1;
  const lean = p[C.lean];
  const roll = p[C.roll];
  const h = r.hipH;
  // lean pivots at the hips (the body origin is at the feet), legs counter-rotate: the feet stay planted
  r.body.position.set(r.bodyRest.x, r.bodyRest.y + p[C.rootY] + h * (1 - Math.cos(lean)), r.bodyRest.z - h * Math.sin(lean));
  r.body.rotation.set(lean, p[C.twist], roll);
  const sy = 1 + p[C.squash];
  const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
  r.body.scale.set(sxz, sy, sxz);
  r.head.rotation.set(p[C.headPitch] * hs, p[C.headYaw] * hs, p[C.headRoll] * hs);
  const pSide = r.shP.position.x >= 0 ? 1 : -1;
  const wSide = r.shW.position.x >= 0 ? 1 : -1;
  r.shP.rotation.set(-p[C.pFwd] * as, 0, pSide * p[C.pOut] * as);
  r.elP.rotation.set(-p[C.pElb] * as, 0, pSide * p[C.pElbIn] * as);
  r.shW.rotation.set(-p[C.wFwd] * as, 0, wSide * p[C.wOut] * as);
  r.elW.rotation.set(-p[C.wElb] * as, 0, wSide * p[C.wElbIn] * as);
  const lSide = r.legL.position.x >= 0 ? 1 : -1;
  const rSide = r.legR.position.x >= 0 ? 1 : -1;
  // weight shift: the body rolls, the legs roll back so they stay near vertical
  r.legL.rotation.set(-(p[C.legL] + lean), 0, lSide * p[C.legLOut] - roll * 0.8);
  r.legR.rotation.set(-(p[C.legR] + lean), 0, rSide * p[C.legROut] - roll * 0.8);
  // face
  const m = Math.min(3, Math.round(mouth));
  r.mouthRest.visible = m < 0;
  for (let i = 0; i < r.mouths.length; i++) r.mouths[i].visible = i === m;
  for (const l of r.lids) l.visible = lids;
}

export interface SpeakingTutor {
  /** add / move / rotate this in your scene (already added to `parent`) */
  root: THREE.Group;
  /** which model loaded (the config's model, or its fallback) */
  model: SpeakingModel;
  rig: SpeakRig;
  anim: SpeakingAnimator;
  height: number;
  update(dt: number, input: SpeakInput): void;
  /** play a cue by any name in cues.ts (aliases too); false = unknown name, ignored */
  playCue(name: string, opts?: { hold?: boolean }): boolean;
  /** end of a line: a held cue (think, phone_call) plays out, a base cue's state is released */
  releaseCue(): void;
  /** force a base state; null = follow the input flags again */
  setState(s: SpeakState | null): void;
  dispose(): void;
}

export interface CreateSpeakingOptions {
  /** model id from SPEAKING_MODELS (default: SPEAKING_CHARACTER.model, then .fallback) */
  model?: SpeakingModelId;
  fallback?: SpeakingModelId | null;
  /** world height (default 1); feet at y = 0, faces +Z */
  height?: number;
  seed?: number;
  /** default: the user's prefers-reduced-motion */
  reducedMotion?: boolean;
  shadows?: boolean;
}

const prefersReduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export async function createSpeakingTutor(parent: THREE.Object3D, opts: CreateSpeakingOptions = {}): Promise<SpeakingTutor> {
  const first: SpeakingModel = SPEAKING_MODELS[opts.model ?? SPEAKING_CHARACTER.model];
  const fbId = opts.fallback === undefined ? SPEAKING_CHARACTER.fallback : opts.fallback;
  let model = first;
  let template: THREE.Object3D;
  try {
    template = await loadSpeakTemplate(first.url);
  } catch (e) {
    if (!fbId || SPEAKING_MODELS[fbId].url === first.url) throw e;
    console.info(`[speaking] ${first.url} not usable (${(e as Error).message}); showing ${fbId}`);
    model = SPEAKING_MODELS[fbId];
    template = await loadSpeakTemplate(model.url);
  }
  const rig = speakRigFrom(template);
  const root = new THREE.Group();
  root.name = `speaking:${model.id}`;
  const holder = new THREE.Group();
  root.add(holder);
  holder.add(rig.root);
  const height = opts.height ?? 1;
  const k = height / rig.height;
  holder.scale.setScalar(k);
  const shadows = opts.shadows ?? true;
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = m.receiveShadow = shadows;
  });
  parent.add(root);
  const anim = new SpeakingAnimator({ seed: opts.seed ?? (Math.random() * 2 ** 31) >>> 0, reducedMotion: opts.reducedMotion ?? prefersReduced() });
  applySpeakPose(rig, anim.pose, -1, false, model);
  let disposed = false;
  return {
    root,
    model,
    rig,
    anim,
    height,
    update(dt, input) {
      if (disposed) return;
      anim.update(dt, input);
      applySpeakPose(rig, anim.pose, anim.mouth, anim.lids, model);
    },
    playCue: (name, o) => anim.playCue(name, o),
    releaseCue: () => anim.releaseCue(),
    setState: (s) => anim.setState(s),
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      // geometry / textures stay with the cached template (shared by every clone)
    },
  };
}
