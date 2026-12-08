// The classroom stage's three.js part (lazy chunk: imported by ClassroomStage only when the stage is
// on screen). One transparent canvas over the painting: the live Tripo tutor (src/lib/tutor) under an
// orthographic camera that shows exactly the image rectangle the DOM shows (geometry.ts), lit to match
// the painting (warm sun from the left window, warm ambient, cool rim from the right), plus a soft
// floor shadow. One rAF loop; it stops when the stage is hidden or off-screen.
import * as THREE from "three";
import { loadTripoRig, type TripoId } from "@/lib/tutor/load";
import { createTutorController, type TutorController, type TutorControllerEx } from "@/lib/tutor/controller";
import type { CustomTutor } from "./types";
import { newDpr, resetDpr, stepDpr } from "@/lib/anim/pixelRatio";
import { FLAT, FLOOR_Z, IMG, SPOTS_IMG, TUTOR_HEIGHT, flatToWorldXYZ, frustum, type View } from "./geometry";

export { THREE };

export interface Stage3D {
  setView(v: View, cw: number, ch: number): void;
  /** load a tutor (replaces the current one); resolves with its controller, placed at the front spot */
  setTutor(id: TripoId | CustomTutor, calm: boolean): Promise<TutorController>;
  setRunning(on: boolean): void;
  /**
   * Move the tutor's floor line (image y of his feet) over `ms`, eased. The controller walks only along its floor (it keeps
   * root.y); in this scene "towards the board" is UP the screen (front y 1150 → the wall's 1015), so the stage moves it.
   */
  moveFloor(feetY: number, ms: number): Promise<void>;
  /** frame stats since the last call (for the dev page) */
  stats(): { fps: number; ms: number; calls: number; triangles: number; dpr: number };
  /** the tutor's current 3D bounds as an image-px rect (tests: the tutor must never cover chalk) */
  tutorBox(): { x: number; y: number; w: number; h: number } | null;
  /** the tutor's x extent (image px) in each horizontal band [edges[i], edges[i+1]) of image y; null where empty */
  tutorBands(edges: number[]): ({ x0: number; x1: number } | null)[];
  dispose(): void;
}

/** A tutor that does nothing visible (no WebGL / model failed): keeps every promise timing honest. */
export function nullTutor(): TutorController {
  const root = new THREE.Group();
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  return {
    root,
    update() {},
    say: (text) => wait(Math.min(5000, 400 + text.split(/\s+/).length * 330)),
    lookAt() {},
    gesture: () => wait(600),
    walkTo: async (s) => void root.position.copy(s),
    write: (_p, ms) => wait(ms),
    penUp() {},
    event() {},
    setCalm() {},
    dispose() {},
  };
}

/**
 * A tutor that forwards every call to `current`, swappable: the stage hands this out when the 3D tutor is slow to
 * arrive (the lesson can start), then swaps the real one in at the same spot. `root` always reads the current one.
 */
