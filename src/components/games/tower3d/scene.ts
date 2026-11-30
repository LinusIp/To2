// Blok minorasi 3D — the three.js scene (imperative; React owns only the canvas, see Tower3D.tsx).
// A 3×3 grid of rounded grass-and-soil tiles, the climbing crane (public/art/crane.glb split at its lattice: the
// base stays on the ground, the top climbs, a lattice section fills the gap; or a yellow box crane if the GLB can't
// load), the tower of rounded blocks (6 colours, ×n labels), a goal line, a soft gradient sky with soft clouds.
// ONE shadow-casting light (warm key from the top-left) + a soft hemisphere fill. Geometries and materials are made
// once and reused; everything is disposed on exit. Pixel ratio ≤ 1.5 and adaptive (lib/anim/pixelRatio).
// Motion (all off in calm mode / prefers-reduced-motion): the next block swings on the hook; a right answer lowers
// it onto the tower with a small bounce and a wobble; a wrong one lands, tips off the side, falls and fades; the
// goal throws confetti. The camera is a fixed 3/4 view fitted below the HUD that rises with the tower.
// The tutor: the learner's own, mounted into this scene with createTutor (characters/tutor3d) — ONE canvas —
// and driven here every frame from the move counters (`moves`: cheer / point / wave). See ./siteTutor.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { newDpr, resetDpr, stepDpr } from "@/lib/anim/pixelRatio";
import {
  BLOCK_W, CABLE, CRANE_POS, CRANE_SCALE, CRANE_YAW, CUT_Y, FOV, MAST_LOCAL, TILE, TUTOR_SPOT,
  blockHeight, cameraFor, craneLift, craneWorld, goalY, hookWorld, stackYs, towerTop,
} from "./layout";

export const BLOCK_COLORS = ["#3b82f6", "#f28c38", "#2f9a4f", "#ffc42e", "#e5533d", "#8b5cf6"] as const;

/** The tutor as a building block of this scene (the shape of createTutor's result, characters/tutor3d). */
export interface SceneTutor {
  root: THREE.Object3D;
  update(dt: number, input?: { praiseCount?: number; focusCount?: number; waveCount?: number; lookAt?: THREE.Vector3 | null; focus?: THREE.Vector3 | null }): void;
  anim?: { reducedMotion: boolean };
  dispose(): void;
}

type Anim =
  | { kind: "land"; t: number; from: THREE.Vector3; to: THREE.Vector3; mesh: THREE.Mesh; done: () => void }
  | { kind: "fall"; t: number; from: THREE.Vector3; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; done: () => void };

function labelTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "900 104px Outfit, Nunito, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = 14;
  g.strokeStyle = "rgba(0,0,0,.28)";
  g.strokeText(text, 128, 70);
  g.fillStyle = "#ffffff";
  g.fillText(text, 128, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** a soft cloud: overlapping radial puffs, blurred edges (no pixel clouds) */
function cloudTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const puffs: [number, number, number][] = [[70, 80, 42], [120, 62, 52], [175, 76, 44], [140, 88, 40], [98, 90, 36]];
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.95)");
    gr.addColorStop(0.6, "rgba(255,255,255,0.75)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** the sky: a vertical gradient (screen space) */
function skyTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#8ec5f5");
  gr.addColorStop(0.55, "#c4e2fb");
  gr.addColorStop(1, "#eaf5ff");
  g.fillStyle = gr;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** the yellow lattice of a mast section (see-through: alphaTest) */
function latticeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = "#f0a81c";
  g.lineCap = "square";
  g.lineWidth = 10;
  g.strokeRect(5, 5, 54, 54);
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(8, 56);
  g.lineTo(56, 8);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** split one mesh into the triangles below / above y = cut (model space), sharing its vertex data */
function splitMesh(mesh: THREE.Mesh, cut: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const src = mesh.geometry;
  const pos = src.getAttribute("position");
  const index = src.getIndex();
  const n = index ? index.count : pos.count;
  const idx = (i: number) => (index ? index.getX(i) : i);
  const lo: number[] = [];
  const hi: number[] = [];
  const v = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld;
  for (let i = 0; i < n; i += 3) {
    let y = 0;
    for (let k = 0; k < 3; k++) y += v.fromBufferAttribute(pos, idx(i + k)).applyMatrix4(m).y;
    (y / 3 < cut ? lo : hi).push(idx(i), idx(i + 1), idx(i + 2));
  }
  const make = (ids: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(src.attributes)) g.setAttribute(name, attr);
    g.setIndex(ids);
    return g;
  };
  return [make(lo), make(hi)];
}

