// The speaking tutor's skeleton contract (public/models/speaking-buddy.glb, docs/plan/speaking/model-report.md):
// generic humanoid bone names (so standard animations can be retargeted later), face nodes under Head
// (same lip-sync / blink contract as the board tutors), and chalk + chalkTip under RightHand.
// Units: stage px (≈ 750 tall), y-up, he faces +Z, his right side is −X. The rest pose is a T-pose.
import * as THREE from "three";

const SIDES = ["Left", "Right"] as const;
const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"] as const;
export type Side = (typeof SIDES)[number];
export type Finger = (typeof FINGERS)[number];

/** Every bone, parents before children (the driver walks this order). */
export const SPEAK_BONES: readonly string[] = [
  "Hips", "Spine", "Spine1", "Spine2", "Neck", "Head",
  ...SIDES.flatMap((s) => [
    `${s}Shoulder`, `${s}Arm`, `${s}ForeArm`, `${s}Hand`,
    ...FINGERS.flatMap((f) => [1, 2, 3].map((j) => `${s}Hand${f}${j}`)),
  ]),
  ...SIDES.flatMap((s) => [`${s}UpLeg`, `${s}Leg`, `${s}Foot`, `${s}ToeBase`]),
];
/**
 * v3 helper bones (tools/blender/speaking_buddy_v3.py): OPTIONAL additions under the bones above, driven by the
 * bone driver (twist split, elbow / knee caps, shoulder cap, cuff, drawstrings, hem and hood follow-through). A model
 * without them (v2) still binds; the driver then skips them.
 */
export const SPEAK_HELPER_BONES: readonly string[] = [
  ...SIDES.flatMap((s) => ["Deltoid", "ArmTwist", "Elbow", "ForeArmTwist", "Wrist", "Knee", "Drawstring"].map((n) => `${s}${n}`)),
  "JacketHem", "Hood",
];
export const SPEAK_FACE_NODES = ["mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R"] as const;
export const SPEAK_CHALK_NODES = ["chalk", "chalkTip"] as const;
/** the armature root node in the GLB */
export const SPEAK_ROOT = "speaking-buddy";

export const boneIndex: Readonly<Record<string, number>> = Object.fromEntries(SPEAK_BONES.map((n, i) => [n, i]));
export const B = (name: string) => {
  const i = boneIndex[name];
  if (i === undefined) throw new Error(`unknown bone ${name}`);
  return i;
};

export interface BoneRest {
  obj: THREE.Object3D;
  /** index of the nearest ancestor in SPEAK_BONES (−1 for Hips) */
  parent: number;
  restLocalQ: THREE.Quaternion;
  restLocalP: THREE.Vector3;
  /** rest pose in the model (armature root) frame */
  restQ: THREE.Quaternion;
  restP: THREE.Vector3;
  /** the parent's rest rotation in the model frame and its inverse (identity for Hips) */
  parentRestQ: THREE.Quaternion;
  parentRestQInv: THREE.Quaternion;
}

export interface SpeakSkeleton {
  /** the armature root: every model-space vector in the driver is in this node's frame */
  root: THREE.Object3D;
  bones: BoneRest[];
  /** the v3 helper bones the model has (by name; `parent` indexes `bones`). Empty for a v2 model. */
  helpers: Partial<Record<string, BoneRest>>;
  mouthRest: THREE.Object3D;
  mouths: THREE.Object3D[];
  lids: THREE.Object3D[];
  chalk: THREE.Object3D;
  chalkTip: THREE.Object3D;
  /** chalk tip at rest, model frame */
  chalkTipRest: THREE.Vector3;
  /** model height (px): top of the bounding box or the head bone + its length */
  height: number;
}

/** The names a model is missing (bones, face nodes, chalk), [] when it has them all. */
export function missingSpeakNodes(root: THREE.Object3D): string[] {
  const have = new Set<string>();
  root.traverse((o) => have.add(o.name));
  return [...SPEAK_BONES, ...SPEAK_FACE_NODES, ...SPEAK_CHALK_NODES].filter((n) => !have.has(n));
}

/**
 * Bind a loaded (or cloned) speaking-tutor scene: find every bone and node, record the rest pose.
 * Throws one clear error that lists EVERY missing name.
 */
export function bindSpeakSkeleton(scene: THREE.Object3D, label = "speaking tutor model"): SpeakSkeleton {
  const missing = missingSpeakNodes(scene);
  if (missing.length) throw new Error(`${label} is missing ${missing.length} bone(s)/node(s): ${missing.join(", ")}`);
  const get = (n: string) => scene.getObjectByName(n)!;
  const root = scene.getObjectByName(SPEAK_ROOT) ?? get("Hips").parent ?? scene;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const sc = new THREE.Vector3();
  const objs = SPEAK_BONES.map(get);
  const set = new Map(objs.map((o, i) => [o, i]));
  const bones: BoneRest[] = objs.map((obj) => {
    let p = obj.parent;
    while (p && !set.has(p) && p !== root) p = p.parent;
    const parent = p && set.has(p) ? set.get(p)! : -1;
    m.multiplyMatrices(inv, obj.matrixWorld);
    const restP = new THREE.Vector3();
    const restQ = new THREE.Quaternion();
    m.decompose(restP, restQ, sc);
    return {
      obj, parent,
      restLocalQ: obj.quaternion.clone(), restLocalP: obj.position.clone(),
      restQ, restP,
      parentRestQ: new THREE.Quaternion(), parentRestQInv: new THREE.Quaternion(),
    };
  });
  for (const b of bones) {
    if (b.parent >= 0) b.parentRestQ.copy(bones[b.parent].restQ);
    else {
      // Hips: its parent is the armature root (identity in the model frame) unless there are nodes in between
      m.multiplyMatrices(inv, b.obj.parent!.matrixWorld);
      m.decompose(new THREE.Vector3(), b.parentRestQ, sc);
    }
    b.parentRestQInv.copy(b.parentRestQ).invert();
  }
  // optional helpers: each one's parent must be a main bone (they are leaves of the main skeleton)
  const helpers: Partial<Record<string, BoneRest>> = {};
  for (const name of SPEAK_HELPER_BONES) {
    const obj = scene.getObjectByName(name);
    if (!obj || !obj.parent || !set.has(obj.parent)) continue;
    const parent = set.get(obj.parent)!;
    m.multiplyMatrices(inv, obj.matrixWorld);
    const restP = new THREE.Vector3();
    const restQ = new THREE.Quaternion();
    m.decompose(restP, restQ, sc);
    const pr = bones[parent].restQ.clone();
    helpers[name] = {
      obj, parent, restLocalQ: obj.quaternion.clone(), restLocalP: obj.position.clone(), restQ, restP,
      parentRestQ: pr, parentRestQInv: pr.clone().invert(),
    };
  }
  const chalkTip = get("chalkTip");
  const chalkTipRest = new THREE.Vector3().setFromMatrixPosition(m.multiplyMatrices(inv, chalkTip.matrixWorld));
  const head = bones[boneIndex.Head];
  return {
    root, bones, helpers,
    mouthRest: get("mouth_rest"),
    mouths: [get("mouth_0"), get("mouth_1"), get("mouth_2"), get("mouth_3")],
    lids: [get("lid_L"), get("lid_R")],
    chalk: get("chalk"),
    chalkTip, chalkTipRest,
    height: head.restP.y + 207,
  };
}
