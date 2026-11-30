"use client";
// The lesson screen: classroom stage (handwriting board + live 3D tutor), speech bubble,
// steps/transcript card and the actions. All behaviour comes from the lesson engine.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { t } from "@/i18n/uz";
import { getSkill } from "@/data/skills";
import { subjectOfSkill } from "@/config/subjects";
import EnglishSay from "./EnglishSay";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { readPref } from "@/lib/client/prefs";
import {
  ask,
  bargeIn,
  continueLesson,
  disposeLesson,
  explainAgain,
  forgetProgress,
  initLesson,
  pauseForBackground,
  resumeFromBackground,
  savedProgress,
  replayStep,
  retryStream,
  setMuted,
  setRate,
  showMe,
  startLesson,
  startListening,
  stopListening,
  submitAnswer,
  useLesson,
} from "@/lib/lesson/engine";
import { StreakChip, Wave } from "@/components/ui/hud";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { ArrowIcon, BackIcon, CheckIcon, CloseIcon, KeyboardIcon, ReplayIcon, SpeakerIcon } from "@/components/ui/icons";
import SuccessScreen from "@/components/ui/SuccessScreen";
import type { StartAt } from "@/lib/lesson/resume";
import AnswerInput from "./AnswerInput";
import MicButton from "./MicButton";
import LessonA11y from "@/components/a11y/LessonA11y"; // a11y-hook
import LessonReport from "@/components/report/LessonReport"; // report-hook: "Xabar berish" (P6)

// three.js + handwriting engine are code-split: the page shell paints first on phones.
const ClassroomStage = lazy(() => import("./ClassroomStage"));

function Stage({ characterId }: { characterId: string }) {
  const board = useLesson((s) => s.board);
  const active = useLesson((s) => s.active);
  const skillId = useLesson((s) => s.skillId);
  return (
    <div data-a11y-stage className="overflow-hidden bg-[#e3d6bd] md:rounded-[24px] md:shadow-[0_10px_30px_rgba(31,54,120,.18)]"> {/* a11y-hook: keeps its scale at 150 % text */}
      <Suspense fallback={<div className="w-full bg-[#e3d6bd]" style={{ aspectRatio: "16 / 9" }} />}>
        <ClassroomStage board={board} active={active} characterId={characterId} label={`Sinfxona: ustoz doskada "${getSkill(skillId)?.title_uz ?? ""}" mavzusini tushuntirmoqda`} />
      </Suspense>
    </div>
  );
}

function stateLabel(status: string, writing: boolean, speaking: boolean, voiceWait = false) {
  if (voiceWait) return t.lessonUi.voiceWait;
  if (status === "listening" || status === "paused") return t.lessonUi.listeningState;
  if (status === "thinking") return t.lessonUi.thinkingState;
  if (writing) return t.lessonUi.writing;
  if (speaking) return t.lessonUi.talking;
  return t.lessonUi.waiting;
}

/** The lesson's first caption (shown, not spoken): the tutor's own maths line, or a per-subject line. */
const SUBJECT_HI: Record<string, string> = {
  fizika: "Fizikani tajriba-tajriba o'rganamiz!",
  ingliz: "Ingliz tilini so'zma-so'z o'rganamiz!",
};
function subjectGreeting(skillId: string, ch: { name: string; hi: string }): string {
  const sk = getSkill(skillId);
  const line = sk ? SUBJECT_HI[subjectOfSkill(sk).id] : undefined;
  return line ? `Salom! Men ${ch.name}. ${line}` : ch.hi;
}

/** Maths in a caption ("1/5 + 2/5 = 3/5") is set in bold, like the mockup's speech card. */
const MATH = /(\d+(?:[.,]\d+)?(?:\s*[/+\-−·×:=]\s*\d+(?:[.,]\d+)?)+(?:\s*=\s*\?)?)/g;
function withMath(text: string) {
  const parts = text.split(MATH);
  return parts.map((p, k) => (k % 2 ? <b key={k} className="font-black">{p}</b> : p));
}

