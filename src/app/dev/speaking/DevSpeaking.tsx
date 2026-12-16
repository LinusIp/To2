"use client";
// /dev/speaking — the speaking tutor's bench, on the real skinned speaking-buddy (public/models/speaking-buddy.glb):
// a classroom board, the board loop (write a phrase in chalk → step aside → ta-da → present_board →
// talk_casual → point_board at a word → listen → wipe), every cue as a button, the base states, a fake
// talking voice (level from the caption text: no audio, TTS or network), reduced motion and speed.
// The scene is in rig px (1 unit = 1 stage px, he is ≈ 750 tall). Driven from scripts via window.__speak.
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { applyTutorTone, addTutorLights } from "@/components/characters/tutor3d";
import { rngFrom, writeText } from "@/components/board/handwriting";
import { SPEAKING_CHARACTER, SPEAKING_MODELS } from "@/config/speaking";
import { BASE_CUES, HOLDABLE_CUES, ONE_SHOT_CUES } from "@/lib/speaking/cues";
import type { SpeakInput } from "@/lib/speaking/animator";
import { HAND_POSES } from "@/lib/speaking/hands";
import { C } from "@/lib/tutor/gestures";
import { createSpeakingTutor, type SpeakingTutor } from "@/lib/speaking/speakingTutor";
import { estimateSpeechMs } from "@/lib/tutor/lipsync";
import { FakeTalk } from "./fakeTalk";

const BOARD = { left: -150, right: 1250, top: 650, bottom: 260, z: -260 };
const BW = BOARD.right - BOARD.left;
const BH = BOARD.top - BOARD.bottom;
/** handwriting size (board px = world px here): cap ≈ 58 px */
const FS = 72;

interface Lesson {
  phrase: string;
  /** the word he points at */
  word: string;
  intro: string;
  use: string;
  wordLine: string;
}
const LESSONS: Lesson[] = [
  {
    phrase: "Nice to meet you!",
    word: "meet",
    intro: "Okay, new phrase. Watch this.",
    use: "You say this the first time you meet someone. Like, at a party or a new class.",
    wordLine: "Meet. Not meat. Meet!",
  },
  {
    phrase: "How's it going?",
    word: "going",
    intro: "Here's a super casual one.",
    use: "Use it with friends, instead of how are you. It's just a friendly hello.",
    wordLine: "Going. Say it fast: how's it going.",
  },
  {
    phrase: "See you later!",
    word: "later",
    intro: "And when you leave…",
    use: "This is how you say bye to a friend you'll see again.",
    wordLine: "Later. Easy, right?",
  },
];

type Mode = "auto" | "idle" | "speaking" | "listening" | "thinking";

interface Bench {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tutor: SpeakingTutor | null;
  talk: FakeTalk;
  inp: SpeakInput;
  fps: number;
  paused: boolean;
  /** bench clock (ms): the talk loop and the script's waits run on it, so stepping by hand stays in sync */
  clock: number;
  waits: { at: number; resolve: () => void }[];
  ink: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; last: THREE.Vector3 | null };
  tip: THREE.Vector3;
  /** the running board loop (a new number cancels the old one) */
  loop: number;
  step(dt: number): void;
  render(): void;
}

/** board point (x right, y DOWN from the top-left of the writing area) → world */
const toWorld = (x: number, y: number) => new THREE.Vector3(BOARD.left + 70 + x, BOARD.top - 60 - y, BOARD.z);

