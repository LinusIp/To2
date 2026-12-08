// TEST HELPER ONLY (vitest, node): the node tree of public/models/speaking-buddy.glb read from its JSON chunk, as
// three.js objects (Bones for the bones), without meshes, Draco or WebGL. Never imported by app code.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { SPEAK_BONES } from "./skeleton";

interface GNode { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }
let glb: { nodes: GNode[]; scenes: { nodes: number[] }[] } | null = null;
const BONES = new Set<string>(SPEAK_BONES);

/** the GLB's node tree (names in `drop` are renamed away, to test the missing-bone message) */
export function buildSpeakTemplate(drop: string[] = []): THREE.Object3D {
  if (!glb) {
    const b = readFileSync(join(process.cwd(), "public/models/speaking-buddy.glb"));
    const len = b.readUInt32LE(12);
    glb = JSON.parse(b.subarray(20, 20 + len).toString("utf8")) as { nodes: GNode[]; scenes: { nodes: number[] }[] };
  }
  const G = glb;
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
