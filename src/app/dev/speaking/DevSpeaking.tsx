"use client";
// /dev/speaking — the speaking tutor's animation bench: every cue as a button, the base states, a fake
// talking loop (voice level from the caption text, no audio / TTS / network), reduced motion, speed,
// and the model switch. Loads public/models/speaking-buddy.glb when it exists, else the fallback in
// src/config/speaking.ts. Driven from scripts through window.__speak (screenshots).
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { addTutorLights, applyTutorTone } from "@/components/characters/tutor3d";
import { SPEAKING_CHARACTER, SPEAKING_MODELS, type SpeakingModelId } from "@/config/speaking";
import { BASE_CUES, HOLDABLE_CUES, ONE_SHOT_CUES } from "@/lib/speaking/cues";
import type { SpeakInput } from "@/lib/speaking/animator";
import { createSpeakingTutor, type SpeakingTutor } from "@/lib/speaking/rig";
import { DEMO, FakeTalk } from "./fakeTalk";

const LINES = [
  "So, what do you like to do after school?",
  "Honestly, that's a really good question.",
  "Let's say it together, nice and slow.",
  "Cool, cool. You're getting better every time!",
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
  /** stop the rAF loop (screenshots step frames by hand with __speak.step) */
  paused: boolean;
  /** fake clock for the talk loop (ms), so stepping by hand stays in sync */
  clock: number;
  render(): void;
}

