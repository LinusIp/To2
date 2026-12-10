"use client";
// The lesson screen (Buddy UI v2, docs/mockups/v2/5-dars.png): classroom stage (handwriting board + live 3D tutor),
// then a cream panel with "Kasrlar · 2-dars" + "Qadam x / n", the title, step pips, the tutor's speech card and the
// mic bar at the bottom. The lesson starts INSIDE the mic bar (user decision, 30 Nov): its big button reads "Boshlash";
// that first tap unlocks audio on phones and starts the lesson (no /api/tutor call before it), then the same place
// holds "Bosib gapir". All behaviour comes from the lesson engine. Tokens + primitives only (docs/interfaces.md §1–2).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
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
import { GhostButton, MainButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ExitButton } from "@/components/ui/ExitButton";
import { Hint } from "@/components/ui/Hint";
import { ProgressBar } from "@/components/ui/Progress";
import { RoundButton } from "@/components/ui/RoundButton";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { ArrowIcon, BackIcon, CheckIcon, KeyboardIcon, PlayIcon, ReplayIcon, SpeakerIcon } from "@/components/ui/icons";
import SuccessScreen from "@/components/ui/SuccessScreen";
import SaveCard from "@/components/auth/SaveCard";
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
    <div data-a11y-stage className="overflow-hidden bg-tan-soft md:rounded-md md:shadow-float"> {/* a11y-hook: keeps its scale at 150 % text */}
      <Suspense fallback={<div className="w-full bg-tan-soft" style={{ aspectRatio: "16 / 9" }} />}>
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
      <div className="h-12 w-12 flex-none overflow-hidden rounded-pill bg-card shadow-card ring-2 ring-white" aria-hidden>
        <TutorPortrait id={characterId} pose="idle" frame="face" className="h-full w-full" />
      </div>
      <div className="min-w-0 flex-1 rounded-main bg-card px-4 py-3 shadow-card">
        <div className="flex items-center gap-2 text-label font-extrabold">
          <span className={note ? "text-flame" : "text-cta"}>{name}</span>
          {/* mockup: only the name is shown; the state ("gapirmoqda", "o'ylayapti"…) stays for screen readers */}
          <span className="sr-only">· {stateLabel(status, writing, speaking, voiceWait)}</span>
          {speaking && <Wave color={note ? "var(--color-note)" : "var(--color-cta)"} h={11} />}
        </div>
        <p className="t-body m-0 mt-0.5 text-ink">{withMath(caption)}</p>
      </div>
    </div>
  );
}

/** Step pips (mockup: done = green, current = gold, ahead = line). Keeps role img "Qadam i/n" (e2e). */
function StepBar({ i, n }: { i: number; n: number }) {
  const shown = Math.min(n, 12);
  const cur = Math.min(i, shown);
  return (
    <div role="img" aria-label={t.common.step(i, n)} data-testid="lesson-steps">
      <ProgressBar segments={shown} value={cur - 1} label={ui.learn.stepsLabel} height={8} />
    </div>
  );
}

/** Earlier lines of the lesson (the current one is in the speech card). Wide screens only: mockup 5 (phone) has just the
 *  speech card, which always shows the current line, so captions stay on (To2-qa Phase B nit). */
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
    <div ref={ref} className="no-scrollbar scroll-contain hidden max-h-75 flex-col gap-2 overflow-y-auto md:flex" aria-label="Suhbat">
      {items.slice(-12).map((it, k) =>
        it.who === "me" ? (
          <div key={k} className="t-small max-w-[85%] self-end rounded-tile rounded-br-md bg-cta px-3.5 py-2 text-white">
            <div className="text-caption font-extrabold opacity-85">{it.voice ? t.lesson.youVoice : t.lesson.you}</div>
            {it.text}
          </div>
        ) : (
          <div key={k} className={`t-small max-w-[92%] self-start rounded-tile rounded-bl-md px-3.5 py-2 text-ink ${it.highlight ? "bg-hint-soft" : "bg-soft"}`}>
            <div className="text-caption font-extrabold text-cta">{ch.name}</div>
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
        <span className="inline-flex min-h-8 items-center rounded-pill bg-success-soft px-3.5 py-1 text-label font-extrabold text-success-ink">
          {sectionLabel} · {lessonLabel}
        </span>
        {started && <span className="text-label font-extrabold whitespace-nowrap text-mut">{ui.learn.stepOf(i, n)}</span>}
      </div>
      <h1 className="t-h2 m-0 md:hidden">{title}</h1>
      {started && (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <StepBar i={i} n={n} />
          </div>
          <span className="hidden text-label font-extrabold whitespace-nowrap text-mut md:inline">{ui.learn.stepOf(i, n)}</span>
        </div>
      )}
    </div>
  );
}

function QuestionBox({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        void ask(q.trim());
        setQ("");
        onClose();
      }}
    >
      <Card className="flex items-center gap-2 p-2">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => bargeIn()}
          placeholder={t.lesson.typeQuestion}
          aria-label={t.lesson.typeQuestion}
          className="h-12 min-w-0 flex-1 rounded-tile border-2 border-line bg-paper px-3.5 text-body font-bold outline-none focus:border-cta"
        />
        <MainButton type="submit" block={false}>
          {t.lesson.send}
        </MainButton>
      </Card>
    </form>
  );
}