/** The tutor's avatar + speech card (docs/mockups/v2/5-dars.png). Captions are always shown (sound-off works). */
function Bubble({ name, characterId }: { name: string; characterId: string }) {
  const caption = useLesson((s) => s.caption);
  const status = useLesson((s) => s.player.status);
  const track = useLesson((s) => s.track);
  const writing = useLesson((s) => !!s.active && s.active.p < 1);
  const voiceWait = useLesson((s) => s.voiceWait);
  const speaking = (status === "speaking" || status === "answering") && !voiceWait;
  const note = track === "note"; // answering a learner's question
  return (
    <div className="flex items-start gap-3" aria-live="polite">
      <div className="h-[48px] w-[48px] flex-none overflow-hidden rounded-full bg-white shadow-[0_4px_12px_rgba(60,40,10,.12)] ring-2 ring-white" aria-hidden>
        <TutorPortrait id={characterId} pose="idle" frame="face" className="h-full w-full" />
      </div>
      <div className="min-w-0 flex-1 rounded-[22px] rounded-tl-[8px] bg-white px-4 py-3 shadow-[0_6px_18px_rgba(60,40,10,.07)]">
        <div className="flex items-center gap-2 text-[13px] font-extrabold">
          <span className={note ? "text-[#b4470a]" : "text-cta"}>{name}</span>
          <span className="font-bold text-mut">· {stateLabel(status, writing, speaking, voiceWait)}</span>
          {speaking && <Wave color={note ? "#ff9f43" : "#2c6b35"} h={11} />}
        </div>
        <p className="m-0 mt-0.5 text-[17px] leading-[1.45] font-bold text-ink">{withMath(caption)}</p>
      </div>
    </div>
  );
}

/** Segmented step bar: done = green, current = gold, ahead = line. Keeps role img "Qadam i/n" (e2e). */
function StepBar({ i, n }: { i: number; n: number }) {
  const shown = Math.min(n, 12);
  const cur = Math.min(i, shown);
  return (
    <div role="img" aria-label={t.common.step(i, n)} className="flex items-center gap-1.5">
      {Array.from({ length: shown }, (_, k) => (
        <div key={k} className="h-2 flex-1 rounded-full" style={{ background: k < cur - 1 ? "var(--color-cta)" : k === cur - 1 ? "var(--color-gold)" : "#ebe1d1" }} />
      ))}
    </div>
  );
}

/** Earlier lines of the lesson (the current one is in the speech card). */
function Transcript() {
  const all = useLesson((s) => s.transcript);
  const caption = useLesson((s) => s.caption);
  const ch = getCharacter(useLesson((s) => s.characterId));
  const ref = useRef<HTMLDivElement>(null);
  // the line being said right now is already in the speech card: don't show it twice
  const last = all[all.length - 1];
  const items = last && last.who === "tutor" && last.text === caption ? all.slice(0, -1) : all;
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [items.length]);
  if (!items.length) return null;
  return (
    <div ref={ref} className="no-scrollbar flex max-h-[200px] flex-col gap-2 overflow-y-auto md:max-h-[300px]" aria-label="Suhbat">
      {items.slice(-12).map((it, k) =>
        it.who === "me" ? (
          <div key={k} className="max-w-[85%] self-end rounded-[18px_18px_6px_18px] bg-cta px-3.5 py-2 text-[14px] leading-[1.4] font-bold text-white">
            <div className="text-[11px] font-extrabold opacity-85">{it.voice ? t.lesson.youVoice : t.lesson.you}</div>
            {it.text}
          </div>
        ) : (
          <div key={k} className={`max-w-[92%] self-start rounded-[18px_18px_18px_6px] px-3.5 py-2 text-[14px] leading-[1.4] font-bold text-ink ${it.highlight ? "bg-[#fff3d1]" : "bg-[#f3eadb]"}`}>
            <div className="text-[11px] font-extrabold text-cta">{ch.name}</div>
            {it.text}
          </div>
        ),
      )}
    </div>
  );
}

function StepHeader({ sectionLabel, lessonLabel, title, started }: { sectionLabel: string; lessonLabel: string; title: string; started: boolean }) {
  const i = useLesson((s) => Math.min(s.mainIndex + 1, Math.max(1, s.main.length)));
  const n = useLesson((s) => Math.max(1, s.main.length));
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3 md:hidden">
        <span className="inline-flex min-h-8 items-center rounded-full bg-[#e4efe1] px-3.5 py-1 text-[13px] font-extrabold text-cta">
          {sectionLabel} · {lessonLabel}
        </span>
        {started && <span className="text-[13px] font-extrabold whitespace-nowrap text-mut">{t.common.step(i, n)}</span>}
      </div>
      <h1 className="m-0 font-head text-[26px] leading-tight font-black md:hidden">{title}</h1>
      {started && (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <StepBar i={i} n={n} />
          </div>
          <span className="hidden text-[13px] font-extrabold whitespace-nowrap text-mut md:inline">{t.common.step(i, n)}</span>
        </div>
      )}
    </div>
  );
}

