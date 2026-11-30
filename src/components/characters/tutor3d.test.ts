// createTutor (src/components/characters/tutor3d.ts): the tutor inside a host scene, with a mocked
// loader that returns a hinged model shaped like the real Tripo GLBs (same node names, ~750 px tall).
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { createTutor, addTutorLights, LESSON_LIGHT } from "./tutor3d";
import { newInput } from "./anim/animator";
import { SpeechGate } from "./anim/input";
import { mouth } from "@/lib/audio/lipsync";
import type { Speech } from "@/lib/audio/player";

/** a GLB-like scene: tutor > body > (head > mouths/lids, legs, shW > elW > chalkW, shP > elP), 750 px tall */
function fakeModel(): THREE.Group {
  const scene = new THREE.Group();
  const g = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Group();
    o.name = name;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const tutor = g("tutor", scene);
  const body = g("body", tutor);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(300, 750, 120), new THREE.MeshStandardMaterial());
  torso.position.y = 375; // feet at 0, top at 750
  body.add(torso);
  const head = g("head", body, 0, 527);
  for (const n of ["mouth_rest", "mouth_0", "mouth_1", "mouth_2", "mouth_3", "lid_L", "lid_R"]) g(n, head);
  g("legL", body, -40, 223);
  g("legR", body, 40, 223);
  const shW = g("shW", body, -167, 481);
  const elW = g("elW", shW, 0, -80);
  g("chalkW", elW, 0, -119);
  const shP = g("shP", body, 167, 481);
  g("elP", shP, 0, -80);
  return scene;
}
const load = async () => fakeModel();
const fakeSpeech = { ended: new Promise<void>(() => {}) } as unknown as Speech;

function worldBox(o: THREE.Object3D) {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o);
}