/** The square keyboard toggle next to the big button (mockup v2). Disabled until the lesson runs. */
function KeyboardToggle({ pressed, disabled, onToggle }: { pressed: boolean; disabled: boolean; onToggle?: () => void }) {
  return (
    <GhostButton icon={<KeyboardIcon />} aria-label={t.lesson.keyboard} title={t.lesson.keyboard} aria-pressed={pressed} disabled={disabled} onClick={onToggle} className="h-cta w-cta flex-none gap-0! px-0!">
      {null}
    </GhostButton>
  );
}

/** The line under the mic bar. */
function BarCaption({ children }: { children: React.ReactNode }) {
  return <div className="-mt-0.5 text-center text-label font-bold text-mut">{children}</div>;
}

/**
 * The bottom bar BEFORE the lesson runs: the big button reads "Boshlash" (or "Davom etish · 3-qadam" after a refresh).
 * Its tap is the user gesture that unlocks audio (startLesson → unlockAudio) and the first time /api/tutor is called.
 */
function StartBar({ startAt, tutor, onStart, onFromStart }: { startAt: StartAt; tutor: string; onStart: () => void; onFromStart: () => void }) {
  const fresh = startAt === 0;
  const label = startAt === "explain" ? t.lesson.reviewExplain : typeof startAt === "number" && startAt > 0 ? t.lesson.resumeAt(startAt + 1) : ui.learn.startShort;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        {/* fresh start: visible "Boshlash", accessible name "Darsni boshlash" (contains the visible word, WCAG 2.5.3).
            No autoFocus: on load the focus ring would read as the glow ring baseline 5 asked to remove. */}
        <MainButton className="min-w-0 flex-1" icon={<PlayIcon size={20} />} onClick={onStart} aria-label={fresh ? t.lesson.start : undefined} data-testid="lesson-start">
          {label}
        </MainButton>
        <KeyboardToggle pressed={false} disabled />
      </div>
      {!fresh && (
        <GhostButton block onClick={onFromStart}>
          {t.lesson.fromStart}
        </GhostButton>
      )}
      <BarCaption>{ui.learn.startCaptionFor(tutor)}</BarCaption>
    </div>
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
      <MainButton data-testid="stream-retry" onClick={() => void retryStream()} autoFocus icon={<ArrowIcon />}>
        {t.lesson.retry}
      </MainButton>
    );
  }

  if (status === "checking") {
    return (
      <div className="flex flex-col gap-2.5">
        <MainButton onClick={continueLesson} autoFocus icon={<ArrowIcon />}>
          {t.lesson.continue}
        </MainButton>
        <GhostButton block onClick={explainAgain}>
          {t.lesson.explainAgain}
        </GhostButton>
      </div>
    );
  }
  const micDisabled = status === "idle" || status === "done" || status === "thinking";
  const answering = !!expect && status === "awaiting";
  return (
    <div className="flex flex-col gap-3">
      {answering && (
        <Card className="p-3.5">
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
              // a wrong answer = a friendly hint from the tutor, right above "Tekshir" — never a red error
              feedback?.kind === "wrong" ? (
                <Hint tone="soft" live className="items-center">
                  <span className="flex items-center justify-between gap-2">
                    <span>{t.lesson.tryAgain}</span>
                    {misses >= 2 && (
                      <GhostButton onClick={showMe} className="min-h-11! px-4 text-small">
                        {t.lesson.showMe}
                      </GhostButton>
                    )}
                  </span>
                </Hint>
              ) : undefined
            }
          />
        </Card>
      )}
      {feedback?.kind === "correct" && status === "speaking" && (
        <Hint tone="tip" live icon={<CheckIcon size={20} />}>
          {feedback.text} {feedback.xp ? t.lesson.xpGained(feedback.xp) : ""}
        </Hint>
      )}
      {typing && <QuestionBox onClose={() => setTyping(false)} />}
      <div className="flex gap-3">
        {/* one green button per screen: while an answer (or a typed question) is the main action, the mic is white */}
        <MicButton listening={status === "listening"} disabled={micDisabled} secondary={answering || typing} onStart={startListening} onStop={() => void stopListening()} />
        <KeyboardToggle pressed={typing} disabled={micDisabled} onToggle={() => setTyping((x) => !x)} />
      </div>
      <BarCaption>
        <span className="md:hidden">{t.lessonUi.askAnytime}</span>
        <span className="hidden md:inline">{t.lesson.micHintDesktop}</span>
      </BarCaption>
    </div>
  );
}