export default function DevSpeaking() {
  const mount = useRef<HTMLDivElement>(null);
  const bench = useRef<Bench | null>(null);
  const [loaded, setLoaded] = useState("loading…");
  const [failed, setFailed] = useState<string | null>(null);
  const [calm, setCalm] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<Mode>("auto");
  const [hold, setHold] = useState(false);
  const [bare, setBare] = useState(false);
  const [hud, setHud] = useState({ fps: 0, state: "", cue: "", mouth: -1, caption: "", dbg: "" });

  useEffect(() => setBare(new URLSearchParams(window.location.search).has("bare")), []);

  // renderer + classroom, once
  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    applyTutorTone(renderer);
    renderer.setClearColor(new THREE.Color("#efe3d0"));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "Speaking tutor test stage");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
    const lights = addTutorLights(scene);
    lights.key.castShadow = true;
    lights.key.shadow.mapSize.set(2048, 2048);
    const sc = lights.key.shadow.camera;
    sc.left = sc.bottom = -1600;
    sc.right = sc.top = 1600;
    sc.near = 10;
    sc.far = 5000;
    lights.key.target.position.set(500, 300, 0);
    scene.add(lights.key.target);
    // floor, wall, board (+ its chalk ink canvas)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3000), new THREE.MeshStandardMaterial({ color: "#b98a5e", roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 600;
    floor.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(6000, 2400), new THREE.MeshStandardMaterial({ color: "#f0dcc3", roughness: 1 }));
    wall.position.set(500, 1200, BOARD.z - 20);
    wall.receiveShadow = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(BW + 60, BH + 60, 16), new THREE.MeshStandardMaterial({ color: "#8a5a2c", roughness: 0.9 }));
    frame.position.set(BOARD.left + BW / 2, BOARD.bottom + BH / 2, BOARD.z - 12);
    const canvas = document.createElement("canvas");
    canvas.width = BW;
    canvas.height = BH;
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    board.position.set(BOARD.left + BW / 2, BOARD.bottom + BH / 2, BOARD.z);
    board.receiveShadow = true;
    scene.add(floor, wall, frame, board);
    const clearBoard = () => {
      ctx.fillStyle = "#2f4a3a";
      ctx.fillRect(0, 0, BW, BH);
      tex.needsUpdate = true;
    };
    clearBoard();

    const inp: SpeakInput = { talking: false, amp: 0 };
    const b: Bench = {
      renderer, scene, camera, tutor: null, talk: new FakeTalk((c) => b.tutor?.playCue(c)), inp, fps: 0, paused: false, clock: 0, waits: [],
      ink: { ctx, tex, last: null }, tip: new THREE.Vector3(), loop: 0,
      step(dt) {
        b.clock += Math.min(dt, 1 / 30) * 1000;
        b.talk.fill(b.clock, inp);
        const t = b.tutor;
        if (t) {
          t.update(dt, inp);
          // chalk ink from the real chalk tip while the pen is down
          t.chalkTip(b.tip);
          if (t.penDown) {
            const p = b.tip;
            const last = b.ink.last;
            if (last) {
              ctx.strokeStyle = "rgba(244,241,232,0.95)";
              ctx.lineWidth = 6;
              ctx.lineCap = ctx.lineJoin = "round";
              ctx.beginPath();
              ctx.moveTo(last.x - BOARD.left, BOARD.top - last.y);
              ctx.lineTo(p.x - BOARD.left, BOARD.top - p.y);
              ctx.stroke();
              tex.needsUpdate = true;
              last.copy(p);
            } else b.ink.last = p.clone();
          } else b.ink.last = null;
        }
        // script waits on the bench clock
        for (let i = b.waits.length - 1; i >= 0; i--)
          if (b.clock >= b.waits[i].at) {
            b.waits[i].resolve();
            b.waits.splice(i, 1);
          }
      },
      render: () => renderer.render(scene, camera),
    };
    (b as Bench & { clearBoard: () => void }).clearBoard = clearBoard;
    bench.current = b;

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const narrow = w / h < 0.9;
      camera.fov = narrow ? 52 : 32;
      camera.position.set(narrow ? 600 : 560, 520, narrow ? 2500 : 2550);
      camera.lookAt(narrow ? 600 : 560, 400, -100);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let frames = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.visibilityState === "hidden") {
        last = now;
        return;
      }
      const dt = (now - last) / 1000;
      last = now;
      if (b.paused) return;
      acc += dt;
      frames++;
      if (acc >= 1) {
        b.fps = frames / acc;
        acc = frames = 0;
      }
      b.step(dt);
      b.render();
    };
    raf = requestAnimationFrame(tick);
    const poll = setInterval(() => {
      const t = b.tutor;
      const d = t?.debug;
      setHud({
        fps: Math.round(b.fps), state: t?.anim.state ?? "", cue: t?.anim.cueVariant ?? "", mouth: t?.anim.mouth ?? -1, caption: b.talk.caption,
        dbg: d ? `${d.mode}${d.walking ? " · walk" : ""}${d.penDown ? " · pen down" : ""} · ik ${d.ikErr.toFixed(1)} px${d.queued ? ` · queued ${d.queued}` : ""}` : "",
      });
    }, 200);

    // ?model=<id> loads another entry of SPEAKING_MODELS (e.g. the previous rig, for before / after checks)
    const want = new URLSearchParams(window.location.search).get("model");
    const model = want && want in SPEAKING_MODELS ? (want as keyof typeof SPEAKING_MODELS) : undefined;
    createSpeakingTutor(scene, { x: 1350, seed: 7, reducedMotion: calm, boardZ: BOARD.z, model }).then(
      (t) => {
        if (bench.current !== b) return t.dispose();
        b.tutor = t;
        setLoaded(`${t.model.url} · ${t.skeleton.bones.length} bones`);
      },
      (e) => {
        // only the boy is the speaking tutor: no other model as a stand-in, show his portrait + the reason
        const msg = e instanceof Error ? e.message : String(e);
        console.error("[speaking] could not load the speaking tutor:", e);
        setLoaded(`error: ${msg}`);
        setFailed(msg);
      },
    );

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      ro.disconnect();
      b.loop++;
      b.tutor?.dispose();
      for (const m of [floor, wall, frame, board]) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
      tex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      bench.current = null;
    };
    // calm is applied without a reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = bench.current?.tutor;
    if (t) t.anim.reducedMotion = calm;
  }, [calm]);
  useEffect(() => {
    const t = bench.current?.tutor;
    if (t) t.anim.speed = speed;
  }, [speed]);
  useEffect(() => {
    bench.current?.tutor?.setState(mode === "auto" ? null : mode);
  }, [mode]);

  // ── the board loop ──
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const b = bench.current;
      if (!b) return resolve();
      b.waits.push({ at: b.clock + ms, resolve });
    });
  const say = async (text: string, cue?: string) => {
    const b = bench.current;
    if (!b?.tutor) return;
    if (cue) b.tutor.playCue(cue);
    b.talk.play(b.clock, [{ say: text }], false);
    await wait(estimateSpeechMs(text) + 450);
  };
  /** write a phrase stroke by stroke; returns its box and the box of `word` (world) */
  const writePhrase = async (phrase: string, word: string, alive: () => boolean) => {
    const t = bench.current?.tutor;
    if (!t) return null;
    const r = rngFrom((Math.random() * 1e9) | 0);
    const top = 30;
    let x = 0;
    let wordBox: THREE.Box3 | null = null;
    const box = new THREE.Box3();
    for (const w of phrase.split(" ")) {
      const lay = writeText(w, x, top, FS, "ink", r);
      const wb = new THREE.Box3();
      for (const s of lay.strokes) {
        const pts = s.pts.map(([px, py]) => toWorld(px, py));
        for (const p of pts) wb.expandByPoint(p);
        if (!alive()) return null;
        // hand speed ≈ 0.45 px/ms, ×0.85–1.15
        await t.write(pts, (s.len / 0.45) * (0.85 + r() * 0.3));
        t.penUp();
        await wait(25 + r() * 45);
      }
      box.union(wb);
      if (w.replace(/[^a-z']/gi, "").toLowerCase() === word.toLowerCase()) wordBox = wb;
      x += lay.width + FS * 0.32;
      await wait(60 + r() * 60);
    }
    return { box, wordBox: wordBox ?? box };
  };
  const playBoardLoop = async (once = false) => {
    const b = bench.current;
    if (!b?.tutor) return;
    const id = ++b.loop;
    const alive = () => bench.current?.loop === id && !!bench.current?.tutor;
    let i = 0;
    while (alive()) {
      const L = LESSONS[i++ % LESSONS.length];
      const t = b.tutor!;
      await say(L.intro, i === 1 ? "wave" : "nod");
      if (!alive()) return;
      const res = await writePhrase(L.phrase, L.word, alive);
      if (!res || !alive()) return;
      await t.finishPhrase(res.box); // step aside, turn, ta-da
      await wait(1300);
      if (!alive()) return;
      t.presentBoard(res.box.getCenter(new THREE.Vector3()));
      await say(L.phrase);
      t.playCue("talk_casual");
      await say(L.use);
      t.releaseCue();
      if (!alive()) return;
      t.pointBoard(res.wordBox.getCenter(new THREE.Vector3()), { hold: true });
      await say(L.wordLine);
      t.releaseCue();
      await wait(600);
      await say("Your turn. Say it!", "point_to_you");
      t.setState("listening");
      b.talk.caption = "(listening…)";
      await wait(2600);
      t.setState(null);
      await say("Nice! That sounded super natural.", "thumbs_up");
      if (!alive()) return;
      (b as Bench & { clearBoard: () => void }).clearBoard();
      if (once) return;
      await wait(800);
    }
  };
  const stopLoop = () => {
    const b = bench.current;
    if (!b) return;
    b.loop++;
    b.talk.stop();
    b.tutor?.flow.cancel();
  };

  const cue = (c: string, h = hold) => bench.current?.tutor?.playCue(c, { hold: h });
  const release = () => bench.current?.tutor?.releaseCue();
  /** pause the loop and advance `ms` by hand at 60 fps, then draw (deterministic screenshots) */
  const step = async (ms: number) => {
    const b = bench.current;
    if (!b?.tutor) return null;
    b.paused = true;
    for (let i = 0; i < Math.round(ms / (1000 / 60)); i++) {
      b.step(1 / 60);
      if (i % 4 === 0) await Promise.resolve(); // let the script's awaits run
      await Promise.resolve();
    }
    b.render();
    const d = b.tutor.debug;
    return { state: d.state, cue: d.cueVariant, mode: d.mode, penDown: d.penDown, ikErr: d.ikErr, x: b.tutor.flow.x, caption: b.talk.caption };
  };
  const resume = () => {
    if (bench.current) bench.current.paused = false;
  };

  /** scripts: move the camera (e.g. a close-up of the tutor for clips), fov in degrees */
  const camera = (pos: [number, number, number], look: [number, number, number], fov?: number) => {
    const b = bench.current;
    if (!b) return;
    b.camera.position.set(...pos);
    if (fov) b.camera.fov = fov;
    b.camera.lookAt(...look);
    b.camera.updateProjectionMatrix();
    b.render();
  };
  /** scripts: draw the current frame without advancing (after posing the driver by hand) */
  const render = () => bench.current?.render();

  useEffect(() => {
    // the channel and hand-pose tables, for scripts that pose the driver by hand (scripts/speaking-poses.mjs)
    Object.assign(window as unknown as Record<string, unknown>, { __speakC: C, __speakHands: HAND_POSES });
    (window as unknown as { __speak?: unknown }).__speak = {
      cue, release, step, resume, playBoardLoop, stopLoop, setMode, setCalm, camera, render,
      tutor: () => bench.current?.tutor ?? null,
    };
  });

  const btn = "min-h-11 rounded-xl border-2 border-[#e5e7eb] bg-white px-3 py-2 text-sm font-extrabold text-[#1b1f2a] shadow-[0_3px_0_#e5e7eb] active:translate-y-[2px] active:shadow-none";
  const on = "border-[#84aef7] bg-[#eaf1fe] text-[#2563eb]";

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f7fd] text-[#1b1f2a] lg:flex-row" data-testid="dev-speaking">
      <div ref={mount} className={`relative w-full ${bare ? "h-dvh" : "h-[58dvh] lg:h-dvh lg:flex-1"}`}>
        {failed && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#f6f7fd]/95 p-6 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SPEAKING_MODELS[SPEAKING_CHARACTER.model].portrait} alt="" className="h-48 w-auto" />
            <p className="text-lg font-extrabold">The speaking tutor could not load.</p>
            <p className="max-w-md break-words font-mono text-xs text-[#4b5563]">{SPEAKING_MODELS[SPEAKING_CHARACTER.model].url}: {failed}</p>
          </div>
        )}
        {hud.caption && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 max-w-[90%] -translate-x-1/2 rounded-2xl border-2 border-[#e5e7eb] bg-white px-4 py-2 text-center text-base font-extrabold shadow-[0_4px_0_#e5e7eb]">
            {hud.caption}
          </div>
        )}
        <div hidden={bare} className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-3 py-2 font-mono text-xs leading-5 text-white" data-testid="speak-hud">
          {hud.fps} fps · {hud.state} · mouth {hud.mouth}
          {hud.cue ? ` · ${hud.cue}` : ""}
          <br />
          {hud.dbg}
          <br />
          {loaded}
        </div>
      </div>
      <div className={`flex w-full flex-col gap-3 overflow-y-auto p-3 lg:h-dvh lg:w-[420px] ${bare ? "hidden" : ""}`}>
        <Group title="Board loop">
          <button className={`${btn} ${on}`} onClick={() => void playBoardLoop()}>
            ▶ write → present → talk
          </button>
          <button className={btn} onClick={stopLoop}>
            ■ stop
          </button>
        </Group>
        <Group title="Cues (one-shot)">
          {ONE_SHOT_CUES.map((c) => (
            <button key={c} className={btn} onClick={() => cue(c)}>
              {c}
              {hold && HOLDABLE_CUES.includes(c) ? " (hold)" : ""}
            </button>
          ))}
          <label className={`${btn} flex items-center gap-2 ${hold ? on : ""}`}>
            <input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} aria-label="Hold cue" />
            hold ({HOLDABLE_CUES.join(", ")})
          </label>
          <button className={btn} onClick={release}>
            release
          </button>
        </Group>
        <Group title="State">
          {(["auto", "idle", "speaking", "listening", "thinking"] as const).map((m) => (
            <button key={m} className={`${btn} ${mode === m ? on : ""}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m === "idle" ? "idle (idle_chill)" : m === "speaking" ? "speaking (talk_casual)" : m === "listening" ? "listening (listen)" : m}
            </button>
          ))}
          <span className="sr-only">base cues: {BASE_CUES.join(", ")}</span>
        </Group>
        <Group title="Motion">
          <label className={`${btn} flex items-center gap-2 ${calm ? on : ""}`}>
            <input type="checkbox" checked={calm} onChange={(e) => setCalm(e.target.checked)} aria-label="Reduced motion" />
            reduced motion
          </label>
          <label className={`${btn} flex items-center gap-2`}>
            speed {speed.toFixed(2)}
            <input type="range" min={0.25} max={2} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed" />
          </label>
        </Group>
        <p className="px-1 text-xs text-[#667085]">
          Model: {SPEAKING_MODELS[SPEAKING_CHARACTER.model].url} (switch in src/config/speaking.ts)
        </p>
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
