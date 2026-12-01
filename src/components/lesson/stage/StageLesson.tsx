"use client";
// The v4 lesson (docs/design/buddy-design-v4/mockup/project/Lesson*.dc.html) on the live classroom stage:
//   top  — <ClassroomStage> (painting + matrix3d chalk + lazy Tripo tutor + camera push-in) under the scene HUD
//          (✕ · progress · ⋯); 59.7 % of the screen (mockup 504 / 844), less when the panel needs room (keypad).
//   panel — white sheet: tutor row (face, name, level bars, what it's doing, Xabar, Qayta), the karaoke caption,
//           then by phase: talk bar (Intro/Write) · choice tiles (Ask) · keypad (Type) · listening card (Listen) ·
//           amber hint sheet (Hint) · green right sheet (Right). ✕ opens the exit sheet (Exit) and pauses everything.
// A scripted lesson (src/data/lessons) is played by ScriptRunner; audio = /api/tts (mock → captions-only timer).
import "./lesson.css";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { LessonScript } from "@/lib/lesson/script";
import { TRIPO_IDS, type TripoId } from "@/lib/lesson/script";
import { applyCommand, emptyBoard } from "@/lib/board/model";
import type { StageHandle } from "@/components/stage/types";
import { lessonUz as L } from "@/i18n/uz-lesson";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readPref, writePref } from "@/lib/client/prefs";
import { isCalm, useA11y } from "@/lib/a11y/settings";
import { speak, unlockAudio } from "@/lib/audio/player";
import { isRecording, micSupported, startRecording, stopRecording } from "@/lib/audio/recorder";
import { LessonHeader } from "@/components/ui/v4";
import { RoundButton } from "@/components/ui/RoundButton";
import { BottomSheet } from "@/components/ui/Sheet";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import { Icon } from "@/components/ui/icons";
import SuccessScreen from "@/components/ui/SuccessScreen";
import ReportButton, { type ReportTarget } from "@/components/report/ReportButton";
import { ScriptRunner, initialView, type LessonView } from "./runner";
import { readTutorStream } from "@/lib/lesson/sse";
import { voiceAnswer } from "./spoken";
import { Caption, ChoiceRow, HintSheet, ListenPanel, QuestionField, RightSheet, TalkBar, TutorRow, TypePanel } from "./panels";

const ClassroomStage = lazy(() => import("@/components/stage/ClassroomStage"));

const resumeKey = (skillId: string, tutor: string) => `to2:stage-lesson:${skillId}:${tutor}`;
function readResume(key: string): number {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}
function writeResume(key: string, step: number | null) {
  try {
    if (step == null || step <= 0) localStorage.removeItem(key);
    else localStorage.setItem(key, String(step));
  } catch {
    /* private mode: no resume */
  }
}

/** The board as it stands right before `step` (resume: the learner sees what was already written). */
function boardBefore(script: LessonScript, step: number) {
  let b = emptyBoard();
  for (const s of script.steps.slice(0, step)) if ((s.kind === "say" || s.kind === "write") && s.chalk) for (const c of s.chalk) b = applyCommand(b, c);
  return b;
}

const NO_VIEW = initialView(1);
const noopSub = () => () => {};

