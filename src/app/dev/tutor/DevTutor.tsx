"use client";
// /dev/tutor — test bench for the tutor runtime (src/lib/tutor): pick a Tripo tutor, fire every
// lesson event and gesture, aim the look-at, walk to spots, write a sample stroke (the chalk line is
// drawn from the REAL chalk-tip position, so you can see the IK stay on the line), talk with a
// generated test clip (WebAudio analyser lip-sync) or speechSynthesis (text envelope), toggle calm
// mode, and read fps / draw calls. No VoiceLab: 0 credits.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { loadTripoRig, TRIPO_IDS, type TripoId } from "@/lib/tutor/load";
import { createTutorController, GESTURES, LESSON_EVENTS, type TutorControllerEx, type TutorDebug } from "@/lib/tutor/controller";

// ── world layout (rig units: a tutor is ≈ 750 tall, feet at y = 0) ───────────────────────────
// the chalk reaches ≈ shoulder − 0.95 reach … shoulder + 0.85 reach (ctl.writeBand(): ≈ 276–643 for Ziyo)
const BOARD = { left: -150, right: 1250, top: 650, bottom: 260, z: -260 };
const FLAT = { w: 1000, h: 625 };
const flatToWorld = (fx: number, fy: number, out = new THREE.Vector3()) =>
  out.set(BOARD.left + (fx / FLAT.w) * (BOARD.right - BOARD.left), BOARD.top - (fy / FLAT.h) * (BOARD.top - BOARD.bottom), BOARD.z + 2);
const SPOTS: Record<string, THREE.Vector3> = {
  left: new THREE.Vector3(-60, 0, 260),
  centre: new THREE.Vector3(450, 0, 320),
  right: new THREE.Vector3(1050, 0, 260),
  board: new THREE.Vector3(20, 0, -140),
};
const ANSWERS = new THREE.Vector3(450, 60, 700);
const BOARD_CENTRE = new THREE.Vector3((BOARD.left + BOARD.right) / 2, (BOARD.top + BOARD.bottom) / 2, BOARD.z);

type Pt = [number, number];
// "2 + 3 = 5" on the first row, "x = 5" on a low row (he bends for it); flat board coords
const ROW1: Pt[][] = [
  [[100, 120], [114, 104], [138, 101], [154, 116], [150, 140], [100, 196], [162, 196]],
  [[200, 152], [252, 152]],
  [[226, 126], [226, 178]],
  [[290, 110], [330, 104], [342, 124], [312, 148], [344, 166], [336, 190], [290, 196]],
  [[382, 140], [432, 140]],
  [[382, 166], [432, 166]],
  [[512, 104], [476, 104], [470, 146], [506, 140], [522, 166], [506, 196], [470, 192]],
];
const ROW2: Pt[][] = [
  [[110, 470], [160, 540]],
  [[160, 470], [110, 540]],
  [[200, 495], [250, 495]],
  [[200, 520], [250, 520]],
  [[330, 468], [294, 468], [288, 506], [324, 500], [340, 524], [324, 548], [288, 544]],
];