export class TowerScene {
  private ren: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  private dpr = newDpr(typeof window !== "undefined" ? window.devicePixelRatio : 1);
  private raf = 0;
  private last = 0;
  private time = 0;
  private calm: boolean;
  private disposed = false;
  private disposables: { dispose(): void }[] = [];

  // shared resources
  private blockGeo: THREE.BufferGeometry[] = []; // by multiplier 1..3
  private blockMat: THREE.MeshStandardMaterial[] = [];
  private labelMat: Record<string, THREE.MeshBasicMaterial> = {};
  private labelGeo = new THREE.PlaneGeometry(BLOCK_W * 0.8, BLOCK_W * 0.4);

  // the world
  private world = new THREE.Group();
  private stack = new THREE.Group();
  private stackMeshes: THREE.Mesh[] = [];
  private blocks: number[] = [];
  /** the crane's base (stays on the ground) and its top (climbs by `lift`) */
  private craneBase = new THREE.Group();
  private craneTop = new THREE.Group();
  private mast: THREE.Mesh;
  private mastTex: THREE.CanvasTexture;
  private lift = 0;
  private hook = new THREE.Group(); // pivot at the hook: cable + hanging block swing around it
  private cable: THREE.Mesh;
  private hanging: THREE.Mesh | null = null;
  private goal: THREE.Group;
  private clouds = new THREE.Group();
  private anims: Anim[] = [];
  private wobble = 0;
  private confetti: THREE.InstancedMesh | null = null;
  private confettiV: Float32Array | null = null;
  private confettiT = 0;
  private key: THREE.DirectionalLight;

  // the camera: eased toward the fitted target / eye
  private overview = false;
  private camGoal = cameraFor(0, 1);
  private camTarget = new THREE.Vector3();
  private camEye = new THREE.Vector3();
  private shiftY = 0;

  // the tutor
  private tutor: SceneTutor | null = null;
  /** move counters (bump to trigger once): read by the in-scene tutor or by the TutorCanvas overlay */
  readonly moves = { praise: 0, focus: 0, wave: 0 };
  /** called when the camera has moved (the tutor's speech bubble follows its head) */
  onView: (() => void) | null = null;
  private viewKey = "";
  /** "glb" | "fallback" once the crane is in place (tests, debugging) */
  onCrane: ((kind: "glb" | "fallback") => void) | null = null;

  constructor(private canvas: HTMLCanvasElement, opts: { calm: boolean }) {
    this.calm = opts.calm;
    this.ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.ren.outputColorSpace = THREE.SRGBColorSpace;
    this.ren.toneMapping = THREE.NeutralToneMapping;
    this.ren.toneMappingExposure = 1.1;
    this.ren.shadowMap.enabled = true;
    this.ren.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ren.setPixelRatio(this.dpr.ratio);

    const sky = skyTexture();
    this.scene.background = sky;
    this.disposables.push(sky);

    // light: warm key from the top-left (the ONE shadow caster), soft sky/ground fill
    this.scene.add(new THREE.HemisphereLight(0xeef5ff, 0x8a7a60, 1.55));
    this.key = new THREE.DirectionalLight(0xffe4bd, 2.3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    const sc = this.key.shadow.camera;
    sc.left = -3.4;
    sc.right = 3.4;
    sc.top = 4.2;
    sc.bottom = -4.2;
    sc.near = 1;
    sc.far = 30;
    this.scene.add(this.key, this.key.target);
    const fill = new THREE.DirectionalLight(0xdfe9ff, 0.5); // no shadows
    fill.position.set(6, 4, 3);
    this.scene.add(fill);

    // shared block resources
    for (let m = 1; m <= 3; m++) {
      const h = blockHeight(m) - 0.025;
      // corner radius ≈ 12 % of the block's width (never more than the block allows)
      const geo = new RoundedBoxGeometry(BLOCK_W, h, BLOCK_W, 3, Math.min(BLOCK_W * 0.12, h / 2.5));
      this.blockGeo.push(geo);
      this.disposables.push(geo);
    }
    for (const c of BLOCK_COLORS) {
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 0.35, metalness: 0 });
      this.blockMat.push(mat);
      this.disposables.push(mat);
    }
    this.disposables.push(this.labelGeo);

