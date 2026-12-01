// The ONE loader for the Tripo tutors (public/models/tripo/<id>.glb, see the README there).
// Hinged rigid parts, no skinning. Draco + meshopt decoding; the Draco decoder lives in
// public/draco/ (meshopt's decoder is a small JS module bundled from three/examples).
// Each id is fetched and parsed once (cached template); every call returns its own clone,
// so two stages can show the same tutor at the same time.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

export type TripoId = "ziyo" | "lola" | "blokbek";
/** scale of the chalk piece while it is "hidden" (kept drawable so its shader is compiled up front) */
export const CHALK_HIDDEN = 1e-3;
export const TRIPO_IDS: readonly TripoId[] = ["ziyo", "lola", "blokbek"];

/** Named hinge nodes of one tutor instance (all children of `root`). Units: rig px (height ≈ 750). */
export interface TripoRig {
  id: TripoId;
  /** the GLB's `tutor` node: origin at the feet, faces +Z */
  root: THREE.Object3D;
  body: THREE.Object3D;
  head: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  /** writing arm (screen-left when facing the learner): shoulder → elbow → chalk tip */
  shW: THREE.Object3D;
  elW: THREE.Object3D;
  chalkW: THREE.Object3D;
  /** pointing / waving arm (screen-right) */
  shP: THREE.Object3D;
  elP: THREE.Object3D;
  /** mouth_rest, mouth_0 … mouth_3 */
  mouthRest: THREE.Object3D;
  mouths: [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D];
  /** lid_L, lid_R (closed eyelids, visible only while blinking) */
  lids: [THREE.Object3D, THREE.Object3D];
  /** a piece of chalk held at chalkW (hidden until writing) */
  chalk: THREE.Mesh;
  /** model height in rig units (feet → top of the head) */
  height: number;
  /** frees this instance's own resources (the chalk); the cached template stays */
  dispose(): void;
}

export const REQUIRED_NODES = [
  "tutor", "body", "head", "legL", "legR", "shW", "elW", "chalkW", "shP", "elP",
  "mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R",
] as const;

let loader: GLTFLoader | null = null;
const cache = new Map<TripoId, Promise<THREE.Object3D>>();

function getLoader(): GLTFLoader {
  if (!loader) {
    const draco = new DRACOLoader().setDecoderPath("/draco/");
    loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  }
  return loader;
}

/** Material fixes shared by every instance (done once on the cached template). */
function prepareTemplate(scene: THREE.Object3D) {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    for (const m of mats) {
      if ("roughness" in m) {
        m.roughness = 0.85;
        m.metalness = 0;
      }
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        // face frames are pixel art: keep them crisp
        if (/^(mouth_|lid_)/.test(o.name) || /^(mouth_|lid_)/.test(o.parent?.name ?? "")) {
          m.map.magFilter = THREE.NearestFilter;
          m.map.needsUpdate = true;
        }
      }
    }
    mesh.frustumCulled = false; // hinged parts swing a lot; never pop out
  });
}

function fetchTemplate(id: TripoId): Promise<THREE.Object3D> {
  let p = cache.get(id);
  if (!p) {
    p = getLoader()
      .loadAsync(`/models/tripo/${id}.glb`)
      .then((g) => {
        const missing = REQUIRED_NODES.filter((n) => !g.scene.getObjectByName(n));
        if (missing.length) throw new Error(`${id}.glb is missing nodes: ${missing.join(", ")}`);
        prepareTemplate(g.scene);
        return g.scene;
      });
    p.catch(() => cache.delete(id)); // a failed fetch may be retried
    cache.set(id, p);
  }
  return p;
}

/** Warm the cache (e.g. after onboarding) without building an instance. */
export function preloadTripoRig(id: TripoId): void {
  void fetchTemplate(id).catch(() => {});
}

/** Wrap one clone of a loaded template as a TripoRig (exported for tests). */
export function rigFromScene(id: TripoId, template: THREE.Object3D): TripoRig {
  const inst = template.clone(true);
  const root = inst.getObjectByName("tutor");
  if (!root) throw new Error("missing node tutor");
  root.removeFromParent();
  const g = (n: string) => {
    const o = root.getObjectByName(n);
    if (!o) throw new Error(`missing node ${n}`);
    return o;
  };
  // rest pose = every hinge at rotation 0 (README)
  for (const n of ["body", "head", "legL", "legR", "shW", "elW", "shP", "elP"]) g(n).quaternion.identity();

  const elW = g("elW");
  const chalkW = g("chalkW");
  const chalkGeo = new THREE.CylinderGeometry(6, 6, 34, 8);
  chalkGeo.translate(0, 10, 0); // tip sits at the node, the stick goes up into the hand
  const chalkMat = new THREE.MeshLambertMaterial({ color: new THREE.Color("#f4f1e8") });
  const chalk = new THREE.Mesh(chalkGeo, chalkMat);
  chalk.name = "chalk_piece";
  chalk.position.copy(chalkW.position);
  // Never `visible = false`: a hidden mesh isn't drawn, so its shader would compile synchronously on the first
  // writing frame (a 100–850 ms hitch at 4× CPU). It stays in the render list (compiled with the tutor at load)
  // and the controller hides it by scale (CHALK_HIDDEN) until he writes.
  chalk.scale.setScalar(CHALK_HIDDEN);
  chalk.frustumCulled = false;
  elW.add(chalk);

  const mouthRest = g("mouth_rest");
  const mouths = [g("mouth_0"), g("mouth_1"), g("mouth_2"), g("mouth_3")] as TripoRig["mouths"];
  const lids = [g("lid_L"), g("lid_R")] as TripoRig["lids"];
  mouthRest.visible = true;
  for (const m of mouths) m.visible = false;
  for (const l of lids) l.visible = false;

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const height = Number.isFinite(box.max.y) ? box.max.y - Math.min(0, box.min.y) : 750;

  return {
    id, root, body: g("body"), head: g("head"), legL: g("legL"), legR: g("legR"),
    shW: g("shW"), elW, chalkW, shP: g("shP"), elP: g("elP"),
    mouthRest, mouths, lids, chalk, height,
    dispose() {
      chalk.removeFromParent();
      chalkGeo.dispose();
      chalkMat.dispose();
      root.removeFromParent();
    },
  };
}

/** Load (cached per id) and return a fresh clone of the tutor's hinged rig. */
export async function loadTripoRig(id: TripoId): Promise<TripoRig> {
  const template = await fetchTemplate(id);
  return rigFromScene(id, template);
}

/** Free the cached template's GPU data. Only when no instance of it is on screen any more. */
export async function releaseTripoTemplate(id: TripoId): Promise<void> {
  const p = cache.get(id);
  if (!p) return;
  cache.delete(id);
  const scene = await p.catch(() => null);
  scene?.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    for (const m of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
      m.map?.dispose();
      m.dispose();
    }
  });
}