export default function DevSpeaking() {
  const mount = useRef<HTMLDivElement>(null);
  const bench = useRef<Bench | null>(null);
  const [modelId, setModelId] = useState<SpeakingModelId>(SPEAKING_CHARACTER.model);
  const [loaded, setLoaded] = useState("loading…");
  const [calm, setCalm] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [mode, setMode] = useState<Mode>("auto");
  const [hold, setHold] = useState(false);
  const [bare, setBare] = useState(false);
  const [hud, setHud] = useState({ fps: 0, state: "", cue: "", mouth: -1, caption: "" });

  useEffect(() => setBare(new URLSearchParams(window.location.search).has("bare")), []);

  // renderer + scene, once
  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    applyTutorTone(renderer);
    renderer.setClearColor(new THREE.Color("#eef0fb"));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "Speaking tutor test stage");
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    camera.position.set(0, 1.05, 4.6);
    camera.lookAt(0, 0.86, 0);
    const lights = addTutorLights(scene, undefined, 0.002);
    lights.key.castShadow = true;
    lights.key.shadow.mapSize.set(1024, 1024);
    const sc = lights.key.shadow.camera;
    sc.left = sc.bottom = -1.5;
    sc.right = sc.top = 1.5;
    sc.near = 0.1;
    sc.far = 10;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: "#dfe3f6", roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const inp: SpeakInput = { talking: false, amp: 0 };
    const b: Bench = {
      renderer, scene, camera, tutor: null, talk: new FakeTalk((c) => b.tutor?.playCue(c)), inp, fps: 0, paused: false, clock: 0,
      render: () => renderer.render(scene, camera),
    };
    bench.current = b;

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 0.8 ? 40 : 30;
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
      b.clock += Math.min(dt, 1 / 30) * 1000;
      b.talk.fill(b.clock, inp);
      b.tutor?.update(dt, inp);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);
    const poll = setInterval(() => {
      const t = b.tutor;
      setHud({ fps: Math.round(b.fps), state: t?.anim.state ?? "", cue: t?.anim.cueVariant ?? "", mouth: t?.anim.mouth ?? -1, caption: b.talk.caption });
    }, 200);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      ro.disconnect();
      b.tutor?.dispose();
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
      bench.current = null;
    };
  }, []);

  // load / switch the model
  useEffect(() => {
    let alive = true;
    setLoaded("loading…");
    const b = bench.current;
    if (!b) return;
    createSpeakingTutor(b.scene, { model: modelId, height: 1.6, reducedMotion: calm, seed: 7 }).then(
      (t) => {
        if (!alive || bench.current !== b) return t.dispose();
        b.tutor?.dispose();
        b.tutor = t;
        t.anim.speed = speed;
        if (mode !== "auto") t.setState(mode);
        setLoaded(t.model.id === modelId ? t.model.url : `${t.model.url} (fallback: ${SPEAKING_MODELS[modelId].url} not ready)`);
      },
      (e) => alive && setLoaded(`error: ${String(e)}`),
    );
    return () => {
      alive = false;
    };
    // calm / speed / mode are applied without a reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelId]);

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

  const cue = (c: string, h = hold) => bench.current?.tutor?.playCue(c, { hold: h });
  const release = () => bench.current?.tutor?.releaseCue();
  const playDemo = () => bench.current?.talk.play(bench.current.clock, DEMO, true);
  const sayLine = () => bench.current?.talk.play(bench.current.clock, [{ say: LINES[Math.floor(Math.random() * LINES.length)] }], false);
  /** pause the loop and advance `ms` by hand at 60 fps, then draw (deterministic screenshots) */
  const step = (ms: number) => {
    const b = bench.current;
    if (!b?.tutor) return null;
    b.paused = true;
    for (let i = 0; i < Math.round(ms / (1000 / 60)); i++) {
      b.clock += 1000 / 60;
      b.talk.fill(b.clock, b.inp);
      b.tutor.update(1 / 60, b.inp);
    }
    b.render();
    return { state: b.tutor.anim.state, cue: b.tutor.anim.cueVariant, mouth: b.tutor.anim.mouth };
  };
  const resume = () => {
    if (bench.current) bench.current.paused = false;
  };
  const stop = () => bench.current?.talk.stop();

  useEffect(() => {
    (window as unknown as { __speak?: unknown }).__speak = {
      cue,
      release,
      step,
      resume,
      playDemo,
      sayLine,
      stop,
      setMode,
      setCalm,
      setModelId,
      tutor: () => bench.current?.tutor ?? null,
    };
  });

  const btn = "min-h-11 rounded-xl border-2 border-[#e5e7eb] bg-white px-3 py-2 text-sm font-extrabold text-[#1b1f2a] shadow-[0_3px_0_#e5e7eb] active:translate-y-[2px] active:shadow-none";
  const on = "border-[#84aef7] bg-[#eaf1fe] text-[#2563eb]";

  return (
    <div className="flex min-h-dvh flex-col bg-[#f6f7fd] text-[#1b1f2a] lg:flex-row" data-testid="dev-speaking">
      <div ref={mount} className={`relative w-full ${bare ? "h-dvh" : "h-[58dvh] lg:h-dvh lg:flex-1"}`}>
        {hud.caption && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 max-w-[90%] -translate-x-1/2 rounded-2xl border-2 border-[#e5e7eb] bg-white px-4 py-2 text-center text-base font-extrabold shadow-[0_4px_0_#e5e7eb]">
            {hud.caption}
          </div>
        )}
        <div hidden={bare} className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-3 py-2 font-mono text-xs leading-5 text-white" data-testid="speak-hud">
          {hud.fps} fps · {hud.state} · mouth {hud.mouth}
          {hud.cue ? ` · ${hud.cue}` : ""}
          <br />
          {loaded}
        </div>
      </div>
      <div className={`flex w-full flex-col gap-3 overflow-y-auto p-3 lg:h-dvh lg:w-[420px] ${bare ? "hidden" : ""}`}>
        <Group title="Talk">
          <button className={`${btn} ${on}`} onClick={playDemo}>
            ▶ demo loop
          </button>
          <button className={btn} onClick={sayLine}>
            say a line
          </button>
          <button className={btn} onClick={stop}>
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
            <input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} aria-label="Hold think / phone_call" />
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
        <Group title="Model">
          {(Object.keys(SPEAKING_MODELS) as SpeakingModelId[]).map((id) => (
            <button key={id} className={`${btn} ${modelId === id ? on : ""}`} aria-pressed={modelId === id} onClick={() => setModelId(id)}>
              {id}
            </button>
          ))}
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