    this.scene.add(this.world);
    this.buildSky();
    this.buildGround();
    this.world.add(this.stack);

    // the crane: base on the ground + a climbing top, a lattice mast section in between
    for (const g of [this.craneBase, this.craneTop]) {
      g.position.set(CRANE_POS.x, 0, CRANE_POS.z);
      g.rotation.y = CRANE_YAW;
      this.world.add(g);
    }
    this.mastTex = latticeTexture();
    const mastMat = new THREE.MeshStandardMaterial({ map: this.mastTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 });
    const mastGeo = new THREE.BoxGeometry(MAST_LOCAL.w * CRANE_SCALE, 1, MAST_LOCAL.d * CRANE_SCALE);
    mastGeo.translate(0, 0.5, 0); // grows up from its bottom
    this.mast = new THREE.Mesh(mastGeo, mastMat);
    this.mast.castShadow = true;
    const [mx, , mz] = craneWorld(MAST_LOCAL.x, 0, MAST_LOCAL.z);
    this.mast.position.set(mx, (CUT_Y - 0.02) * CRANE_SCALE, mz);
    this.mast.rotation.y = CRANE_YAW;
    this.mast.visible = false;
    this.world.add(this.mast);
    this.disposables.push(this.mastTex, mastMat, mastGeo);
    void this.loadCrane();