function QuestionBox({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  return (
    <form
      className="flex items-center gap-2 rounded-[22px] bg-white p-2 shadow-[0_6px_18px_rgba(60,40,10,.07)]"
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        void ask(q.trim());
        setQ("");
        onClose();
      }}
    >
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => bargeIn()}
        placeholder={t.lesson.typeQuestion}
        aria-label={t.lesson.typeQuestion}
        className="h-12 min-w-0 flex-1 rounded-[16px] border-2 border-line bg-paper px-3.5 text-[16px] font-bold outline-none focus:border-cta"
      />
      <button type="submit" className="btn btn-primary h-12 min-h-12 px-5 text-[16px]">
        {t.lesson.send}
      </button>
    </form>
  );
}

function Actions() {
  const status = useLesson((s) => s.player.status);
  const expect = useLesson((s) => s.expect);
  const misses = useLesson((s) => s.misses);
  const feedback = useLesson((s) => s.feedback);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  // the tutor's stream broke and playback caught up: one clear way on ("Davom etamizmi?")
  const stuck = useLesson((s) => !!s.broken && s.waiting && (s.track === s.broken || s.main.length === 0));

  if (stuck) {
    return (
      <div className="flex flex-col gap-2.5">
        <button type="button" className="btn btn-primary w-full" data-testid="stream-retry" onClick={() => void retryStream()} autoFocus>
          {t.lesson.retry} <ArrowIcon />
        </button>
      </div>
    );
  }

  if (status === "checking") {
    return (
      <div className="flex flex-col gap-2.5">
        <button type="button" className="btn btn-primary w-full" onClick={continueLesson} autoFocus>
          {t.lesson.continue} <ArrowIcon />
        </button>
        <button type="button" className="btn btn-white w-full" onClick={explainAgain}>
          {t.lesson.explainAgain}
        </button>
      </div>
    );
  }
  const micDisabled = status === "idle" || status === "done" || status === "thinking";
  const answering = !!expect && status === "awaiting";
  return (
    <div className="flex flex-col gap-3">
      {answering && (
        <div className="rounded-[24px] bg-white p-3.5 shadow-[0_6px_18px_rgba(60,40,10,.07)]">
          <AnswerInput
            expect={expect}
            disabled={busy}
            wrong={feedback?.kind === "wrong"}
            onSubmit={async (v) => {
              setBusy(true);
              await submitAnswer(v);
              setBusy(false);
            }}
            aboveAction={
              // a wrong answer = a friendly hint card from the tutor, right above "Tekshir" — never a red error
              feedback?.kind === "wrong" ? (
                <div className="flex items-center justify-between gap-2 rounded-[16px] border-2 border-tan bg-[#fff6e8] px-3.5 py-2.5 text-[15px] font-extrabold text-ink" role="status">
                  <span>{t.lesson.tryAgain}</span>
                  {misses >= 2 && (
                    <button type="button" className="btn btn-white min-h-11 px-4 text-[14px]" onClick={showMe}>
                      {t.lesson.showMe}
                    </button>
                  )}
                </div>
              ) : undefined
            }
          />
        </div>
      )}
      {feedback?.kind === "correct" && status === "speaking" && (
        <div className="flex items-center gap-2.5 rounded-[18px] bg-[#e4efe1] px-4 py-3 text-[16px] font-black text-cta-pressed" role="status">
          <CheckIcon size={20} />
          <span>
            {feedback.text} {feedback.xp ? t.lesson.xpGained(feedback.xp) : ""}
          </span>
        </div>
      )}
      {typing && <QuestionBox onClose={() => setTyping(false)} />}
      <div className="flex gap-3">
        {/* one green button per screen: while an answer (or a typed question) is the main action, the mic is white */}
        <MicButton listening={status === "listening"} disabled={micDisabled} secondary={answering || typing} onStart={startListening} onStop={() => void stopListening()} />
        <button type="button" aria-label={t.lesson.keyboard} title={t.lesson.keyboard} aria-pressed={typing} className="btn btn-white h-[58px] w-[58px] flex-none p-0" disabled={micDisabled} onClick={() => setTyping((x) => !x)}>
          <KeyboardIcon />
        </button>
      </div>
      <div className="-mt-0.5 text-center text-[13px] font-bold text-mut">
        <span className="md:hidden">{t.lessonUi.askAnytime}</span>
        <span className="hidden md:inline">{t.lesson.micHintDesktop}</span>
      </div>
    </div>
  );
}