/** a speech-like test clip: voiced syllables with stressed ones, as a WAV blob URL (no network) */
function makeTestClip(seconds = 3.2): string {
  const sr = 22050;
  const n = Math.floor(seconds * sr);
  const pcm = new Int16Array(n);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let t = 0.15;
  const syll: { a: number; b: number; amp: number }[] = [];
  let i = 0;
  while (t < seconds - 0.3) {
    const len = 0.12 + rnd() * 0.14;
    syll.push({ a: t, b: t + len, amp: i % 3 === 0 ? 1 : 0.5 + rnd() * 0.15 });
    t += len + (rnd() < 0.15 ? 0.25 : 0.04 + rnd() * 0.05);
    i++;
  }
  for (let k = 0; k < n; k++) {
    const s = k / sr;
    let env = 0;
    for (const y of syll)
      if (s >= y.a && s < y.b) {
        const u = (s - y.a) / (y.b - y.a);
        env = y.amp * Math.sin(Math.PI * u);
      }
    const f0 = 135 + 20 * Math.sin(s * 3);
    const voice = Math.sin(2 * Math.PI * f0 * s) * 0.6 + Math.sin(4 * Math.PI * f0 * s) * 0.25 + Math.sin(6 * Math.PI * f0 * s) * 0.12;
    pcm[k] = Math.max(-32767, Math.min(32767, (voice * 0.85 + (rnd() - 0.5) * 0.15) * env * 0.55 * 32767));
  }
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, j) => v.setUint8(o + j, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

const SAMPLE = "Salom! Bugun kasrlarni qo'shishni o'rganamiz. Doskaga qara.";

interface Bench {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  ctl: TutorControllerEx | null;
  shadow: THREE.Mesh;
  ink: THREE.Line;
  inkPos: Float32Array;
  inkCount: number;
  chalkTip: THREE.Vector3;
  fps: number;
  frameMs: number;
  calls: number;
  tris: number;
}

const INK_MAX = 4000;

export default function DevTutor() {
  const mount = useRef<HTMLDivElement>(null);
  const bench = useRef<Bench | null>(null);
  const [tutor, setTutor] = useState<TripoId>("ziyo");
  const [calm, setCalm] = useState(false);
  // ?bare=1: stage only (for the recordings in docs/recordings/tutor-anim, driven through window.__dev)
  const [bare, setBare] = useState(false);
  const [caption, setCaption] = useState("");
  useEffect(() => setBare(new URLSearchParams(window.location.search).has("bare")), []);
  const [status, setStatus] = useState("yuklanmoqda…");
  const [dbg, setDbg] = useState<TutorDebug | null>(null);
  const [perf, setPerf] = useState({ fps: 0, ms: 0, calls: 0, tris: 0 });
  const busy = useRef(0);
  const audioUrl = useRef<string | null>(null);

  // renderer + room, once
  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(new THREE.Color("#e9c9a5"));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "Tutor test stage");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 10, 20000);
    camera.position.set(560, 700, 3900);
    camera.lookAt(560, 380, -80);
    // light like the prototype: warm sun from the left window, warm ambient, cool rim
    scene.add(new THREE.HemisphereLight(0xfff1df, 0xc9a07a, 1.35));
    const sun = new THREE.DirectionalLight(0xffd29a, 2.4);
    sun.position.set(-600, 500, 700);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xcfe0ff, 0.9);
    rim.position.set(700, 300, -300);
    scene.add(rim);
    // floor, wall, board
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), new THREE.MeshLambertMaterial({ color: "#b98a5e" }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 600;
    floor.name = "floor";
    scene.add(floor);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(6000, 2400), new THREE.MeshLambertMaterial({ color: "#f0dcc3" }));
    wall.position.set(500, 1200, BOARD.z - 20);
    scene.add(wall);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD.right - BOARD.left + 60, BOARD.top - BOARD.bottom + 60, 16),
      new THREE.MeshLambertMaterial({ color: "#8a5a2c" }),
    );
    frame.position.set(BOARD_CENTRE.x, BOARD_CENTRE.y, BOARD.z - 12);
    scene.add(frame);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD.right - BOARD.left, BOARD.top - BOARD.bottom),
      new THREE.MeshLambertMaterial({ color: "#2f4a3a" }),
    );
    board.position.set(BOARD_CENTRE.x, BOARD_CENTRE.y, BOARD.z);
    scene.add(board);
    // answer buttons (a look-at target)
    ["#7cc98d", "#84aef7", "#f2c27c"].forEach((c, i) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(110, 24, 70), new THREE.MeshLambertMaterial({ color: c }));
      b.position.set(ANSWERS.x - 140 + i * 140, 12, ANSWERS.z);
      scene.add(b);
    });
    // soft blob shadow under the tutor
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(150, 32),
      new THREE.MeshBasicMaterial({ color: "#3c1e0a", transparent: true, opacity: 0.22, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 0.45, 1);
    shadow.position.y = 1;
    scene.add(shadow);
    // chalk ink, drawn from the real chalk tip
    const inkPos = new Float32Array(INK_MAX * 3);
    const inkGeo = new THREE.BufferGeometry();
    inkGeo.setAttribute("position", new THREE.BufferAttribute(inkPos, 3).setUsage(THREE.DynamicDrawUsage));
    inkGeo.setDrawRange(0, 0);
    const ink = new THREE.LineSegments(inkGeo, new THREE.LineBasicMaterial({ color: "#f4f1e8" }));
    ink.frustumCulled = false;
    scene.add(ink);

    const b: Bench = { renderer, scene, camera, ctl: null, shadow, ink, inkPos, inkCount: 0, chalkTip: new THREE.Vector3(), fps: 0, frameMs: 0, calls: 0, tris: 0 };
    bench.current = b;

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 1 ? 40 : 25;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let frames = 0;
    let worst = 0;
    const prevTip = new THREE.Vector3();
    let hadTip = false;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.visibilityState === "hidden") {
        last = now;
        return; // paused while hidden (the controller tolerates missing updates)
      }
      const dtMs = now - last;
      last = now;
      acc += dtMs;
      frames++;
      worst = Math.max(worst, dtMs);
      if (acc >= 1000) {
        b.fps = (frames * 1000) / acc;
        b.frameMs = worst;
        acc = 0;
        frames = 0;
        worst = 0;
      }
      const ctl = b.ctl;
      if (ctl) {
        ctl.update(dtMs / 1000);
        b.shadow.position.x = ctl.root.position.x;
        b.shadow.position.z = ctl.root.position.z;
        // ink: segment from the previous chalk tip to this one while the pen is down
        if (ctl.debug.penDown) {
          ctl.root.updateMatrixWorld(true);
          const chalkW = ctl.root.getObjectByName("chalkW");
          if (chalkW) {
            chalkW.getWorldPosition(b.chalkTip);
            b.chalkTip.z = BOARD.z + 3;
            if (hadTip && b.inkCount < INK_MAX - 2) {
              const o = b.inkCount * 3;
              prevTip.toArray(b.inkPos, o);
              b.chalkTip.toArray(b.inkPos, o + 3);
              b.inkCount += 2;
              b.ink.geometry.setDrawRange(0, b.inkCount);
              (b.ink.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
            }
            prevTip.copy(b.chalkTip);
            hadTip = true;
          }
        } else hadTip = false;
      }
      renderer.render(scene, camera);
      b.calls = renderer.info.render.calls;
      b.tris = renderer.info.render.triangles;
    };
    raf = requestAnimationFrame(tick);
    const poll = setInterval(() => {
      if (b.ctl) setDbg({ ...b.ctl.debug });
      setPerf({ fps: Math.round(b.fps), ms: Math.round(b.frameMs), calls: b.calls, tris: b.tris });
    }, 250);

    // click the floor → walk there
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onClick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(floor)[0];
      if (hit && b.ctl) void b.ctl.walkTo(hit.point.setY(0));
    };
    renderer.domElement.addEventListener("pointerdown", onClick);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onClick);
      b.ctl?.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh || (o as THREE.Line).isLine) {
          m.geometry?.dispose();
          (m.material as THREE.Material)?.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      bench.current = null;
    };
  }, []);

  // load / switch the tutor
  useEffect(() => {
    let alive = true;
    setStatus("yuklanmoqda…");
    loadTripoRig(tutor).then(
      (rig) => {
        const b = bench.current;
        if (!alive || !b) return rig.dispose();
        const old = b.ctl;
        const pos = old ? old.root.position.clone() : SPOTS.left.clone();
        old?.dispose();
        const ctl = createTutorController(rig, { calm, seed: 7 });
        ctl.root.position.copy(pos);
        ctl.setAnchors({ learner: b.camera.position, board: BOARD_CENTRE, answers: ANSWERS, boardNormal: new THREE.Vector3(0, 0, 1) });
        b.scene.add(ctl.root);
        b.ctl = ctl;
        (window as unknown as { __tutor?: TutorControllerEx }).__tutor = ctl;
        setStatus("tayyor");
      },
      (e) => alive && setStatus(`xato: ${String(e)}`),
    );
    return () => {
      alive = false;
    };
    // calm is applied separately (setCalm) — no reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutor]);

  useEffect(() => {
    bench.current?.ctl?.setCalm(calm);
  }, [calm]);

  const ctl = () => bench.current?.ctl ?? null;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const clearInk = () => {
    const b = bench.current;
    if (!b) return;
    b.inkCount = 0;
    b.ink.geometry.setDrawRange(0, 0);
  };

  /** walk to the board, write the strokes at hand speed (~600 board px/s), pen up between them */
  const writeRows = async (rows: Pt[][][]) => {
    const c = ctl();
    if (!c) return;
    const run = ++busy.current;
    clearInk();
    c.event("writeStart");
    await c.walkTo(SPOTS.board);
    for (const row of rows) {
      for (const stroke of row) {
        if (run !== busy.current) return;
        const pts = stroke.map(([x, y]) => flatToWorld(x, y));
        let len = 0;
        for (let i = 1; i < stroke.length; i++) len += Math.hypot(stroke[i][0] - stroke[i - 1][0], stroke[i][1] - stroke[i - 1][1]);
        await c.write(pts, Math.max(180, (len / 600) * 1000));
        c.penUp();
        await sleep(140 + Math.random() * 120);
      }
      await sleep(350);
    }
    if (run !== busy.current) return;
    await sleep(500);
    c.event("writeEnd");
  };

  const sayTest = async () => {
    const c = ctl();
    if (!c) return;
    audioUrl.current ??= makeTestClip();
    const audio = new Audio(audioUrl.current);
    // the host owns playback: say() arms on the element and the mouth starts with its 'playing' event
    const said = c.say(SAMPLE, audio);
    void audio.play().catch(() => {});
    await said;
  };

  const saySynth = async () => {
    const c = ctl();
    if (!c) return;
    try {
      const u = new SpeechSynthesisUtterance(SAMPLE);
      u.lang = "uz-UZ";
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {
      /* no speech synthesis: captions only */
    }
    await c.say(SAMPLE, null);
  };

  const btn = "min-h-11 rounded-xl border-2 border-[#e5e7eb] bg-white px-3 py-2 text-sm font-extrabold text-[#1b1f2a] shadow-[0_3px_0_#e5e7eb] active:translate-y-[2px] active:shadow-none";
  const on = "border-[#84aef7] bg-[#eaf1fe] text-[#2563eb]";

  useEffect(() => {
    (window as unknown as { __dev?: unknown }).__dev = {
      setTutor,
      setCalm,
      setCaption,
      write: (rows: 1 | 2 = 2) => writeRows(rows === 1 ? [ROW1] : [ROW1, ROW2]),
      clearInk,
      sayTest,
      saySynth,
      spots: SPOTS,
    };
  });

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6efe6] text-[#1b1f2a] lg:flex-row" data-testid="dev-tutor">
      <div ref={mount} className={`relative w-full ${bare ? "h-dvh" : "h-[58dvh] lg:h-dvh lg:flex-1"}`}>
        {bare && caption && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-2xl border-2 border-[#e5e7eb] bg-white px-4 py-2 text-lg font-black shadow-[0_4px_0_#e5e7eb]">
            {caption}
          </div>
        )}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-3 py-2 font-mono text-xs leading-5 text-white" data-testid="fps">
          {perf.fps} fps · worst {perf.ms} ms · {perf.calls} calls · {Math.round(perf.tris / 1000)}k tris
          <br />
          {status}
          {dbg && (
            <>
              <br />
              {dbg.mode} · look {dbg.look} · mouth {dbg.mouth} {dbg.blinking ? "· blink" : ""} {dbg.walking ? "· walk" : ""} {dbg.turning ? "· turn" : ""}
              {dbg.gesture ? ` · ${dbg.gesture}` : ""} {dbg.penDown ? `· pen (IK err ${dbg.ikErr.toFixed(1)})` : ""}
            </>
          )}
        </div>
      </div>
      <div className={`flex w-full flex-col gap-3 overflow-y-auto p-3 lg:h-dvh lg:w-[420px] ${bare ? "hidden" : ""}`}>
        <Group title="Tutor">
          {TRIPO_IDS.map((id) => (
            <button key={id} className={`${btn} ${tutor === id ? on : ""}`} onClick={() => setTutor(id)} aria-pressed={tutor === id}>
              {id}
            </button>
          ))}
          <label className={`${btn} flex items-center gap-2 ${calm ? on : ""}`}>
            <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} aria-label="Calm mode" />
            calm
          </label>
        </Group>
        <Group title="Events">
          {LESSON_EVENTS.map((e) => (
            <button key={e} className={btn} onClick={() => ctl()?.event(e)}>
              {e}
            </button>
          ))}
        </Group>
        <Group title="Gestures">
          {GESTURES.map((g) => (
            <button key={g} className={btn} onClick={() => void ctl()?.gesture(g)}>
              {g}
            </button>
          ))}
        </Group>
        <Group title="Look at">
          {(["learner", "board", "chalk", "answers"] as const).map((t) => (
            <button key={t} className={btn} onClick={() => ctl()?.lookAt(t)}>
              {t}
            </button>
          ))}
          <button className={btn} onClick={() => ctl()?.lookAt(new THREE.Vector3(1400, 900, 400))}>
            top-right point
          </button>
          <button className={btn} onClick={() => ctl()?.lookAt(null)}>
            auto
          </button>
        </Group>
        <Group title="Walk (or tap the floor)">
          {Object.keys(SPOTS).map((k) => (
            <button key={k} className={btn} onClick={() => void ctl()?.walkTo(SPOTS[k])}>
              {k}
            </button>
          ))}
        </Group>
        <Group title="Write">
          <button className={btn} onClick={() => void writeRows([ROW1])}>
            2 + 3 = 5
          </button>
          <button className={btn} onClick={() => void writeRows([ROW1, ROW2])}>
            two rows (low row bends)
          </button>
          <button className={btn} onClick={clearInk}>
            wipe
          </button>
        </Group>
        <Group title="Say (no VoiceLab)">
          <button className={btn} onClick={() => void sayTest()}>
            test audio (analyser)
          </button>
          <button className={btn} onClick={() => void saySynth()}>
            speechSynthesis (text envelope)
          </button>
        </Group>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border-2 border-[#e5e7eb] bg-white p-3">
      <h2 className="mb-2 text-xs font-black uppercase tracking-wide text-[#667085]">{title}</h2>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}
