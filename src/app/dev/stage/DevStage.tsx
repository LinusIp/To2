"use client";
// Classroom stage bench. The demo only uses the public StageHandle (+ writeOnBoard), exactly what the
// lesson runner will use. Audio: the browser's speechSynthesis (0 VoiceLab credits).
// For Playwright: window.__stage = the handle, <main data-phase> = the demo's current step.
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { BoardCommand } from "@/lib/ai/schema";
import type { StageHandle, TripoId } from "@/components/stage/types";
import { backToFront, writeOnBoard } from "@/components/stage/write";
import { DEMO_SCRIPTS, LESSON_SCRIPTS } from "@/data/lessons";
import { applyCommand, emptyBoard } from "@/lib/board/model";

const ClassroomStage = lazy(() => import("@/components/stage/ClassroomStage"));

const TUTORS: { id: TripoId; name: string }[] = [
  { id: "ziyo", name: "Ziyo" },
  { id: "lola", name: "Lola" },
  { id: "blokbek", name: "Blokbek" },
];

const SUM: BoardCommand = { op: "latex", id: "sum", x: 130, y: 60, tex: "\\frac{1}{2} + \\frac{1}{3}", size: "l" };
const ASK: BoardCommand = { op: "write", id: "ask", x: 540, y: 140, text: "= ?", size: "l", color: "yellow" };

type Phase = "loading" | "rest" | "say" | "walk" | "writing" | "pushed" | "back" | "script" | "done";

class Cancelled extends Error {}