/** Round white buttons over the stage (mockup v2: replay + sound). Speed ("1×") only in the desktop title row. */
function Toolbar({ speed = false }: { speed?: boolean }) {
  const rate = useLesson((s) => s.rate);
  const muted = useLesson((s) => s.muted);
  const sound = muted ? ui.learn.soundOn : ui.learn.soundOff;
  return (
    <div className="flex items-center gap-2">
      <RoundButton icon={<ReplayIcon />} label={t.lesson.replayStep} onClick={replayStep} />
      {speed && <RoundButton icon={<span className="text-small font-black">{rate}×</span>} label={t.lesson.speedLong(rate)} onClick={() => setRate(rate === 1 ? 0.75 : 1)} />}
      <RoundButton
        icon={
          <span className={muted ? "opacity-35" : undefined}>
            <SpeakerIcon size={18} />
          </span>
        }
        label={sound}
        pressed={muted}
        onClick={() => setMuted(!muted)}
      />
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
      <div className="flex flex-col gap-stack p-6">
        <p className="t-body m-0">{ui.learn.notFound}</p>
        <GhostButton href="/roadmap">{t.nav.backToMap}</GhostButton>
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
  const lessonLabel = ui.learn.lessonNo(lessonNo);

  return (
    <div className="mx-auto flex max-w-375 flex-col bg-paper-2 md:gap-4 md:bg-transparent md:px-6 md:pt-6 md:pb-6">
      {/* desktop title row */}
      <div className="hidden items-center gap-3 md:flex">
        <RoundButton icon={<BackIcon />} label={t.nav.backToMap} href={backHref} className="flex-none" />
        <div className="min-w-0 flex-1">
          <div className="text-label font-extrabold text-mut">
            {sectionLabel} · {lessonLabel} · {t.common.grade(user?.grade ?? skill.grade)}
          </div>
          <h1 className="t-h1 m-0 truncate">{skill.title_uz}</h1>
        </div>
        <Toolbar speed />
        {user && <StreakChip days={user.streak} />}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start lg:gap-5">
        {/* phones: a paper strip above the scene; the round buttons overlap its top edge (mockup v2) */}
        <div className="relative min-w-0 pt-[calc(--spacing(10)+env(safe-area-inset-top))] md:pt-0 lg:flex-[7_1_0%]">
          <Stage characterId={characterId} />
          <div className="absolute inset-x-3 top-[calc(--spacing(3)+env(safe-area-inset-top))] flex items-start justify-between md:hidden">
            <ExitButton href={backHref} label={t.nav.backToMap} />
            <Toolbar />
          </div>
        </div>

        {/* the panel under the stage: a cream sheet on phones, the side column on wide screens */}
        <div className="relative z-10 mt-5 flex min-h-[calc(100dvh-59.2vw-var(--spacing)*15)] min-w-0 flex-col gap-4 rounded-t-lg bg-paper px-5 pt-5 md:mt-0 md:min-h-0 md:rounded-none md:bg-transparent md:px-0 md:pt-0 lg:min-w-80 lg:flex-[3_1_0%]">
          <StepHeader sectionLabel={sectionLabel} lessonLabel={lessonLabel} title={skill.title_uz} started={started} />
          <Bubble name={ch.name} characterId={characterId} />
          <LessonReport /> {/* report-hook: "Xabar berish" under the current line (src/components/report/) */}
          <LessonA11y voice={characterId} /> {/* a11y-hook: inclusive mode (renders nothing when off) */}
          {error && (
            <Hint tone="soft" role="alert">
              {error}
            </Hint>
          )}
          <EnglishSay skillId={skillId} />
          {started && <Transcript />}
          {/* the mic bar sits at the bottom of the screen on phones (one green button) */}
          <div className="sticky bottom-0 z-20 -mx-5 mt-auto bg-paper px-5 pt-2 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] md:static md:mx-0 md:bg-transparent md:px-0 md:pb-0">
            {!loaded ? (
              <div className="flex gap-3">
                <MainButton className="min-w-0 flex-1" disabled aria-busy="true">
                  {t.common.loading}
                </MainButton>
                <KeyboardToggle pressed={false} disabled />
              </div>
            ) : !started ? (
              <StartBar
                startAt={startAt}
                tutor={ch.name}
                onStart={() => void startLesson(startAt)}
                onFromStart={() => {
                  forgetProgress(skillId, characterId);
                  void startLesson(0);
                }}
              />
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
          extra={<SaveCard next={backHref} />}
        />
      )}
      {status === "done" && doneSeen && (
        <div className="flex gap-3 px-gutter pb-6 md:px-0">
          <MainButton href={practiceHref} className="flex-1">
            {nextLabel}
          </MainButton>
          <GhostButton href={backHref} className="flex-1">
            {t.lesson.toMap}
          </GhostButton>
        </div>
      )}
    </div>
  );
}