    // the hook pivot (world space), cable + hanging block hang from it
    const cableGeo = new THREE.CylinderGeometry(0.012, 0.012, CABLE, 6);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x3a3f52, roughness: 0.6 });
    this.cable = new THREE.Mesh(cableGeo, cableMat);
    this.cable.position.y = -CABLE / 2;
    this.hook.add(this.cable);
    this.world.add(this.hook);
    this.disposables.push(cableGeo, cableMat);

    // the goal line: a ring of red dashes around the tower at 10 floors, and a small flag
    this.goal = new THREE.Group();
    const dashGeo = new THREE.BoxGeometry(0.12, 0.025, 0.025);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xd9472b });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      d.rotation.y = -a + Math.PI / 2;
      this.goal.add(d);
    }
    const poleGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6);
    const pole = new THREE.Mesh(poleGeo, dashMat);
    pole.position.set(0.55, 0.25, 0.3);
    const flagGeo = new THREE.PlaneGeometry(0.26, 0.16);
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xd9472b, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(0.68, 0.42, 0.3);
    this.goal.add(pole, flag);
    this.goal.position.y = goalY();
    this.world.add(this.goal);
    this.disposables.push(dashGeo, dashMat, poleGeo, flagGeo, flagMat);

    this.layout(true);
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    document.addEventListener("visibilitychange", this.onVis);
  }

  // ---------- building the world ----------
  private buildSky() {
    // a few soft clouds far behind the site; the group follows the camera up (slower: parallax)
    const tex = cloudTexture();
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
    const spots: [number, number, number, number][] = [
      [-6.5, 3.2, -9, 4.2], [4.5, 4.6, -11, 5], [-1.5, 6.3, -13, 3.6], [8.5, 1.6, -8, 3.4], [-9, 6, -12, 3.2],
    ];
    for (const [x, y, z, w] of spots) {
      const s = new THREE.Sprite(mat);
      s.position.set(x, y, z);
      s.scale.set(w, w / 2, 1);
      this.clouds.add(s);
    }
    this.scene.add(this.clouds);
    this.disposables.push(tex, mat);
  }

  private buildGround() {
    const soilGeo = new RoundedBoxGeometry(TILE * 0.98, 0.5, TILE * 0.98, 3, 0.08);
    const grassGeo = new RoundedBoxGeometry(TILE * 0.99, 0.16, TILE * 0.99, 3, 0.06);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0xa8683a, roughness: 0.9 });
    const soilMat2 = new THREE.MeshStandardMaterial({ color: 0x96592f, roughness: 0.9 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x6fbf48, roughness: 0.8 });
    const grassMat2 = new THREE.MeshStandardMaterial({ color: 0x62b23f, roughness: 0.8 });
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const odd = (i + j) & 1;
        const soil = new THREE.Mesh(soilGeo, odd ? soilMat2 : soilMat);
        soil.position.set(i * TILE, -0.08 - 0.25, j * TILE);
        soil.receiveShadow = true;
        const grass = new THREE.Mesh(grassGeo, odd ? grassMat2 : grassMat);
        grass.position.set(i * TILE, -0.08, j * TILE);
        grass.receiveShadow = true;
        this.world.add(soil, grass);
      }
    // the tower's base plate
    const plateGeo = new RoundedBoxGeometry(BLOCK_W + 0.16, 0.06, BLOCK_W + 0.16, 2, 0.02);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x8e95a8, roughness: 0.6 });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = -0.01;
    plate.receiveShadow = true;
    this.world.add(plate);
    this.disposables.push(soilGeo, grassGeo, soilMat, soilMat2, grassMat, grassMat2, plateGeo, plateMat);
  }

  private async loadCrane() {
    let kind: "glb" | "fallback" = "glb";
    try {
      const draco = new DRACOLoader().setDecoderPath("/draco/");
      const gl = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/art/crane.glb");
      draco.dispose();
      if (this.disposed) return this.freeObject(gl.scene);
      const meshes: THREE.Mesh[] = [];
      gl.scene.updateMatrixWorld(true);
      gl.scene.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
      if (!meshes.length) throw new Error("crane.glb: no mesh");
      for (const mesh of meshes) {
        const parts = splitMesh(mesh, CUT_Y);
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
        for (const m of mats) {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          this.disposables.push(m);
          if (m.map) this.disposables.push(m.map);
        }
        this.disposables.push(mesh.geometry, ...parts);
        parts.forEach((geo, k) => {
          const part = new THREE.Mesh(geo, mesh.material);
          part.matrixAutoUpdate = false;
          part.matrix.copy(mesh.matrixWorld).premultiply(new THREE.Matrix4().makeScale(CRANE_SCALE, CRANE_SCALE, CRANE_SCALE));
          part.castShadow = true;
          part.receiveShadow = true;
          (k === 0 ? this.craneBase : this.craneTop).add(part);
        });
      }
    } catch {
      if (this.disposed) return;
      kind = "fallback";
      this.fallbackCrane();
    }
    this.onCrane?.(kind);
  }

  private freeObject(o: THREE.Object3D) {
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
        mat.map?.dispose();
        mat.dispose();
      }
    });
  }

  /** a simple yellow box crane (if crane.glb can't load): same size, mast, split and hook point as the model */
  private fallbackCrane() {
    const yel = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x4a4f60, roughness: 0.6 });
    const S = CRANE_SCALE;
    const mx = MAST_LOCAL.x, mz = MAST_LOCAL.z;
    const box = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const geo = new THREE.BoxGeometry(w * S, h * S, d * S);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x * S, y * S, z * S);
      mesh.castShadow = true;
      g.add(mesh);
      this.disposables.push(geo);
    };
    box(this.craneBase, 0.26, 0.08, 0.26, mx, 0.04, mz, dark); // base
    box(this.craneBase, 0.12, CUT_Y - 0.08, 0.12, mx, 0.08 + (CUT_Y - 0.08) / 2, mz, yel); // lower mast
    box(this.craneTop, 0.12, 0.5 - CUT_Y, 0.12, mx, (CUT_Y + 0.5) / 2, mz, yel); // upper mast
    box(this.craneTop, 0.14, 0.1, 0.14, mx, 0.55, mz, dark); // cab
    box(this.craneTop, 0.9, 0.05, 0.06, 0.05, 0.62, mz, yel); // jib + counter-jib
    box(this.craneTop, 0.12, 0.08, 0.1, -0.42, 0.6, mz, dark); // counterweight
    box(this.craneTop, 0.08, 0.04, 0.06, 0.38, 0.6, -0.01, dark); // trolley
    box(this.craneTop, 0.012, 0.2, 0.012, 0.38, 0.49, -0.01, dark); // hoist line down to the hook
    box(this.craneTop, 0.05, 0.03, 0.05, 0.38, 0.4, -0.01, dark); // hook block
    this.disposables.push(yel, dark);
  }

  // ---------- state ----------
  /** the placed blocks (multipliers), instantly (start / calm) */
  setBlocks(blocks: readonly number[]) {
    for (const m of this.stackMeshes) this.stack.remove(m);
    this.stackMeshes = [];
    this.blocks = [];
    this.overview = false;
    for (const m of blocks) this.addBlock(m);
    this.layout(true);
  }

  private matFor(index: number) {
    return this.blockMat[index % this.blockMat.length];
  }

  private makeBlock(m: number, mat: THREE.Material, label?: string): THREE.Mesh {
    const mesh = new THREE.Mesh(this.blockGeo[Math.max(1, Math.min(3, m)) - 1], mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (label) {
      let lm = this.labelMat[label];
      if (!lm) {
        const tex = labelTexture(label);
        lm = this.labelMat[label] = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
        this.disposables.push(tex, lm);
      }
      // on both faces the 3/4 camera sees (+z and +x)
      const front = new THREE.Mesh(this.labelGeo, lm);
      front.position.z = BLOCK_W / 2 + 0.003;
      const side = new THREE.Mesh(this.labelGeo, lm);
      side.position.x = BLOCK_W / 2 + 0.003;
      side.rotation.y = Math.PI / 2;
      mesh.add(front, side);
    }
    return mesh;
  }

  private addBlock(m: number) {
    const mesh = this.makeBlock(m, this.matFor(this.blocks.length), m > 1 ? `×${m}` : undefined);
    const ys = stackYs([...this.blocks, m]);
    mesh.position.set(0, ys[ys.length - 1] + blockHeight(m) / 2, 0);
    this.stack.add(mesh);
    this.stackMeshes.push(mesh);
    this.blocks.push(m);
    return mesh;
  }

  /** show (or hide) the next block hanging from the hook (in the colour it will have on the tower) */
  hang(show: boolean) {
    if (this.hanging) {
      this.hook.remove(this.hanging);
      this.hanging = null;
    }
    this.cable.visible = show;
    if (!show) return;
    this.hanging = this.makeBlock(1, this.matFor(this.blocks.length));
    this.hanging.position.y = -CABLE - blockHeight(1) / 2;
    this.hook.add(this.hanging);
  }

  private hangingWorld(m: number) {
    const p = new THREE.Vector3(0, -CABLE - blockHeight(m) / 2, 0);
    this.hook.updateMatrixWorld();
    return this.hook.localToWorld(p);
  }

  /** a right answer: the block (multiplier m) is lowered onto the tower */
  land(m: number): Promise<void> {
    return new Promise((done) => {
      const from = this.hangingWorld(m);
      this.hang(false);
      if (this.calm) {
        this.addBlock(m);
        this.layout(false);
        return done();
      }
      const mesh = this.makeBlock(m, this.matFor(this.blocks.length), m > 1 ? `×${m}` : undefined);
      mesh.position.copy(from);
      this.world.add(mesh);
      const to = new THREE.Vector3(0, towerTop(this.blocks) + blockHeight(m) / 2, 0);
      this.anims.push({
        kind: "land", t: 0, from, to, mesh,
        done: () => {
          this.world.remove(mesh);
          this.addBlock(m);
          this.wobble = 1;
          this.layout(false);
          done();
        },
      });
    });
  }

  /** a wrong answer: the block lands on top, tips off the side, falls and fades */
  fall(): Promise<void> {
    return new Promise((done) => {
      const from = this.hangingWorld(1);
      this.hang(false);
      if (this.calm) {
        this.hang(true);
        return done();
      }
      const mat = this.matFor(this.blocks.length).clone();
      mat.transparent = true;
      const mesh = this.makeBlock(1, mat);
      mesh.position.copy(from);
      this.world.add(mesh);
      this.anims.push({
        kind: "fall", t: 0, from, mesh, mat,
        done: () => {
          this.world.remove(mesh);
          mat.dispose();
          this.hang(true);
          done();
        },
      });
    });
  }

  /** the goal: a burst of block confetti */
  celebrate() {
    if (this.calm) return;
    this.dropConfetti(); // a new burst replaces one still in the air
    const n = 120;
    const sz = this.overview ? 0.16 : 0.1;
    const geo = new THREE.BoxGeometry(sz, sz, sz * 0.3);
    const mat = new THREE.MeshBasicMaterial();
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const v = new Float32Array(n * 6);
    const top = towerTop(this.blocks);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let k = 0; k < n; k++) {
      v[k * 6] = (Math.random() - 0.5) * 0.6;
      v[k * 6 + 1] = top + 0.3;
      v[k * 6 + 2] = (Math.random() - 0.5) * 0.6;
      v[k * 6 + 3] = (Math.random() - 0.5) * 3;
      v[k * 6 + 4] = 2.5 + Math.random() * 3;
      v[k * 6 + 5] = (Math.random() - 0.5) * 3;
      m4.makeTranslation(v[k * 6], v[k * 6 + 1], v[k * 6 + 2]);
      inst.setMatrixAt(k, m4);
      inst.setColorAt(k, col.set(BLOCK_COLORS[k % BLOCK_COLORS.length]));
    }
    this.world.add(inst);
    this.confetti = inst;
    this.confettiV = v;
    this.confettiT = 0;
    this.confettiRes = [geo, mat];
  }
  private confettiRes: [THREE.BufferGeometry, THREE.Material] | null = null;
  private dropConfetti() {
    if (!this.confetti) return;
    this.world.remove(this.confetti);
    this.confetti.dispose();
    this.confettiRes?.forEach((r) => r.dispose());
    this.confetti = null;
    this.confettiV = null;
    this.confettiRes = null;
  }

  /** the end: the camera pulls back to show the whole tower and the site */
  showAll(on = true) {
    this.overview = on;
    this.layout(false);
  }

  setCalm(calm: boolean) {
    this.calm = calm;
    if (this.tutor?.anim) this.tutor.anim.reducedMotion = calm;
  }

  cheer() {
    this.moves.praise++;
  }
  point() {
    this.moves.focus++;
  }
  wave() {
    this.moves.wave++;
  }

  /** where createTutor puts the tutor's root */
  get tutorParent(): THREE.Object3D {
    return this.world;
  }

  /** mount the tutor into this scene (ONE canvas). It stands beside the tower, turned toward the learner. */
  setTutor(t: SceneTutor | null) {
    if (this.tutor && this.tutor !== t) this.tutor.dispose();
    this.tutor = t;
    if (!t) return;
    if (t.anim) t.anim.reducedMotion = this.calm;
    t.root.position.set(TUTOR_SPOT.x, 0, TUTOR_SPOT.z);
    if (t.root.parent !== this.world) this.world.add(t.root);
  }

  /** the tutor's head in canvas fractions (0..1 from the top-left); visible = inside the panel */
  tutorHead(): { x: number; y: number; visible: boolean } {
    const p = this.tmpV.set(TUTOR_SPOT.x, TUTOR_SPOT.h + 0.12, TUTOR_SPOT.z).project(this.cam);
    const x = (p.x + 1) / 2, y = (1 - p.y) / 2;
    return { x, y, visible: x > 0.02 && x < 0.98 && y > 0.25 && y < 0.95 };
  }

  /** the tower's top in viewport px (for the +XP flight) */
  topOnScreen(): { x: number; y: number } {
    const p = new THREE.Vector3(0, towerTop(this.blocks), 0).project(this.cam);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  // ---------- frame ----------
  /** crane height + camera goal for the current tower (instant = no easing) */
  private layout(instant: boolean) {
    const top = towerTop(this.blocks);
    this.lift = craneLift(top);
    this.applyLift(this.lift);
    this.camGoal = cameraFor(top, this.aspect(), this.overview);
    if (instant || this.calm) {
      this.camTarget.fromArray(this.camGoal.target);
      this.camEye.fromArray(this.camGoal.eye);
    }
  }

  private applyLift(lift: number) {
    this.craneTop.position.y = lift;
    this.mast.visible = lift > 0.01;
    const h = lift + 0.04 * CRANE_SCALE;
    this.mast.scale.y = h;
    this.mastTex.repeat.set(1, Math.max(1, Math.round(h / (MAST_LOCAL.w * CRANE_SCALE))));
    const [hx, hy, hz] = hookWorld(lift);
    this.hook.position.set(hx, hy, hz);
  }

  private aspect() {
    const r = this.canvas.getBoundingClientRect();
    return r.height > 0 ? r.width / r.height : 1;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.ren.setPixelRatio(this.dpr.ratio);
    this.ren.setSize(r.width, r.height, false);
    this.cam.aspect = r.width / r.height;
    this.camGoal = cameraFor(towerTop(this.blocks), this.cam.aspect, this.overview);
    this.camTarget.fromArray(this.camGoal.target);
    this.camEye.fromArray(this.camGoal.eye);
    this.placeCam();
  }

  /** the camera at camEye looking at camTarget; the picture shifted down below the HUD */
  private placeCam() {
    this.cam.position.copy(this.camEye);
    this.cam.lookAt(this.camTarget);
    this.cam.updateProjectionMatrix();
    this.shiftY = this.camGoal.shiftY;
    this.cam.projectionMatrix.elements[9] = -this.shiftY;
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.cam.updateMatrixWorld();
  }

  private onVis = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else if (!this.disposed) {
      resetDpr(this.dpr);
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private tmpV = new THREE.Vector3();
  private focusV = new THREE.Vector3();
  private lookV = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private tmpE = new THREE.Euler();
  private tmpM = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);

  private frame = (now: number) => {
    const dtMs = Math.min(100, now - this.last);
    this.last = now;
    const dt = dtMs / 1000;
    this.time += dt;
    if (stepDpr(this.dpr, dtMs)) this.resize();

    // the camera eases toward its goal as the tower grows (calm: jumps)
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 2.6);
    this.camTarget.lerp(this.tmpV.fromArray(this.camGoal.target), k);
    this.camEye.lerp(this.tmpV.fromArray(this.camGoal.eye), k);
    this.placeCam();
    const vk = `${Math.round(this.camEye.y * 400)},${Math.round(this.camEye.x * 400)},${this.cam.aspect.toFixed(3)}`;
    if (this.onView && vk !== this.viewKey) {
      this.viewKey = vk;
      this.onView();
    }
    // the shadow light and the clouds follow the view up
    const cy = this.camTarget.y;
    this.key.position.set(-4, 9 + cy, 5);
    this.key.target.position.set(0, cy - 1, 0);
    this.clouds.position.y = cy * 0.75;

    // the hanging block swings gently
    this.hook.rotation.z = this.calm ? 0 : Math.sin(this.time * 1.7) * 0.07;
    this.hook.rotation.x = this.calm ? 0 : Math.sin(this.time * 1.3 + 1) * 0.04;

    // tower wobble after a landing
    if (this.wobble > 0.001 && !this.calm) {
      this.wobble *= Math.exp(-dt * 3.2);
      this.stack.rotation.z = Math.sin(this.time * 18) * 0.025 * this.wobble;
    } else this.stack.rotation.z = 0;

    for (const a of [...this.anims]) {
      a.t += dt;
      if (a.kind === "land") {
        const T = 0.55;
        const u = Math.min(1, a.t / T);
        const e = 1 - Math.pow(1 - u, 3);
        a.mesh.position.lerpVectors(a.from, a.to, e);
        // a small bounce when it lands
        if (u >= 1) {
          const b = a.t - T;
          const s = Math.max(0, Math.sin(b * 14)) * Math.exp(-b * 9);
          a.mesh.position.y = a.to.y + s * 0.06;
          a.mesh.scale.y = 1 - s * 0.06;
          if (b > 0.35) {
            this.anims.splice(this.anims.indexOf(a), 1);
            a.done();
          }
        }
      } else {
        // land on top (0.35 s), tip over the edge (0.45 s), fall and fade (0.9 s)
        const top = towerTop(this.blocks) + blockHeight(1) / 2;
        const t = a.t;
        if (t < 0.35) {
          const u = 1 - Math.pow(1 - t / 0.35, 3);
          a.mesh.position.lerpVectors(a.from, this.tmpV.set(0, top, 0), u);
        } else if (t < 0.8) {
          const u = (t - 0.35) / 0.45;
          a.mesh.position.set(0.2 * u, top, 0.2 * u);
          a.mesh.rotation.z = -u * 0.9;
          a.mesh.rotation.x = u * 0.5;
        } else {
          const u = Math.min(1, (t - 0.8) / 0.9);
          a.mesh.position.set(0.2 + 1.1 * u, top - 3.2 * u * u, 0.2 + 1.1 * u);
          a.mesh.rotation.z = -0.9 - u * 2.2;
          a.mesh.rotation.x = 0.5 + u;
          a.mat.opacity = Math.max(0, 1 - u * u);
          if (u >= 1) {
            this.anims.splice(this.anims.indexOf(a), 1);
            a.done();
          }
        }
      }
    }

    // confetti
    if (this.confetti && this.confettiV) {
      this.confettiT += dt;
      const v = this.confettiV;
      for (let i = 0; i < this.confetti.count; i++) {
        v[i * 6 + 4] -= (this.overview ? 2.2 : 3.6) * dt;
        v[i * 6] += v[i * 6 + 3] * dt;
        v[i * 6 + 1] += v[i * 6 + 4] * dt;
        v[i * 6 + 2] += v[i * 6 + 5] * dt;
        this.tmpQ.setFromEuler(this.tmpE.set(this.confettiT * 5 + i, this.confettiT * 3, 0));
        this.tmpM.compose(this.tmpV.set(v[i * 6], v[i * 6 + 1], v[i * 6 + 2]), this.tmpQ, this.one);
        this.confetti.setMatrixAt(i, this.tmpM);
      }
      this.confetti.instanceMatrix.needsUpdate = true;
      if (this.confettiT > (this.overview ? 7 : 4.5)) this.dropConfetti();
    }

    // the tutor (ONE canvas): moves from the counters, points at the tower's top
    if (this.tutor) {
      this.tutor.update(dt, {
        praiseCount: this.moves.praise,
        focusCount: this.moves.focus,
        waveCount: this.moves.wave,
        focus: this.focusV.set(0, towerTop(this.blocks) + 0.3, 0),
        lookAt: this.lookV.set(this.camEye.x, 0, this.camEye.z), // faces the learner
      });
    }

    this.ren.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.frame);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener("visibilitychange", this.onVis);
    for (const a of this.anims) if (a.kind === "fall") a.mat.dispose();
    this.anims = [];
    this.dropConfetti();
    this.tutor?.dispose();
    this.tutor = null;
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    this.ren.dispose();
    this.ren.forceContextLoss();
  }
}