export default function DevStage() {
  const [tutorId, setTutorId] = useState<TripoId>("ziyo");
  const [calm, setCalm] = useState(false);
  const [voice, setVoice] = useState(true);
  const [stage, setStage] = useState<StageHandle | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [caption, setCaption] = useState("");
  const [stats, setStats] = useState("");
  const run = useRef(0);

  const onReady = useCallback((h: StageHandle) => {
    setStage(h);
    setPhase("rest");
    (window as unknown as { __stage?: StageHandle }).__stage = h;
    // scripts/tutor-chalk-check.mjs: the lessons + the board model, to put each lesson's boards on the stage
    Object.assign(window, { __lessonScripts: LESSON_SCRIPTS, __boardModel: { applyCommand, emptyBoard } });
  }, []);

  // fps / frame time / draw calls, once a second
  useEffect(() => {
    if (!stage) return;
    const id = setInterval(() => {
      const s = stage.stats();
      setStats(`${s.fps.toFixed(0)} fps · ${s.ms.toFixed(1)} ms/frame · ${s.calls} draw calls · ${(s.triangles / 1000).toFixed(1)}k tris · dpr ${s.dpr}`);
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  const stop = useCallback(() => {
    run.current++;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  }, []);
  useEffect(() => stop, [stop]);

  const play = useCallback(async () => {
    if (!stage) return;
    stop();
    const id = run.current;
    const alive = () => {
      if (id !== run.current) throw new Cancelled();
    };
    const { tutor, board, camera } = stage;
    const say = async (text: string) => {
      alive();
      setCaption(text);
      if (voice && typeof speechSynthesis !== "undefined") {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "uz-UZ";
        speechSynthesis.speak(u);
      }
      tutor.event("speakStart");
      await tutor.say(text, null);
      tutor.event("speakEnd");
      alive();
    };
    try {
      await Promise.all([board.clear(), camera.reset(300)]);
      await backToFront(stage);
      alive();
      setPhase("say");
      tutor.lookAt("learner");
      void tutor.gesture("wave");
      await say("Salom! Bugun kasrlarni qo'shamiz.");
      setPhase("walk");
      tutor.lookAt("board");
      const walking = writeOnBoard(stage, SUM); // walks first, then writes
      await new Promise((r) => setTimeout(r, 400));
      alive();
      setPhase("writing");
      await Promise.all([camera.pushIn("board", 800), walking]);
      alive();
      await writeOnBoard(stage, ASK);
      alive();
      // step aside (camera still pushed in) so the learner sees the board
      await backToFront(stage);
      alive();
      setPhase("pushed");
      await say("Ikkita kasrni qo'shamiz: yarim va uchdan bir.");
      setPhase("back");
      await camera.reset(700);
      alive();
      void tutor.gesture("point");
      await say("Sen nima deb o'ylaysan?");
      setPhase("done");
      tutor.event("idle");
    } catch (e) {
      if (!(e instanceof Cancelled)) throw e;
    }
  }, [stage, stop, voice]);

  /**
   * A lesson script (src/data/lessons, §4) played straight through on the stage — a dev preview, NOT the
   * lesson runner (§5, To2-ai-tutor): no TTS sync, asks are answered by themselves with the right reply.
   */
  const playScript = useCallback(async () => {
    if (!stage) return;
    stop();
    const id = run.current;
    const alive = () => {
      if (id !== run.current) throw new Cancelled();
    };
    const { tutor, board, camera } = stage;
    const say = async (text: string) => {
      alive();
      setCaption(text);
      if (voice && typeof speechSynthesis !== "undefined") {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "uz-UZ";
        speechSynthesis.speak(u);
      }
      tutor.event("speakStart");
      await tutor.say(text, null);
      tutor.event("speakEnd");
      alive();
    };
    const chalk = async (cmds: BoardCommand[]) => {
      for (const c of cmds) {
        alive();
        await writeOnBoard(stage, c);
      }
    };
    const script = DEMO_SCRIPTS["frac-add-unlike"];
    try {
      await Promise.all([board.clear(), camera.reset(300), backToFront(stage)]);
      setPhase("script");
      for (const s of script.steps) {
        alive();
        if (s.kind === "converse") continue; // the dev stage only plays the board steps
        if (s.kind === "pause") await new Promise((r) => setTimeout(r, s.ms));
        else if (s.kind === "say") {
          if (s.look) tutor.lookAt(s.look);
          if (s.gesture) void tutor.gesture(s.gesture);
          await Promise.all([say(s.text), s.chalk?.length ? chalk(s.chalk) : null]);
        } else if (s.kind === "write") {
          tutor.lookAt("board");
          await camera.pushIn("board", 700);
          await Promise.all([s.text ? say(s.text) : null, chalk(s.chalk)]);
        } else {
          await camera.reset(500);
          await backToFront(stage);
          tutor.event("askQuestion");
          await say(s.text);
          await new Promise((r) => setTimeout(r, 900));
          tutor.event("answerRight");
          void tutor.gesture("thumbsUp");
          await say(s.right);
        }
      }
      await Promise.all([camera.reset(600), backToFront(stage)]);
      setPhase("done");
      tutor.event("idle");
    } catch (e) {
      if (!(e instanceof Cancelled)) throw e;
    }
  }, [stage, stop, voice]);

  const reset = useCallback(async () => {
    if (!stage) return;
    stop();
    setCaption("");
    await Promise.all([stage.board.clear(), stage.camera.reset(400), backToFront(stage)]);
    setPhase("rest");
  }, [stage, stop]);

  const pickTutor = (id: TripoId) => {
    stop();
    setStage(null);
    setPhase("loading");
    setTutorId(id);
  };

  const base = "min-h-11 rounded-xl border-2 px-3 font-extrabold text-[15px] active:translate-y-1 active:shadow-none disabled:opacity-50";
  const btn = "min-h-11 rounded-xl border-2 border-[#e5e7eb] bg-white px-3 font-extrabold text-[15px] shadow-[0_4px_0_#e5e7eb] active:translate-y-1 active:shadow-none disabled:opacity-50";
  const on = "border-[#84aef7] bg-[#eaf1fe] text-[#2563eb]";
  return (
    <main data-phase={phase} className="min-h-dvh bg-[#f6efe6] text-[#1b1f2a]" style={{ fontFamily: "Nunito, system-ui, sans-serif" }}>
      <div className="mx-auto flex max-w-[1180px] flex-col md:gap-4 md:p-4">
        <Suspense fallback={<div className="h-[63dvh] w-full bg-[#d9b48f] md:h-[72vh] md:rounded-3xl" />}>
          <ClassroomStage tutorId={tutorId} calm={calm} onReady={onReady} className="h-[63dvh] w-full md:h-[72vh] md:rounded-3xl" label="Sinfxona: doska va ustoz" />
        </Suspense>
        <section className="relative -mt-6 flex flex-col gap-3 rounded-t-[26px] bg-white px-4 pb-6 pt-5 md:mt-0 md:rounded-3xl">
          <p aria-live="polite" className="min-h-[56px] text-[19px] font-extrabold leading-snug">
            {caption || (stage ? "Demo tugmasini bosing." : "Ustoz yuklanmoqda…")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={`${base} flex-1 border-[#156a2b] bg-[#1f8a3a] text-white shadow-[0_4px_0_#156a2b]`} disabled={!stage} onClick={play}>
              Demo
            </button>
            <button className={btn} disabled={!stage} onClick={playScript} title="src/data/lessons/frac-add-unlike.json">
              Dars: kasrlar
            </button>
            <button className={btn} disabled={!stage} onClick={reset}>
              Qaytarish
            </button>
            <button className={`${btn} ${calm ? on : ""}`} aria-pressed={calm} onClick={() => setCalm((c) => !c)}>
              Sokin rejim
            </button>
            <button className={`${btn} ${voice ? on : ""}`} aria-pressed={voice} onClick={() => setVoice((v) => !v)}>
              Ovoz
            </button>
          </div>
          <div className="flex gap-2" role="radiogroup" aria-label="Ustoz">
            {TUTORS.map((t) => (
              <button key={t.id} role="radio" aria-checked={tutorId === t.id} className={`${btn} flex-1 ${tutorId === t.id ? on : ""}`} onClick={() => pickTutor(t.id)}>
                {t.name}
              </button>
            ))}
          </div>
          <p className="text-[12px] font-bold text-[#667085]">
            {phase} · {stats || "—"}
            {stage?.tutorFallback ? " · 3D o'chiq (zaxira)" : ""}
          </p>
        </section>
      </div>
    </main>
  );
}