/** round white buttons over the stage (docs/mockups/v2/5-dars.png) */
const ROUND = "grid h-12 w-12 place-items-center rounded-full bg-white text-ink shadow-[0_4px_14px_rgba(40,25,5,.16)] transition-transform active:scale-[.93]";

function Toolbar() {
  const rate = useLesson((s) => s.rate);
  const muted = useLesson((s) => s.muted);
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={ROUND} onClick={replayStep} aria-label={t.lesson.replayStep} title={t.lesson.replayStep}>
        <ReplayIcon />
      </button>
      <button type="button" className={`${ROUND} text-[14px] font-black`} onClick={() => setRate(rate === 1 ? 0.75 : 1)} aria-label={t.lesson.speedLong(rate)} title={t.lesson.speedLong(rate)}>
        {rate}×
      </button>
      <button type="button" className={ROUND} onClick={() => setMuted(!muted)} aria-label={muted ? "Ovozni yoqish" : "Ovozni o'chirish"} title={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}>
        <span style={{ opacity: muted ? 0.35 : 1 }}>
          <SpeakerIcon size={18} />
        </span>
      </button>
    </div>
  );
}

export default function LessonPlayer({ skillId }: { skillId: string }) {
  const skill = getSkill(skillId);
  const { user, load, roadmap, loaded } = useMe();
  const status = useLesson((s) => s.player.status);
  const error = useLesson((s) => s.error);
  const xpGained = useLesson((s) => s.xpGained);
  const characterId = getCharacter(user?.characterId).id;
  const ch = getCharacter(characterId);
  const [doneSeen, setDoneSeen] = useState(false);
  // where Start begins: saved segment after a refresh, or the explanation step when coming back from the quiz
  const [startAt, setStartAt] = useState<StartAt>(0);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    // set up once the user is known: re-initialising when it arrives would reset a lesson that was
    // already started (and drop the "resume at the explanation" flag) — e2e "refresh mid-lesson"
    if (!loaded) return;
    initLesson({ skillId, characterId, grade: user?.grade ?? 6, greeting: subjectGreeting(skillId, ch) });
    setMuted(readPref("sound", "1") === "0");
    setDoneSeen(false);
    let at: StartAt = savedProgress(skillId, characterId);
    try {
      const flag = `to2:lesson-at:${skillId}`;
      if (new URLSearchParams(window.location.search).get("at") === "explain" || sessionStorage.getItem(flag) === "explain") at = "explain";
      sessionStorage.removeItem(flag);
    } catch {
      /* no storage: start normally */
    }
    setStartAt(at);
    return () => disposeLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skillId, characterId, user?.grade, loaded]);

  useEffect(() => {
    if (status === "done") void load(true);
  }, [status, load]);

  // leaving the app (tab switch, phone lock) pauses the lesson at the same spot; coming back resumes it
  useEffect(() => {
    const onVis = () => (document.hidden ? pauseForBackground() : resumeFromBackground());
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const lessonNo = useMemo(() => {
    const o = roadmap?.nodes.find((n) => n.id === skillId)?.order;
    return o && o > 0 ? o : 1;
  }, [roadmap, skillId]);

  if (!skill) {
    return (
      <div className="p-6">
        <p className="font-bold">Mavzu topilmadi.</p>
        <Link href="/roadmap" className="btn">
          {t.nav.backToMap}
        </Link>
      </div>
    );
  }

  const started = status !== "idle";
  // fizika / "Istalgan mavzu": no practice generators yet, and they go back to their own page
  const subject = subjectOfSkill(skill);
  const isMath = subject.id === "matematika";
  const backHref = isMath ? "/roadmap" : (subject.href ?? "/home");
  const hasPractice = isMath || subject.id === "ingliz"; // English has its own generators (courses/english/practice.ts)
  const practiceHref = hasPractice ? `/practice/${skillId}?from=lesson` : backHref;
  const nextLabel = hasPractice ? t.lesson.toPractice : subject.href ? `${subject.name}: boshqa mavzular` : t.tabs.home;
  const sectionLabel = isMath ? skill.section : subject.status === "beta" ? `${subject.name} · Beta` : `${subject.name} · ${skill.section}`;

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col md:gap-4 md:px-6 md:pt-6 md:pb-6">
      {/* desktop title row */}
      <div className="hidden items-center gap-3 md:flex">
        <Link href={backHref} aria-label={t.nav.backToMap} title={t.nav.backToMap} className="icon-btn bg-white shadow-[0_4px_12px_rgba(31,54,120,.07)]">
          <BackIcon />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-extrabold text-mut">
            {sectionLabel} · {t.lesson.lessonN(lessonNo)} · {t.common.grade(user?.grade ?? skill.grade)}
          </div>
          <h1 className="m-0 truncate text-[26px] font-black xl:text-[30px]">{skill.title_uz}</h1>
        </div>
        <Toolbar />
        {user && <StreakChip days={user.streak} />}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start lg:gap-5">
        <div className="relative min-w-0 lg:flex-[7_1_0%]">
          <Stage characterId={characterId} />
          {/* mobile overlay: close + tools (round white buttons, mockup v2) */}
          <div className="absolute inset-x-3 top-3 flex items-start justify-between md:hidden" style={{ paddingTop: "env(safe-area-inset-top)" }}>
            <Link href={backHref} aria-label={t.nav.backToMap} className={ROUND}>
              <CloseIcon />
            </Link>
            <Toolbar />
          </div>
        </div>

        {/* the panel under the stage: a cream sheet on phones, the side column on wide screens */}
        <div className="relative z-10 -mt-2 flex min-h-[calc(100dvh-56vw)] min-w-0 flex-col gap-4 rounded-t-[28px] bg-paper px-5 pt-5 md:mt-0 md:min-h-0 md:rounded-none md:bg-transparent md:px-0 md:pt-0 lg:min-w-[320px] lg:flex-[3_1_0%]">
          <StepHeader sectionLabel={sectionLabel} lessonLabel={t.lesson.lessonN(lessonNo)} title={skill.title_uz} started={started} />
          <Bubble name={ch.name} characterId={characterId} />
          <LessonReport /> {/* report-hook: "Xabar berish" under the current line (src/components/report/) */}
          <LessonA11y voice={characterId} /> {/* a11y-hook: inclusive mode (renders nothing when off) */}
          {error && (
            <div role="alert" className="rounded-[16px] border-2 border-tan bg-[#fff6e8] px-3.5 py-2.5 text-[14px] font-extrabold text-ink">
              {error}
            </div>
          )}
          <EnglishSay skillId={skillId} />
          {started && <Transcript />}
          {/* the actions sit at the bottom of the screen on phones (one green button) */}
          <div className="sticky bottom-0 z-20 -mx-5 mt-auto bg-paper px-5 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
            {!loaded ? (
              <div className="btn w-full opacity-60" aria-busy="true">
                {t.common.loading}
              </div>
            ) : !started ? (
              <div className="flex flex-col gap-2.5">
                <button type="button" className="btn btn-primary w-full" onClick={() => void startLesson(startAt)} autoFocus>
                  {startAt === "explain" ? t.lesson.reviewExplain : typeof startAt === "number" && startAt > 0 ? t.lesson.resumeAt(startAt + 1) : t.lesson.start} <ArrowIcon />
                </button>
                {startAt !== 0 && (
                  <button
                    type="button"
                    className="btn btn-white w-full"
                    onClick={() => {
                      forgetProgress(skillId, characterId);
                      void startLesson(0);
                    }}
                  >
                    {t.lesson.fromStart}
                  </button>
                )}
                <div className="text-center text-[13px] font-bold text-mut">{t.lesson.startHint}</div>
              </div>
            ) : status !== "done" ? (
              <Actions />
            ) : null}
          </div>
        </div>
      </div>

      {status === "done" && !doneSeen && (
        <SuccessScreen
          title={t.success.title}
          subtitle={`${t.success.lessonDone} ${t.lesson.xpGained(xpGained + 20)}`}
          characterId={characterId}
          primary={{ label: nextLabel, href: practiceHref }}
          secondary={{ label: t.lesson.toMap, onClick: () => setDoneSeen(true) }}
        />
      )}
      {status === "done" && doneSeen && (
        <div className="flex gap-3 px-4 pb-6 md:px-0">
          <Link href={practiceHref} className="btn btn-primary flex-1">
            {nextLabel}
          </Link>
          <Link href={backHref} className="btn flex-1">
            {t.lesson.toMap}
          </Link>
        </div>
      )}
    </div>
  );
}