describe("createTutor (world mode)", () => {
  it("adds one root to the host scene, no lights, feet on y = 0 at the asked height", async () => {
    const scene = new THREE.Scene();
    const t = await createTutor(scene, "lola", { height: 1.6, load });
    expect(scene.children).toEqual([t.root]);
    let lights = 0;
    scene.traverse((o) => ((o as THREE.Light).isLight ? lights++ : 0));
    expect(lights).toBe(0);
    t.update(0);
    const b = worldBox(t.root);
    expect(t.height).toBe(1.6);
    expect(Math.abs(b.min.y)).toBeLessThan(0.02); // feet on the ground
    expect(b.max.y - b.min.y).toBeGreaterThan(1.6 * 0.95);
    expect(b.max.y - b.min.y).toBeLessThan(1.6 * 1.05);
  });

  it("casts and receives shadows by default (and not with shadows: false)", async () => {
    const on = await createTutor(new THREE.Scene(), "lola", { load });
    const off = await createTutor(new THREE.Scene(), "lola", { load, shadows: false });
    const flags = (t: typeof on) => {
      const f: boolean[] = [];
      t.root.traverse((o) => ((o as THREE.Mesh).isMesh ? f.push((o as THREE.Mesh).castShadow && (o as THREE.Mesh).receiveShadow) : 0));
      return f;
    };
    expect(flags(on).length).toBeGreaterThan(0);
    expect(flags(on).every(Boolean)).toBe(true);
    expect(flags(off).some(Boolean)).toBe(false);
  });

  it("update(): waves on waveCount, praises on praiseCount, talks while its speech plays", async () => {
    const t = await createTutor(new THREE.Scene(), "lola", { load });
    t.update(1 / 60);
    expect(t.anim.state).toBe("idle");
    t.update(1 / 60, { waveCount: 1 });
    for (let i = 0; i < 10; i++) t.update(1 / 60, { waveCount: 1 });
    expect(t.anim.state).toBe("praise");
    for (let i = 0; i < 180; i++) t.update(1 / 60, { waveCount: 1 }); // the wave ends → idle
    expect(t.anim.state).toBe("idle");
    mouth.speaking = true;
    mouth.amp = 0.6;
    for (let i = 0; i < 10; i++) t.update(1 / 60, { waveCount: 1, speaking: fakeSpeech });
    expect(t.anim.state).toBe("talk");
    // another tutor's line (no `speaking` given) must not move this one's mouth
    for (let i = 0; i < 30; i++) t.update(1 / 60, { waveCount: 1, speaking: null });
    expect(t.anim.state).toBe("idle");
    mouth.speaking = false;
    mouth.amp = 0;
    t.update(1 / 60, { waveCount: 1, praiseCount: 1 });
    for (let i = 0; i < 10; i++) t.update(1 / 60, { waveCount: 1, praiseCount: 1 });
    expect(t.anim.state).toBe("praise");
  });

  it("lookAt turns it around Y toward the point; without it, it faces +Z", async () => {
    const t = await createTutor(new THREE.Scene(), "blokbek", { load });
    t.update(1 / 60);
    const facing = (tt: typeof t) => {
      const v = new THREE.Vector3(0, 0, 1);
      tt.root.updateMatrixWorld(true);
      return v.transformDirection(tt.ch.body.matrixWorld);
    };
    expect(facing(t).z).toBeGreaterThan(0.99); // +Z
    t.update(1 / 60, { lookAt: new THREE.Vector3(5, 0, 0) });
    expect(facing(t).x).toBeGreaterThan(0.99); // turned to +X
  });

  it("dispose(): leaves the scene and frees its own GPU resources", async () => {
    const scene = new THREE.Scene();
    const t = await createTutor(scene, "lola", { load });
    let freed = 0;
    t.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === "CylinderGeometry") m.geometry.addEventListener("dispose", () => freed++); // the chalk
    });
    t.dispose();
    expect(scene.children).toEqual([]);
    expect(freed).toBe(1);
  });

  it("has the documented shape", async () => {
    const t = await createTutor(new THREE.Scene(), "ziyo", { load });
    expect(t.root).toBeInstanceOf(THREE.Group);
    expect(t.kind).toBe("glb");
    expect(t.height).toBe(1);
    expect(typeof t.update).toBe("function");
    expect(typeof t.step).toBe("function");
    expect(typeof t.dispose).toBe("function");
    expect(t.anim.reducedMotion).toBe(false);
    const calm = await createTutor(new THREE.Scene(), "ziyo", { load, reducedMotion: true });
    expect(calm.anim.reducedMotion).toBe(true);
  });

  it("dispose() is idempotent, and update() after it is a no-op", async () => {
    const scene = new THREE.Scene();
    const t = await createTutor(scene, "lola", { load });
    let freed = 0;
    t.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === "CylinderGeometry") m.geometry.addEventListener("dispose", () => freed++);
    });
    t.dispose();
    expect(() => t.dispose()).not.toThrow();
    expect(() => t.dispose({ releaseModel: true })).not.toThrow();
    expect(freed).toBe(1);
    expect(() => t.update(1 / 60, { waveCount: 1 })).not.toThrow();
    expect(scene.children).toEqual([]);
  });

  it("dispose() leaves the shared (cached) model's GPU data alone for the next mount", async () => {
    const model = fakeModel();
    const shared: THREE.BufferGeometry[] = [];
    const sharedMats: THREE.Material[] = [];
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        shared.push(m.geometry);
        sharedMats.push(m.material as THREE.Material);
      }
    });
    let freed = 0;
    for (const g of shared) g.addEventListener("dispose", () => freed++);
    for (const m of sharedMats) m.addEventListener("dispose", () => freed++);
    const cached = async () => model;
    const a = await createTutor(new THREE.Scene(), "lola", { load: cached });
    a.dispose();
    expect(freed).toBe(0);
    const b = await createTutor(new THREE.Scene(), "lola", { load: cached }); // the next mount reuses it
    let sameGeo = false;
    b.root.traverse((o) => ((o as THREE.Mesh).isMesh && shared.includes((o as THREE.Mesh).geometry) ? (sameGeo = true) : 0));
    expect(sameGeo).toBe(true);
    b.dispose();
    expect(freed).toBe(0);
  });

  it("points at a world point on focusCount", async () => {
    const t = await createTutor(new THREE.Scene(), "blokbek", { load, height: 1.6 });
    t.update(1 / 60);
    for (let i = 0; i < 5; i++) t.update(1 / 60, { focusCount: 1, focus: new THREE.Vector3(1, 1.2, 0) });
    expect(t.anim.state).toBe("point");
  });
});