export default function StageLesson({ script, backHref = "/roadmap", practiceHref, speed = 1 }: { script: LessonScript; backHref?: string; practiceHref?: string; /** voice rate multiplier (e2e / demos) */ speed?: number }) {
  const router = useRouter();
  const { user, load } = useMe();
  const calm = useA11y(isCalm);
  useEffect(() => void load(), [load]);

  // the learner's tutor when it has a 3D model, else the script's, else Ziyo
  const tutorId: TripoId = useMemo(() => {
    const mine = user?.characterId as TripoId | undefined;
    if (mine && (TRIPO_IDS as readonly string[]).includes(mine)) return mine;
    return script.tutorId ?? "ziyo";
  }, [user?.characterId, script.tutorId]);
  const tutor = getCharacter(tutorId);
  const face = `/ui/${tutorId}_idle_face.webp`;

  const [stage, setStage] = useState<StageHandle | null>(null);
  const [runner, setRunner] = useState<ScriptRunner | null>(null);
  const view: LessonView = useSyncExternalStore(runner?.subscribe ?? noopSub, runner?.snapshot ?? (() => NO_VIEW), () => NO_VIEW);
  const [muted, setMutedState] = useState(() => readPref("sound", "1") === "0");
  const [slow, setSlow] = useState(() => readPref("lesson-slow", "0") === "1");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [listen, setListen] = useState<{ held: boolean; note?: string } | null>(null);
  const [doneSeen, setDoneSeen] = useState(false);
  /** typing a question in the middle of the explanation (keyboard button on the talk bar) */
  const [asking, setAsking] = useState(false);
  const prefs = useRef({ muted, slow });
  prefs.current = { muted, slow };
  const rkey = resumeKey(script.skillId, tutorId);

  // one runner per (stage, script, tutor); it starts as soon as the stage is ready
  useEffect(() => {
    if (!stage) return;
    const from = Math.min(readResume(rkey), script.steps.length - 1);
    if (from > 0) stage.board.setState(boardBefore(script, from));
    else void stage.board.clear();
    const r = new ScriptRunner(script, {
      stage,
      speak: (text) => speak(text, tutorId, { muted: prefs.current.muted, rate: (prefs.current.slow ? 0.85 : 1) * speed }),
      check: async (ask, given, hintUsed) => {
        try {
          const res = await fetch("/api/answer", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ skillId: script.skillId, expect: ask.expect, given, hintUsed, source: "lesson" }),
          });
          if (!res.ok) throw new Error(String(res.status));
          const j = (await res.json()) as { correct: boolean; xp?: number };
          return { correct: !!j.correct, xp: j.xp ?? 0 };
        } catch {
          const { checkAnswer } = await import("@/lib/learning/checker");
          return { correct: checkAnswer(ask.expect, given).correct, xp: 0 };
        }
      },
      answerQuestion: async (question, ctx) => {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "interrupt", skillId: script.skillId, characterId: tutorId, grade: user?.grade ?? 6, question, simpler: ctx.simpler, segment: ctx.caption.slice(0, 600), step: ctx.step, steps: script.steps.length }),
        });
        const lines: string[] = [];
        await readTutorStream(res, { onSegment: (seg) => void (seg.type !== "check" && lines.push(seg.say)) });
        return lines.slice(0, 3);
      },
      onStep: (i) => writeResume(rkey, i),
      onDone: () => {
        writeResume(rkey, null);
        void load(true);
      },
    });
    setRunner(r);
    (window as unknown as { __lesson?: ScriptRunner }).__lesson = r;
    void r.play(from);
    return () => {
      r.stop();
      setRunner(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, script, tutorId]);

  // the app in the background (tab switch, phone lock) pauses at the same spot
  useEffect(() => {
    if (!runner) return;
    const onVis = () => {
      if (document.hidden) runner.pause();
      else if (!runner.view.exitOpen) runner.resume();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [runner]);

  // the first touch anywhere unlocks audio on phones
  useEffect(() => {
    const u = () => unlockAudio();
    window.addEventListener("pointerdown", u, { once: true });
    return () => window.removeEventListener("pointerdown", u);
  }, []);

  const onReady = useCallback((h: StageHandle) => {
    setStage(h);
    (window as unknown as { __stage?: StageHandle }).__stage = h; // e2e / perf scripts (same as /dev/stage)
  }, []);
  const progress = useCallback(() => runner?.captionProgress() ?? 1, [runner]);

  // ── voice: push to talk ────────────────────────────────────────────────────────────────
  const level = useRef(0);
  const levelFn = useCallback(() => level.current, []);
  const talkStart = useCallback(async () => {
    if (!runner) return;
    unlockAudio();
    if (!micSupported()) {
      runner.setAnswerPanel("type");
      setListen(null);
      return;
    }
    const asking = !!runner.view.ask;
    if (!asking) runner.pause(); // barge-in: the explanation stops where it is
    else runner.setAnswerPanel("listen");
    setListen({ held: true });
    try {
      await startRecording();
      level.current = 0.6;
    } catch {
      setListen({ held: false, note: L.micBlocked });
      level.current = 0;
    }
  }, [runner]);

  const finishTalk = useCallback(async () => {
    if (!runner) return;
    level.current = 0;
    const rec = isRecording() ? await stopRecording() : null;
    let text = "";
    if (rec) {
      try {
        const fd = new FormData();
        fd.append("audio", rec.blob, "talk.webm");
        const r = await fetch("/api/stt", { method: "POST", body: fd });
        text = r.ok ? ((await r.json()) as { text?: string }).text?.trim() ?? "" : "";
      } catch {
        text = "";
      }
    }
    runner.setHeard(text);
    const ask = runner.view.ask;
    if (ask) {
      setListen(null);
      if (text) runner.answer(voiceAnswer(text, ask.expect.choices));
      else {
        runner.setAnswerPanel(ask.expect.choices?.length ? "ask" : "type");
        setListen({ held: false, note: L.heardNothing });
        setTimeout(() => setListen((l) => (l?.note === L.heardNothing ? null : l)), 2500);
      }
      return;
    }
    // a question in the middle of the explanation (barge-in): the tutor answers, then "Davom et" resumes
    setListen(null);
    if (text) void runner.interject(text);
    else runner.resume();
  }, [runner]);

  const talkEnd = useCallback(
    (held: boolean) => {
      if (held) void finishTalk();
      else setListen((l) => (l ? { ...l, held: false } : l));
    },
    [finishTalk],
  );

  // ── settings ───────────────────────────────────────────────────────────────────────────
  const setMuted = (m: boolean) => {
    setMutedState(m);
    writePref("sound", m ? "0" : "1");
  };
  const setSlowPref = (s: boolean) => {
    setSlow(s);
    writePref("lesson-slow", s ? "1" : "0");
  };
  const openSettings = () => {
    runner?.pause();
    setSettingsOpen(true);
  };
  const closeSettings = () => {
    setSettingsOpen(false);
    if (!runner?.view.exitOpen) runner?.resume();
  };

  // "Xabar" (report this line, Google Play AI-content rule): the shared picker opens under the tutor row, paused
  const [report, setReport] = useState<ReportTarget | null>(null);
  const reportSlot = useRef<HTMLDivElement>(null);
  const openReport = () => {
    if (!view.caption) return;
    runner?.pause();
    setReport({ kind: "lesson", skillId: script.skillId, answer: view.caption, tutor: tutorId, source: "script" });
  };
  const closeReport = () => {
    setReport(null);
    if (!runner?.view.exitOpen) runner?.resume();
  };
  useEffect(() => {
    if (report) reportSlot.current?.querySelector<HTMLButtonElement>('[data-report="open"]')?.click();
  }, [report]);

  const leave = () => {
    if (runner) writeResume(rkey, runner.view.step);
    runner?.stop();
    router.push(backHref);
  };

  // ── render ─────────────────────────────────────────────────────────────────────────────
  const ready = !!runner;
  const panel = listen ? "listen" : view.panel;
  const ask = view.ask;
  const value = Math.round((100 * Math.min(view.total, view.step + (view.panel === "right" || view.panel === "done" ? 1 : 0.5))) / Math.max(1, view.total));
  const answering = panel === "ask" || panel === "type";
  const tip = panel === "talk" || panel === "ask";

  return (
    <div className="lesson-v4" data-panel={panel} data-testid="stage-lesson" data-step={view.step} data-ready={ready ? "1" : "0"}>
      <div className="lesson-stage-box">
        <div className="lesson-stage-wrap">
          <Suspense fallback={<div className="lesson-stage" />}>
            <ClassroomStage className="lesson-stage" tutorId={tutorId} calm={calm} onReady={onReady} label={L.stage(tutor.name, script.title)} />
          </Suspense>
        </div>
        <LessonHeader
          surface="scene"
          value={value}
          label={L.progress}
          onExit={() => runner?.openExit()}
          exitLabel={L.exit}
          combo={view.combo}
          right={<RoundButton icon={<Icon name="more" size={22} />} label={L.settings} onClick={openSettings} className="flex-none" />}
        />
      </div>

      <section className="lesson-panel" aria-label={script.title}>
        <TutorRow name={tutor.name} face={face} mode={listen ? "listening" : view.tutorMode} ready={ready}>
          <button type="button" className="inline-flex min-h-tap items-center gap-1 px-1 text-[12px] font-extrabold text-mut ui-ring" aria-label={L.reportAria} title={L.reportAria} onClick={openReport} disabled={!view.caption} data-testid="report">
            <Icon name="flag" size={16} />
            {L.report}
          </button>
          <button type="button" className="inline-flex min-h-tap items-center gap-1 rounded-sm bg-ground-2 px-2.5 text-[13px] font-extrabold text-mut ui-ring" aria-label={L.replayAria} onClick={() => runner?.replayLine()} disabled={!ready || panel === "listen"} data-testid="replay">
            <Icon name="back" size={14} strokeWidth={2.8} />
            {L.replay}
          </button>
        </TutorRow>

        {report && (
          <div ref={reportSlot} className="mt-2">
            <ReportButton target={report} onOpenChange={(o) => !o && closeReport()} />
          </div>
        )}

        {panel !== "listen" && <Caption text={view.caption} progress={progress} small={panel === "type"} />}

        {panel === "listen" ? (
          <ListenPanel heard={view.heard} level={levelFn} held={!!listen?.held} note={listen?.note} onStop={() => void finishTalk()} />
        ) : panel === "type" && ask ? (
          <TypePanel ask={ask} onSend={(v) => runner?.answer(v)} disabled={view.tutorMode === "thinking"} />
        ) : panel === "hint" && view.hint ? (
          <>
            <div className="flex-1" />
            <HintSheet hint={view.hint} misses={view.misses} onRetry={() => runner?.retry()} onShow={() => runner?.showAnswer()} />
          </>
        ) : panel === "right" ? (
          <>
            <div className="flex-1" />
            <RightSheet xp={view.lastXp} combo={view.combo} onNext={() => runner?.next()} />
          </>
        ) : panel === "check" ? (
          <>
            <div className="flex-1" />
            <div className="flex flex-col gap-3" data-testid="check">
              <MainButton onClick={() => runner?.next()}>{L.goOn}</MainButton>
              <GhostButton block onClick={() => runner?.retry()}>
                {L.explainAgain}
              </GhostButton>
            </div>
          </>
        ) : panel === "done" ? (
          <div className="flex-1" />
        ) : asking ? (
          <QuestionField
            onSend={(q) => {
              setAsking(false);
              void runner?.interject(q);
            }}
            onCancel={() => {
              setAsking(false);
              runner?.resume();
            }}
          />
        ) : (
          <>
            <div className="flex-1" />
            {panel === "ask" && ask?.expect.choices?.length ? <ChoiceRow ask={ask} picked={view.picked} onPick={(c) => runner?.answer(c)} disabled={view.tutorMode === "thinking"} /> : null}
            <TalkBar onTalkStart={() => void talkStart()} onTalkEnd={talkEnd} onKeyboard={() => {
                if (answering && ask) runner?.setAnswerPanel("type");
                else if (runner) {
                  runner.pause();
                  setAsking(true);
                }
              }} keyboardPressed={false} disabled={!ready} />
            {tip && <p className="lesson-tip">{L.askAnytime}</p>}
          </>
        )}
      </section>

      <BottomSheet
        open={view.exitOpen}
        onClose={() => runner?.closeExit()}
        title={L.exitTitle}
        description={L.exitBody(tutor.name)}
        // eslint-disable-next-line @next/next/no-img-element
        hero={<img src={face} alt="" width={80} height={80} className="size-20 rounded-pill bg-ground-2 object-cover" />}
        footer={
          <div className="flex flex-col gap-3">
            <MainButton tone="blue" onClick={() => runner?.closeExit()} data-testid="exit-stay">
              {L.stay}
            </MainButton>
            <GhostButton tone="text" block className="lesson-leave" onClick={leave} data-testid="exit-leave">
              {L.leave}
            </GhostButton>
          </div>
        }
      />

      <BottomSheet open={settingsOpen} onClose={closeSettings} title={L.settingsTitle}>
        <div className="flex flex-col gap-2 pb-2">
          <Switch label={L.sound} checked={!muted} onChange={(on: boolean) => setMuted(!on)} />
          <Switch label={L.slow} checked={slow} onChange={setSlowPref} />
        </div>
      </BottomSheet>

      {view.panel === "done" && !doneSeen && (
        <SuccessScreen
          title={L.doneTitle}
          subtitle={L.doneSub(view.xp + 20)}
          characterId={tutorId}
          primary={{ label: practiceHref ? L.toPractice : L.toMap, href: practiceHref ?? backHref }}
          secondary={{ label: L.toMap, onClick: () => (setDoneSeen(true), router.push(backHref)) }}
        />
      )}
    </div>
  );
}
