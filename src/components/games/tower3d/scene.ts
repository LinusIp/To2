// Blok minorasi 3D — the three.js scene (imperative; React owns only the canvas, see Tower3D.tsx).
// A 3×3 grid of rounded grass-and-soil tiles, the climbing crane (public/art/crane.glb, or a yellow box crane
// if it fails to load), the tower of rounded blocks, a goal line, a soft sky with soft clouds. One shadow-
// casting light (warm key from the top-left), a soft hemisphere fill. Geometries and materials are made once
// and reused; everything is disposed on exit. Pixel ratio ≤ 1.5 and adaptive (#4's pixelRatio helper).
// Motion (all off in calm mode / prefers-reduced-motion): the next block swings on the hook; a right answer
// lowers it onto the tower with a small bounce and a wobble; a wrong one lands, tips off the side, falls and
// fades; the goal throws confetti.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { newDpr, resetDpr, stepDpr } from "@/lib/anim/pixelRatio";
import { BLOCK_W, CABLE, CRANE_SCALE, CRANE_TILE, CRANE_YAW, FLOOR_H, GOAL_FLOORS, HOOK_LOCAL, TILE, blockHeight, cameraFor, craneLift, goalY, stackYs, towerTop } from "./layout";

export const BLOCK_COLORS = ["#3b82f6", "#f28c38", "#2f9a4f", "#ffc42e", "#e5533d", "#8b5cf6"] as const;
const HANG_GREY = "#c9cfdd";

type Anim =
  | { kind: "land"; t: number; from: THREE.Vector3; to: THREE.Vector3; mesh: THREE.Mesh; m: number; done: () => void }
  | { kind: "fall"; t: number; from: THREE.Vector3; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; dir: number; done: () => void };

function labelTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(0,0,0,0)";
  g.fillRect(0, 0, 128, 64);
  g.font = "900 54px Outfit, Nunito, system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = 6;
  g.strokeStyle = "rgba(0,0,0,.25)";
  g.strokeText(text, 64, 34);
  g.fillStyle = "#ffffff";
  g.fillText(text, 64, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TowerScene {
  private ren: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private dpr = newDpr(typeof window !== "undefined" ? window.devicePixelRatio : 1);
  private raf = 0;
  private last = 0;
  private time = 0;
  private calm: boolean;
  private disposables: { dispose(): void }[] = [];

  // shared resources
  private blockGeo: THREE.BufferGeometry[] = []; // by multiplier 1..3
  private blockMat: THREE.MeshStandardMaterial[] = [];
  private greyMat: THREE.MeshStandardMaterial;
  private labelMat: Record<string, THREE.MeshBasicMaterial> = {};
  private labelGeo = new THREE.PlaneGeometry(BLOCK_W * 0.86, BLOCK_W * 0.43);

  // the world
  private world = new THREE.Group();
  private stack = new THREE.Group();
  private stackMeshes: THREE.Mesh[] = [];
  private blocks: number[] = [];
  private crane = new THREE.Group(); // model or fallback, at the corner tile; climbs with the tower
  private mast: THREE.Mesh;
  private hook = new THREE.Group(); // pivot at the hook: cable + hanging block swing around it
  private cable: THREE.Mesh;
  private hanging: THREE.Mesh | null = null;
  private goal: THREE.Group;
  private anims: Anim[] = [];
  private wobble = 0;
  private camY = 1;
  private confetti: THREE.InstancedMesh | null = null;
  private confettiV: Float32Array | null = null;
  private confettiT = 0;
  private key: THREE.DirectionalLight;
  private mastTex: THREE.CanvasTexture;
  /** called when the camera moved (the overlaid tutor re-places itself) */
  onView: (() => void) | null = null;
  private lastViewY = NaN;

  constructor(private canvas: HTMLCanvasElement, opts: { calm: boolean }) {
    this.calm = opts.calm;
    this.ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.ren.outputColorSpace = THREE.SRGBColorSpace;
    this.ren.toneMapping = THREE.NeutralToneMapping;
    this.ren.toneMappingExposure = 1.12;
    this.ren.shadowMap.enabled = true;
    this.ren.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ren.setPixelRatio(this.dpr.ratio);

    this.scene.background = new THREE.Color("#cfe6ff");
    this.scene.fog = new THREE.Fog("#cfe6ff", 18, 34);

    // light: warm key from the top-left (the one shadow caster), soft sky/ground fill
    this.scene.add(new THREE.HemisphereLight(0xf3f7ff, 0x8a7a60, 1.6));
    this.key = new THREE.DirectionalLight(0xffe7c4, 2.4);
    this.key.position.set(-4, 9, 5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 4;
    this.key.shadow.bias = -0.0008;
    const sc = this.key.shadow.camera;
    sc.left = -3.5;
    sc.right = 3.5;
    sc.top = 6;
    sc.bottom = -2.5;
    sc.near = 1;
    sc.far = 30;
    this.scene.add(this.key);
    this.scene.add(this.key.target);
    const fill = new THREE.DirectionalLight(0xdfe9ff, 0.55);
    fill.position.set(6, 4, 3);
    this.scene.add(fill);

    // shared block resources
    for (let m = 1; m <= 3; m++) {
      const h = blockHeight(m) - 0.03;
      // corner radius ≈ 12 % of the block size (never more than the block allows)
      const geo = new RoundedBoxGeometry(BLOCK_W, h, BLOCK_W, 3, Math.min(BLOCK_W * 0.12, h / 2.5));
      this.blockGeo.push(geo);
      this.disposables.push(geo);
    }
    for (const c of BLOCK_COLORS) {
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 0.35, metalness: 0 });
      this.blockMat.push(mat);
      this.disposables.push(mat);
    }
    this.greyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(HANG_GREY), roughness: 0.4 });
    this.disposables.push(this.greyMat, this.labelGeo);

    this.scene.add(this.world);
    this.buildSky();
    this.buildGround();
    this.world.add(this.stack);

    // the crane: a mast that extends as it climbs + the model (or a fallback) on top of it
    // a lattice section (yellow with dark cross braces), repeated up the mast as the crane climbs
    const lc = document.createElement("canvas");
    lc.width = 64;
    lc.height = 64;
    const lg = lc.getContext("2d")!;
    lg.fillStyle = "#3a3f52";
    lg.fillRect(0, 0, 64, 64);
    lg.strokeStyle = "#f2b705";
    lg.lineWidth = 9;
    lg.strokeRect(4.5, 4.5, 55, 55);
    lg.lineWidth = 6;
    lg.beginPath();
    lg.moveTo(6, 6);
    lg.lineTo(58, 58);
    lg.moveTo(58, 6);
    lg.lineTo(6, 58);
    lg.stroke();
    this.mastTex = new THREE.CanvasTexture(lc);
    this.mastTex.colorSpace = THREE.SRGBColorSpace;
    this.mastTex.wrapS = this.mastTex.wrapT = THREE.RepeatWrapping;
    const mastMat = new THREE.MeshStandardMaterial({ map: this.mastTex, roughness: 0.55 });
    const mastGeo = new THREE.BoxGeometry(0.38, 1, 0.38);
    this.disposables.push(this.mastTex);
    this.mast = new THREE.Mesh(mastGeo, mastMat);
    this.mast.castShadow = true;
    this.mast.position.set(CRANE_TILE.x * TILE, 0, CRANE_TILE.z * TILE);
    this.mast.visible = false;
    this.world.add(this.mast);
    this.disposables.push(mastMat, mastGeo);
    this.crane.position.set(CRANE_TILE.x * TILE, 0, CRANE_TILE.z * TILE);
    this.crane.rotation.y = CRANE_YAW;
    this.world.add(this.crane);
    void this.loadCrane();

    // the hook pivot (world space: hook point of the crane), cable + hanging block hang from it
    const cableGeo = new THREE.CylinderGeometry(0.012, 0.012, CABLE, 6);
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x3a3f52, roughness: 0.6 });
    this.cable = new THREE.Mesh(cableGeo, cableMat);
    this.cable.position.y = -CABLE / 2;
    this.hook.add(this.cable);
    this.world.add(this.hook);
    this.disposables.push(cableGeo, cableMat);

    // goal line: a thin red ring of dashes around the tower at 10 floors, and a small flag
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
    // soft clouds: a few flattened spheres, far behind the site
    const geo = new THREE.SphereGeometry(1, 16, 12);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
    const puffs: [number, number, number, number][] = [
      [-7, 7.5, -10, 1.6], [-5.6, 7.9, -10.2, 1.2], [-8.3, 7.4, -9.8, 1.0],
      [6, 9, -12, 1.8], [7.8, 8.7, -12.2, 1.3], [4.4, 8.6, -11.6, 1.1],
      [1.5, 11.5, -15, 1.4], [2.9, 11.7, -15, 1.0],
    ];
    for (const [x, y, z, r] of puffs) {
      const p = new THREE.Mesh(geo, mat);
      p.position.set(x, y, z);
      p.scale.set(r * 1.6, r * 0.7, r);
      this.scene.add(p);
    }
    this.disposables.push(geo, mat);
  }

  private buildGround() {
    const soilGeo = new RoundedBoxGeometry(TILE * 0.98, 0.55, TILE * 0.98, 3, 0.08);
    const grassGeo = new RoundedBoxGeometry(TILE * 0.99, 0.16, TILE * 0.99, 3, 0.06);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0xa8683a, roughness: 0.9 });
    const soilMat2 = new THREE.MeshStandardMaterial({ color: 0x96592f, roughness: 0.9 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x6fbf48, roughness: 0.8 });
    const grassMat2 = new THREE.MeshStandardMaterial({ color: 0x62b23f, roughness: 0.8 });
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const odd = (i + j) & 1;
        const soil = new THREE.Mesh(soilGeo, odd ? soilMat2 : soilMat);
        soil.position.set(i * TILE, -0.08 - 0.275, j * TILE);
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
    try {
      const draco = new DRACOLoader().setDecoderPath("/draco/");
      const gl = await new GLTFLoader().setDRACOLoader(draco).loadAsync("/art/crane.glb");
      draco.dispose();
      if (this.disposed) return;
      const model = gl.scene;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
        for (const m of mats) {
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          this.disposables.push(m);
          if (m.map) this.disposables.push(m.map);
        }
        this.disposables.push(mesh.geometry);
      });
      model.scale.setScalar(CRANE_SCALE);
      this.crane.add(model);
    } catch {
      if (this.disposed) return;
      this.crane.add(this.fallbackCrane());
    }
  }

  /** a simple yellow box crane (if crane.glb can't load): same size and hook point as the model */
  private fallbackCrane(): THREE.Group {
    const g = new THREE.Group();
    const yel = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x4a4f60, roughness: 0.6 });
    const S = CRANE_SCALE;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const geo = new THREE.BoxGeometry(w * S, h * S, d * S);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x * S, y * S, z * S);
      mesh.castShadow = true;
      g.add(mesh);
      this.disposables.push(geo);
    };
    box(0.22, 0.06, 0.22, 0, 0.03, 0, dark); // base
    box(0.09, 0.8, 0.09, 0, 0.43, 0, yel); // mast
    box(0.62, 0.05, 0.06, 0.12, 0.82, 0, yel); // jib
    box(0.12, 0.08, 0.1, -0.17, 0.79, 0, dark); // counterweight
    box(0.02, 0.4, 0.02, HOOK_LOCAL.x, 0.6, 0, dark); // hoist line
    this.disposables.push(yel, dark);
    return g;
  }

  private disposed = false;

  // ---------- state ----------
  /** the placed blocks (multipliers), instantly (start / calm) */
  setBlocks(blocks: readonly number[]) {
    for (const m of this.stackMeshes) this.stack.remove(m);
    this.stackMeshes = [];
    this.blocks = [];
    for (const m of blocks) this.addBlock(m, this.stackMeshes.length);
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
        lm = this.labelMat[label] = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        this.disposables.push(tex, lm);
      }
      // on the face toward the camera (+z) and on the +x face too, so the 3/4 view always shows it
      const front = new THREE.Mesh(this.labelGeo, lm);
      front.position.z = BLOCK_W / 2 + 0.002;
      const side = new THREE.Mesh(this.labelGeo, lm);
      side.position.x = BLOCK_W / 2 + 0.002;
      side.rotation.y = Math.PI / 2;
      mesh.add(front, side);
    }
    return mesh;
  }

  private addBlock(m: number, index: number) {
    const mesh = this.makeBlock(m, this.matFor(index), m > 1 ? `×${m}` : undefined);
    const ys = stackYs([...this.blocks, m]);
    mesh.position.set(0, ys[ys.length - 1] + blockHeight(m) / 2, 0);
    this.stack.add(mesh);
    this.stackMeshes.push(mesh);
    this.blocks.push(m);
    return mesh;
  }

  /** show (or hide) the next block hanging from the hook */
  hang(show: boolean) {
    if (this.hanging) {
      this.hook.remove(this.hanging);
      this.hanging = null;
    }
    if (!show) {
      this.cable.visible = false;
      return;
    }
    this.cable.visible = true;
    this.hanging = this.makeBlock(1, this.greyMat);
    this.hanging.position.y = -CABLE - blockHeight(1) / 2;
    this.hook.add(this.hanging);
  }

  /** a right answer: the block (multiplier m) is lowered onto the tower */
  land(m: number): Promise<void> {
    return new Promise((done) => {
      const index = this.blocks.length;
      const from = this.hookWorld().add(new THREE.Vector3(0, -CABLE - blockHeight(m) / 2, 0));
      this.hang(false);
      if (this.calm) {
        this.addBlock(m, index);
        this.layout(false);
        return done();
      }
      const mesh = this.makeBlock(m, this.matFor(index), m > 1 ? `×${m}` : undefined);
      mesh.position.copy(from);
      this.world.add(mesh);
      const to = new THREE.Vector3(0, towerTop(this.blocks) + blockHeight(m) / 2, 0);
      this.anims.push({
        kind: "land", t: 0, from, to, mesh, m,
        done: () => {
          this.world.remove(mesh);
          this.addBlock(m, index);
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
      const from = this.hookWorld().add(new THREE.Vector3(0, -CABLE - blockHeight(1) / 2, 0));
      this.hang(false);
      if (this.calm) {
        this.hang(true);
        return done();
      }
      const mat = this.greyMat.clone();
      mat.transparent = true;
      const mesh = this.makeBlock(1, mat);
      mesh.position.copy(from);
      this.world.add(mesh);
      this.anims.push({
        kind: "fall", t: 0, from, mesh, mat, dir: 1,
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
    if (this.calm || this.confetti) return;
    const n = 90;
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.02);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: false });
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
    this.disposables.push(geo, mat);
  }

  setCalm(calm: boolean) {
    this.calm = calm;
  }

  /** the tower's top in canvas-relative px (for the +XP flight) */
  topOnScreen(): { x: number; y: number } {
    const p = new THREE.Vector3(0, towerTop(this.blocks), 0).applyMatrix4(this.world.matrixWorld).project(this.cam);
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }

  /** a person standing at ground (x, z), `h` units tall, in canvas fractions: feet point + on-screen height */
  personOnScreen(x: number, z: number, h: number): { fx: number; fy: number; fh: number } {
    this.cam.updateMatrixWorld();
    const feet = new THREE.Vector3(x, 0, z).project(this.cam);
    const head = new THREE.Vector3(x, h, z).project(this.cam);
    return { fx: (feet.x + 1) / 2, fy: (1 - feet.y) / 2, fh: (head.y - feet.y) / 2 };
  }

  // ---------- frame ----------
  private hookWorld(): THREE.Vector3 {
    return this.hook.position.clone();
  }

  /** crane height + camera for the current tower (instant = no easing) */
  private layout(instant: boolean) {
    const top = towerTop(this.blocks);
    const lift = craneLift(top);
    this.crane.position.y = lift;
    this.mast.visible = lift > 0.01;
    this.mast.scale.y = Math.max(0.01, lift);
    this.mast.position.y = lift / 2;
    this.mastTex.repeat.set(1, Math.max(1, Math.round(lift / 0.38)));
    // the hook point in world space
    const c = Math.cos(CRANE_YAW), s = Math.sin(CRANE_YAW);
    const hx = HOOK_LOCAL.x * CRANE_SCALE, hz = HOOK_LOCAL.z * CRANE_SCALE;
    this.hook.position.set(CRANE_TILE.x * TILE + hx * c + hz * s, HOOK_LOCAL.y * CRANE_SCALE + lift, CRANE_TILE.z * TILE - hx * s + hz * c);
    const cam = cameraFor(top, this.aspect());
    if (instant) this.camY = cam.target[1];
    this.camTarget = cam;
  }

  private camTarget = cameraFor(0, 1);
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
    this.cam.updateProjectionMatrix();
    this.camTarget = cameraFor(towerTop(this.blocks), this.cam.aspect);
    this.placeCam();
  }

  private placeCam() {
    const tgt = this.camTarget;
    const dy = this.camY - tgt.target[1];
    this.cam.position.set(tgt.eye[0], tgt.eye[1] + dy, tgt.eye[2]);
    this.cam.lookAt(tgt.target[0], this.camY, tgt.target[2]);
  }

  private onVis = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else {
      resetDpr(this.dpr);
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  private frame = (now: number) => {
    const dtMs = Math.min(100, now - this.last);
    this.last = now;
    const dt = dtMs / 1000;
    this.time += dt;
    if (stepDpr(this.dpr, dtMs)) this.resize();

    // camera eases up as the tower grows (calm: jumps)
    const tgt = this.camTarget;
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 3);
    this.camY += (tgt.target[1] - this.camY) * k;
    const dy = this.camY - tgt.target[1];
    this.cam.position.set(tgt.eye[0], tgt.eye[1] + dy, tgt.eye[2]);
    this.cam.lookAt(tgt.target[0], this.camY, tgt.target[2]);
    if (this.onView && !(Math.abs(this.camY - this.lastViewY) < 0.002)) {
      this.lastViewY = this.camY;
      this.onView();
    }
    // the shadow light follows the tower up
    this.key.position.set(-4, 9 + this.camY, 5);
    this.key.target.position.set(0, this.camY - 1, 0);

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
          a.mesh.position.y = a.to.y + Math.max(0, Math.sin(b * 14) * 0.06 * Math.exp(-b * 9));
          a.mesh.scale.y = 1 - Math.max(0, Math.sin(b * 14)) * 0.06 * Math.exp(-b * 9);
          if (b > 0.35) {
            this.anims.splice(this.anims.indexOf(a), 1);
            a.done();
          }
        }
      } else {
        // land on top (0.35 s), tip over the edge (0.35 s), fall and fade (0.7 s)
        const top = towerTop(this.blocks) + blockHeight(1) / 2;
        const t = a.t;
        if (t < 0.35) {
          const u = 1 - Math.pow(1 - t / 0.35, 3);
          a.mesh.position.lerpVectors(a.from, new THREE.Vector3(0, top, 0), u);
        } else if (t < 0.7) {
          const u = (t - 0.35) / 0.35;
          a.mesh.position.set(0.18 * u, top, 0.18 * u);
          a.mesh.rotation.z = -u * 0.9;
          a.mesh.rotation.x = u * 0.5;
        } else {
          const u = (t - 0.7) / 0.7;
          a.mesh.position.set(0.18 + 1.1 * u, top - 3.2 * u * u, 0.18 + 1.1 * u);
          a.mesh.rotation.z = -0.9 - u * 2.2;
          a.mesh.rotation.x = 0.5 + u;
          a.mat.opacity = Math.max(0, 1 - u);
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
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (let i = 0; i < this.confetti.count; i++) {
        v[i * 6 + 4] -= 6 * dt;
        v[i * 6] += v[i * 6 + 3] * dt;
        v[i * 6 + 1] += v[i * 6 + 4] * dt;
        v[i * 6 + 2] += v[i * 6 + 5] * dt;
        e.set(this.confettiT * 5 + i, this.confettiT * 3, 0);
        q.setFromEuler(e);
        m4.compose(new THREE.Vector3(v[i * 6], v[i * 6 + 1], v[i * 6 + 2]), q, new THREE.Vector3(1, 1, 1));
        this.confetti.setMatrixAt(i, m4);
      }
      this.confetti.instanceMatrix.needsUpdate = true;
      if (this.confettiT > 3) {
        this.world.remove(this.confetti);
        this.confetti.dispose();
        this.confetti = null;
        this.confettiV = null;
      }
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
    this.confetti?.dispose();
    for (const d of this.disposables) d.dispose();
    this.ren.dispose();
    this.ren.forceContextLoss();
  }
}

export const GOAL = GOAL_FLOORS;
export const FLOOR = FLOOR_H;