export function delegatingTutor(initial: TutorController): TutorController & { swap(next: TutorController): void; readonly real: boolean } {
  let cur = initial;
  let real = false;
  return {
    get root() {
      return cur.root;
    },
    get real() {
      return real;
    },
    swap(next) {
      next.root.position.copy(cur.root.position);
      next.root.rotation.copy(cur.root.rotation);
      cur = next;
      real = true;
    },
    update: (dt) => cur.update(dt),
    say: (t, a) => cur.say(t, a),
    lookAt: (t) => cur.lookAt(t),
    gesture: (g) => cur.gesture(g),
    walkTo: (s) => cur.walkTo(s),
    write: (p, ms) => cur.write(p, ms),
    penUp: () => cur.penUp(),
    event: (e) => cur.event(e),
    setCalm: (c) => cur.setCalm(c),
    dispose: () => cur.dispose(),
  };
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(60,30,10,0.42)");
  grad.addColorStop(1, "rgba(60,30,10,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createStage3D(canvas: HTMLCanvasElement): Stage3D {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const dpr = newDpr(window.devicePixelRatio, 2);
  renderer.setPixelRatio(dpr.ratio);

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -3000, 3000);
  cam.position.set(0, 0, 1500);

  const hemi = new THREE.HemisphereLight(0xfff1df, 0xc9a07a, 1.35);
  const sun = new THREE.DirectionalLight(0xffd29a, 2.4);
  sun.position.set(-600, 500, 700);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 0.9);
  rim.position.set(700, 300, -300);
  scene.add(hemi, sun, rim);

  const shadowTex = shadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.renderOrder = -1;
  scene.add(shadow);

  let tutor: TutorController | null = null;
  /** an eased move of the tutor's floor line (see moveFloor) */
  let floor: { from: number; to: number; t0: number; ms: number; done: () => void } | null = null;
  /** the tutor's feet line (image y), enforced every frame (null = leave it to the controller) */
  let feetY: number | null = null;
  let tutorScale = 1;
  let loadSeq = 0;
  let cw = 1;
  let ch = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  let disposed = false;
  // stats
  let frames = 0;
  let busy = 0;
  let statT0 = performance.now();

  function resize() {
    renderer.setPixelRatio(dpr.ratio);
    renderer.setSize(cw, ch, false);
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const t0 = performance.now();
    const dtMs = last ? now - last : 16.7;
    last = now;
    if (stepDpr(dpr, dtMs)) resize();
    const dt = Math.min(0.05, dtMs / 1000);
    if (tutor) {
      tutor.update(dt);
      if (floor) {
        const p = Math.min(1, (now - floor.t0) / floor.ms);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        feetY = floor.from + (floor.to - floor.from) * e;
        if (p >= 1) {
          floor.done();
          floor = null;
        }
      }
      // every frame, after the controller: its walks keep the y they started with, so the stage owns the feet line
      if (feetY !== null) tutor.root.position.y = -feetY;
      const p = tutor.root.position;
      shadow.visible = tutor.root.visible;
      shadow.position.set(p.x, p.y - 4, p.z - 60);
      shadow.scale.set(240 * (tutorScale / 0.85), 52 * (tutorScale / 0.85), 1);
    } else shadow.visible = false;
    renderer.render(scene, cam);
    frames++;
    busy += performance.now() - t0;
  }

  function setRunning(on: boolean) {
    if (disposed || on === running) return;
    running = on;
    if (on) {
      last = 0;
      resetDpr(dpr);
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }

  return {
    setView(v, w, h) {
      if (w !== cw || h !== ch) {
        cw = Math.max(1, w);
        ch = Math.max(1, h);
        resize();
      }
      const [l, r, t, b] = frustum(v, cw, ch);
      cam.left = l;
      cam.right = r;
      cam.top = t;
      cam.bottom = b;
      cam.updateProjectionMatrix();
      if (!running && tutor) renderer.render(scene, cam); // keep a paused stage in sync (calm snap, resize)
    },

    async setTutor(id, calm) {
      const seq = ++loadSeq;
      let ctl: TutorController;
      let height: number;
      if (typeof id === "string") {
        const rig = await loadTripoRig(id);
        if (disposed || seq !== loadSeq) {
          rig.dispose();
          throw new Error("superseded");
        }
        ctl = createTutorController(rig, { calm });
        height = rig.height;
      } else {
        // a custom tutor (speaking-buddy): it builds its own controller; placed exactly like a board tutor
        const made = await id.load(calm);
        if (disposed || seq !== loadSeq) {
          made.ctl.dispose();
          throw new Error("superseded");
        }
        ({ ctl, height } = made);
      }
      tutorScale = TUTOR_HEIGHT / (height || 750);
      ctl.root.scale.setScalar(tutorScale);
      ctl.root.position.set(SPOTS_IMG.front.x, -SPOTS_IMG.front.y, FLOOR_Z);
      feetY = SPOTS_IMG.front.y;
      floor?.done();
      floor = null;
      // where "learner" / "board" / "answers" are in this scene (the camera looks down −Z)
      (ctl as Partial<TutorControllerEx>).setAnchors?.({
        learner: new THREE.Vector3(IMG.w / 2, -SPOTS_IMG.front.y + TUTOR_HEIGHT * 0.85, 3000),
        board: new THREE.Vector3(...flatToWorldXYZ(FLAT.w / 2, FLAT.h / 2)),
        answers: new THREE.Vector3(IMG.w / 2, -IMG.h, 1500),
      });
      if (tutor) {
        scene.remove(tutor.root);
        tutor.dispose();
      }
      tutor = ctl;
      scene.add(ctl.root);
      renderer.compile(scene, cam); // no shader hitch on the first frame
      return ctl;
    },

    setRunning,

    moveFloor(target, ms) {
      if (!tutor) return Promise.resolve();
      floor?.done();
      const from = feetY ?? -tutor.root.position.y;
      if (Math.abs(from - target) < 0.5 || ms <= 0 || !running) {
        floor = null;
        feetY = target;
        tutor.root.position.y = -target;
        return Promise.resolve();
      }
      return new Promise<void>((done) => {
        floor = { from, to: target, t0: performance.now(), ms, done };
        // finishes even if frames stop (hidden tab): snap to the end
        setTimeout(() => {
          if (floor && floor.done === done) {
            feetY = target;
            if (tutor) tutor.root.position.y = -target;
            floor = null;
            done();
          }
        }, ms + 120);
      });
    },

    stats() {
      const now = performance.now();
      const secs = Math.max(0.001, (now - statT0) / 1000);
      const out = {
        fps: frames / secs,
        ms: frames ? busy / frames : 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        dpr: dpr.ratio,
      };
      frames = 0;
      busy = 0;
      statT0 = now;
      return out;
    },

    tutorBands(edges) {
      const out: ({ x0: number; x1: number } | null)[] = edges.slice(1).map(() => null);
      if (!tutor) return out;
      tutor.root.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      const visible = (o: THREE.Object3D): boolean => o.visible && (!o.parent || o === tutor!.root || visible(o.parent));
      tutor.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !visible(m)) return;
        const pos = m.geometry.getAttribute("position");
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          const y = -v.y;
          for (let k = 0; k < out.length; k++)
            if (y >= edges[k] && y < edges[k + 1]) {
              const b = out[k];
              out[k] = b ? { x0: Math.min(b.x0, v.x), x1: Math.max(b.x1, v.x) } : { x0: v.x, x1: v.x };
              break;
            }
        }
      });
      return out;
    },

    tutorBox() {
      if (!tutor) return null;
      tutor.root.updateMatrixWorld(true);
      // visible meshes only (hidden mouth frames / lids don't count)
      const b = new THREE.Box3();
      const visible = (o: THREE.Object3D): boolean => o.visible && (!o.parent || o === tutor!.root || visible(o.parent));
      const v = new THREE.Vector3();
      tutor.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !visible(m)) return;
        // this mesh's own vertices, exact (a rotated bounding box would be far too loose; expandByObject would
        // also take its hidden children)
        const pos = m.geometry.getAttribute("position");
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
      });
      if (b.isEmpty()) return null;
      // world = image px with y flipped (geometry.ts imageToWorldXYZ)
      return { x: b.min.x, y: -b.max.y, w: b.max.x - b.min.x, h: b.max.y - b.min.y };
    },

    dispose() {
      disposed = true;
      setRunning(false);
      cancelAnimationFrame(raf);
      // a floor move in progress ends now (a lesson awaiting it — "Faqat doska" switched on mid-walk — goes on)
      floor?.done();
      floor = null;
      if (tutor) {
        scene.remove(tutor.root);
        tutor.dispose();
        tutor = null;
      }
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
