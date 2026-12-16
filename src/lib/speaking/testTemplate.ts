// TEST HELPER ONLY (vitest, node): the node tree of public/models/speaking-buddy.glb read from its JSON chunk, as
// three.js objects (Bones for the bones), without meshes, Draco or WebGL. Never imported by app code.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { SPEAK_BONES, SPEAK_HELPER_BONES } from "./skeleton";

interface GNode { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }
type Glb = { nodes: GNode[]; scenes: { nodes: number[] }[] };
const glbs = new Map<string, Glb>();
const BONES = new Set<string>([...SPEAK_BONES, ...SPEAK_HELPER_BONES]);

/**
 * the GLB's node tree (names in `drop` are renamed away, to test the missing-bone message); `file` = another model
 * in public/models (e.g. "speaking-buddy-v2.glb", the previous rig without the helper bones)
 */
export function buildSpeakTemplate(drop: string[] = [], file = "speaking-buddy.glb"): THREE.Object3D {
  let G = glbs.get(file);
  if (!G) {
    const b = readFileSync(join(process.cwd(), "public/models", file));
    const len = b.readUInt32LE(12);
    G = JSON.parse(b.subarray(20, 20 + len).toString("utf8")) as Glb;
    glbs.set(file, G);
  }
  const objs = G.nodes.map((n) => {
    const o = BONES.has(n.name ?? "") ? new THREE.Bone() : new THREE.Object3D();
    o.name = drop.includes(n.name ?? "") ? `${n.name}_gone` : (n.name ?? "");
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  G.nodes.forEach((n, i) => n.children?.forEach((c) => objs[i].add(objs[c])));
  const scene = new THREE.Group();
  for (const i of G.scenes[0].nodes) scene.add(objs[i]);
  return scene;
}