describe("createTutor fallback (GLB fails → box rig)", () => {
  // makeChar paints 16×16 canvas textures: give node a minimal canvas so the real fallback runs
  const g = globalThis as { document?: unknown };
  const had = "document" in g;
  const prev = g.document;
  afterEach(() => {
    if (had) g.document = prev;
    else delete g.document;
  });
  function fakeDocument() {
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (t, k) => (k in t ? t[k] : () => undefined),
      set: (t, k, v) => ((t[k] = v), true),
    });
    g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  }

  it("uses the box rig, still world units with feet on y = 0, and dispose frees its textures", async () => {
    fakeDocument();
    const scene = new THREE.Scene();
    const t = await createTutor(scene, "lola", { height: 1.6, load: () => Promise.reject(new Error("404")) });
    expect(t.kind).toBe("box");
    expect(scene.children).toEqual([t.root]);
    t.update(1 / 60);
    const b = worldBox(t.root);
    expect(Math.abs(b.min.y)).toBeLessThan(0.03);
    expect(b.max.y - b.min.y).toBeGreaterThan(1.6 * 0.93);
    expect(b.max.y - b.min.y).toBeLessThan(1.6 * 1.07);
    let meshes = 0;
    const textures = new Set<THREE.Texture>();
    t.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      meshes++;
      expect(m.castShadow && m.receiveShadow).toBe(true);
      for (const mat of [m.material].flat() as THREE.MeshLambertMaterial[]) if (mat.map) textures.add(mat.map);
    });
    expect(meshes).toBeGreaterThan(10);
    expect(textures.size).toBeGreaterThan(0);
    let freed = 0;
    textures.forEach((tx) => tx.addEventListener("dispose", () => freed++));
    t.dispose();
    t.dispose();
    expect(freed).toBe(textures.size); // each one once
    expect(scene.children).toEqual([]);
  });
});

describe("SpeechGate (lip-sync for one line only)", () => {
  it("talks only while its own Speech plays, and stops when it ends", async () => {
    let end = () => {};
    const s = { ended: new Promise<void>((r) => (end = r)) } as unknown as Speech;
    const gate = new SpeechGate();
    mouth.speaking = true;
    expect(gate.talking).toBe(false); // someone else's line
    gate.set(s);
    expect(gate.talking).toBe(true);
    end();
    await Promise.resolve();
    await Promise.resolve();
    expect(gate.talking).toBe(false); // ended, even though the host still passes it
    gate.set(s);
    expect(gate.talking).toBe(false);
    gate.set(null);
    expect(gate.talking).toBe(false);
    mouth.speaking = false;
  });
});

describe("createTutor (stage mode, the lesson)", () => {
  it("keeps the identity transform and stage px, so the lesson renders as before", async () => {
    const view = { x0: 0, w: 1600, s: 1, frontX: 280 };
    const t = await createTutor(new THREE.Scene(), "lola", { load, view });
    t.step(1 / 60, newInput(), view); // a step with the lesson's own input type
    const holder = t.root.children[0];
    expect(t.root.position.length()).toBe(0);
    expect(holder.position.length()).toBe(0);
    expect(holder.scale.x).toBe(1);
    expect(holder.rotation.y).toBe(0);
    expect(t.height).toBeGreaterThan(700); // rig px
    expect(t.ch.root.position.x).toBeCloseTo(280, 0); // the animator stands it at frontX (stage px)
  });
});

describe("light helper", () => {
  it("adds the lesson's 4 lights (hemisphere, key, fill, rim) with the M6 values", () => {
    const scene = new THREE.Scene();
    const l = addTutorLights(scene, LESSON_LIGHT.neutral, 0.01);
    expect(scene.children.length).toBe(4);
    expect(l.key.intensity).toBeCloseTo(0.6 * Math.PI);
    expect(l.hemi.intensity).toBeCloseTo(1.45 * Math.PI);
    expect(l.key.position.x).toBeCloseTo(-7);
  });
});
