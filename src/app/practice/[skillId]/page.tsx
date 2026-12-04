"use client";
// Practice (design v4, canvas page "practice": Flow · Q · QSel · QRight · QWrong · Exit · Done · GoalDone · Streak).
// QUIZ_LEN generated problems, checked on the server (mathjs), XP + mastery per answer.
// Look: ✕ + the green progress bar (+ the combo flame from 2 in a row), the purple "YANGI MASHQ", the question, the
// picture in a card, the answer area (2×2 ChoiceTiles, or the big keypad), and the sticky footer with ONE button.
// Feedback is a sheet that replaces the footer (v4 FeedbackSheet):
//   • right → green "Barakalla!" · "3 ta ketma-ket to‘g‘ri · +10 XP" · [Davom etish]
//   • 1st miss → amber hint sheet: "Yana bir urinib ko‘r" + the hint · [Qayta urinish] (CLAUDE.md: a friendly hint first)
//   • 2nd miss → amber answer sheet: the tutor's face, "To‘g‘ri javob: 5/7" + why · [Tushundim]; the question goes to
//     Takrorlash (the server queues every missed /api/answer with its question); "Darsni qayta ko‘rish" sits above the sheet
// The ✕ opens the Exit sheet (stay / leave). The end: Done → GoalDone (when today's goal was just reached) → Streak
// (once a day) → the next lesson (else Dunyo, or AllDone when today's plan is done). Under 60 %: the Fail screen.
// ?mode=review = quick review (easier prerequisites); ?from=lesson = came from the lesson (back = a history step).
// ?demo=q|sel|right|wrong|exit|done|goal|streak (dev builds only) shows a fixed state for the mockup screenshots.
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uzDecimal } from "@/lib/format/uzNum";
import { t } from "@/i18n/uz";
import { sx } from "@/i18n/uz-screens";
import PracticePicture, { hasPicture } from "@/components/practice/PracticePicture";
import PracticeAnswer, { answerMode } from "@/components/practice/PracticeAnswer";
import { DoneScreen, FailScreen, GoalDoneScreen, StreakScreen } from "@/components/practice/Finish";
import { canSubmit } from "@/components/practice/keypad";
import QuizA11y from "@/components/a11y/QuizA11y";
import ReportSheet from "@/components/screens/ReportSheet";
import { tutorArt, v4Tutor } from "@/components/screens/art";
import { GhostButton, MainButton } from "@/components/ui/Button";
import { BottomSheet } from "@/components/ui/Sheet";
import { Eyebrow, FeedbackSheet, LessonHeader } from "@/components/ui/v4";
import { getSkill } from "@/data/skills";
import { useMe } from "@/lib/client/me";
import { QUIZ_LEN, REVIEW_LEN, nextLesson, quizPassed, quizScore, type QuizResult } from "@/lib/learning/access";
import { addTime, getProgress, markBadgesSeen, markGoalShown, type ActivityOutcome, type BadgeId } from "@/lib/progress/client";
import { previousPath } from "@/lib/client/history";
import type { Problem } from "@/data/problems";

type End = "done" | "goal" | "streak";
type Demo = "q" | "sel" | "right" | "wrong" | "exit" | "done" | "goal" | "streak";
const DEMO_P: Problem = { skillId: "frac-add-like", q: "2/7 + 3/7 = ?", expect: { kind: "choice", answer: "5/7", choices: ["2/7", "5/7", "5/14", "3/7"] }, hint: "Maxraj o‘zgarmaydi — faqat suratlarni qo‘sh: 2 + 3 = 5.", key: "demo" } as Problem;

export default function QuizPage({ params }: { params: Promise<{ skillId: string }> }) {
  const { skillId } = use(params);
  const skill = getSkill(skillId);
  const router = useRouter();
  const { user, load } = useMe();
  const tutor = v4Tutor(user?.characterId);

  const [mode, setMode] = useState<"quiz" | "review">("quiz");
  const [fromLesson, setFromLesson] = useState(false);
  const total = mode === "review" ? REVIEW_LEN : QUIZ_LEN;
  const [p, setP] = useState<Problem | null>(null);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [tries, setTries] = useState(0);
  const [value, setValue] = useState("");
  const [wrongs, setWrongs] = useState<string[]>([]);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [xp, setXp] = useState(0);
  const [gain, setGain] = useState(0); // XP of the last right answer
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState<string | null>(null); // the right answer just given
  const [revealed, setRevealed] = useState(false); // 2nd miss: the answer is shown
  const [hintOpen, setHintOpen] = useState(false); // 1st miss: the hint sheet
  const [leaving, setLeaving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [next, setNext] = useState<string | null | undefined>(undefined);
  const [end, setEnd] = useState<End>("done");
  // the end of the run, from the server (src/lib/progress): today's XP vs goal, the streak, a new badge, "all done"
  const [goalInfo, setGoalInfo] = useState({ xp: 0, goal: 20, minutes: 0, reached: false });
  const [streakInfo, setStreakInfo] = useState<{ current: number; best: number; week: boolean[]; show: boolean }>({ current: 0, best: 0, week: [false, false, false, false, false, false, false], show: false });
  const [badge, setBadge] = useState<BadgeId | null>(null);
  const [planDone, setPlanDone] = useState(false);
  const goalJust = useRef(false); // an answer of this run crossed today's goal
  const streakExt = useRef(false); // an answer of this run was the first activity of the day (streak +1)
  const doneAtStart = useRef<boolean | null>(null); // today already counted for the streak when the run began (null = unknown)
  const [demo, setDemo] = useState<Demo | null>(null);
  const startedAt = useRef(0);
  const runStart = useRef(0);
  const fetchCtl = useRef<AbortController | null>(null);
  const done = results.length >= total;

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setMode(q.get("mode") === "review" ? "review" : "quiz");
    setFromLesson(q.get("from") === "lesson");
    const d = q.get("demo") as Demo | null;
    if (d && process.env.NODE_ENV !== "production") setDemo(d);
    runStart.current = Date.now();
    void getProgress().then((s) => (doneAtStart.current = s ? s.streak.doneToday : null));
  }, []);

  const fetchProblem = useCallback(async () => {
    setTries(0);
    setValue("");
    setWrongs([]);
    setShake(false);
    setRevealed(false);
    setHintOpen(false);
    setFlash(null);
    setP(null);
    const review = new URLSearchParams(window.location.search).get("mode") === "review";
    fetchCtl.current?.abort();
    const ctl = new AbortController();
    fetchCtl.current = ctl;
    try {
      const r = await fetch(`/api/practice?skillId=${encodeURIComponent(skillId)}${review ? "&review=1" : ""}`, { cache: "no-store", signal: ctl.signal });
      if (!r.ok) return;
      const j = (await r.json()) as { problem: Problem };
      if (ctl.signal.aborted) return;
      setP(j.problem);
      startedAt.current = Date.now();
    } catch {
      /* aborted or offline */
    }
  }, [skillId]);

  useEffect(() => {
    void load();
    if (new URLSearchParams(window.location.search).get("demo") && process.env.NODE_ENV !== "production") return;
    void fetchProblem();
    return () => fetchCtl.current?.abort();
  }, [load, fetchProblem]);

  // demo states for the mockup screenshots (dev builds only)
  useEffect(() => {
    if (!demo) return;
    setP(DEMO_P);
    if (demo === "sel" || demo === "exit") setValue("5/7");
    if (demo === "exit") setLeaving(true);
    if (demo === "right") {
      setValue("5/7");
      setFlash("5/7");
      setCombo(3);
      setGain(10);
      setResults(["first", "first"]);
    }
    if (demo === "wrong") {
      setWrongs(["2/7"]);
      setTries(2);
      setRevealed(true);
      setResults(["first", "first", "first"]);
    }
    if (demo === "done" || demo === "goal" || demo === "streak") {
      setResults(["first", "first", "first", "retry", "first"]);
      setXp(40);
      if (demo !== "goal") setNext(null);
      setEnd(demo);
      setGoalInfo({ xp: 20, goal: 20, minutes: 11, reached: true });
      if (demo === "goal") {
        setBadge("scholar");
        setNext("frac-add-unlike");
      }
      setStreakInfo({ current: 6, best: 9, week: [true, true, true, true, true, true, false], show: true });
      runStart.current = Date.now() - 342_000;
    }
  }, [demo]);

  // the run ended: book the time, read today's progress (offline → what the answers said), work out the next lesson
  useEffect(() => {
    if (!done || demo) return;
    void (async () => {
      await addTime(Date.now() - runStart.current, `practice:${skillId}:${runStart.current}`);
      const s = await getProgress();
      if (s) {
        setGoalInfo({ xp: s.today.xp, goal: s.today.goal.xp, minutes: s.today.minutes, reached: goalJust.current || (s.today.goalDone && !s.today.goalShown) });
        // the Streak screen: this run made today a streak day (it wasn't one when the run began)
        const startedToday = streakExt.current || doneAtStart.current === false;
        setStreakInfo({ current: s.streak.current, best: s.streak.best, week: s.streak.week, show: startedToday && s.streak.doneToday && s.streak.current > 0 });
        setBadge(s.newBadges[0] ?? null);
        setPlanDone(s.today.planDone);
      } else {
        setGoalInfo((g) => ({ ...g, reached: goalJust.current }));
        setStreakInfo((v) => ({ ...v, show: false }));
      }
      await load(true);
      const rm = useMe.getState().roadmap;
      setNext(rm ? nextLesson(rm, skillId) : null);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const record = (r: QuizResult) => {
    setResults((x) => [...x, r]);
    if (results.length + 1 < total) void fetchProblem();
  };

  const submit = async (given: string) => {
    if (!p || busy || flash !== null || revealed || demo) return;
    setBusy(true);
    try {
      const r = await fetch("/api/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // attemptId: a double tap is recorded once; question: a miss reaches the review queue (src/lib/progress)
        body: JSON.stringify({ skillId: p.skillId ?? skillId, expect: p.expect, given, question: p.q, source: "practice", firstTry: tries === 0, hintUsed: tries > 0, msTaken: Date.now() - startedAt.current, attemptId: crypto.randomUUID() }),
      });
      const j = (await r.json()) as { correct: boolean; xp: number; unreadable?: boolean; progress?: ActivityOutcome | null };
      if (j.unreadable) return;
      if (j.progress?.goalJustDone) goalJust.current = true;
      if (j.progress?.streakExtended) streakExt.current = true;
      if (j.progress) setGoalInfo((g) => ({ ...g, xp: j.progress!.todayXp, goal: j.progress!.goalXp }));
      setXp((x) => x + (j.xp ?? 0));
      if (j.correct) {
        setGain(j.xp ?? 0);
        setFlash(given);
        setHintOpen(false);
        const c = tries === 0 ? combo + 1 : 0;
        setCombo(c);
      } else {
        setWrongs((w) => (w.includes(given) ? w : [...w, given]));
        setCombo(0);
        setShake(true);
        if (tries + 1 >= 2) {
          setRevealed(true);
          setHintOpen(false);
        } else setHintOpen(true);
        setTries((x) => x + 1);
        if (p.expect.kind === "choice") setValue("");
      }
    } finally {
      setBusy(false);
    }
  };

  const onChange = (v: string) => {
    setValue(v);
    setShake(false);
    setHintOpen(false);
  };

  const toLesson = (explain: boolean) => {
    try {
      if (explain) sessionStorage.setItem(`to2:lesson-at:${skillId}`, "explain");
    } catch {
      /* the lesson then just offers its normal start */
    }
    if (fromLesson && window.history.length > 1) router.back();
    else router.replace(`/lesson/${skillId}`);
  };
  /** leave the practice: back to the lesson, else to the previous screen (the unit path…) by replace, else Dunyo */
  const leave = () => {
    if (fromLesson) return toLesson(false);
    const back = previousPath();
    router.replace(back && !back.startsWith("/practice") ? back : "/home");
  };
  const finish = () => router.replace(next ? `/lesson/${next}` : planDone ? "/all-done" : "/home");
  /** after Done: the goal screen (when today's goal was just reached), then the streak (when this run started today's
   *  streak day), then finish. The server remembers both, so each shows once a day. */
  const after = (from: End) => {
    if (from === "done" && goalInfo.reached) {
      void markGoalShown();
      if (badge) void markBadgesSeen([badge]);
      return setEnd("goal");
    }
    if (from !== "streak" && streakInfo.show) return setEnd("streak");
    finish();
  };
  const restart = (m: "quiz" | "review") => {
    setResults([]);
    setXp(0);
    setCombo(0);
    setNext(undefined);
    setEnd("done");
    setMode(m);
    runStart.current = Date.now();
    router.replace(`/practice/${skillId}?${m === "review" ? "mode=review&" : ""}${fromLesson ? "from=lesson" : ""}`);
    void fetchProblem();
  };
  const closeLeave = useCallback(() => setLeaving(false), []);

  if (!skill) return null;
  const score = quizScore(results);
  const pct = Math.round(score * 100);

  // ── the end ──
  if (done && quizPassed(results) && next !== undefined) {
    if (end === "goal") {
      return (
        <GoalDoneScreen
          tutorId={tutor}
          xp={goalInfo.xp}
          goal={goalInfo.goal}
          minutes={goalInfo.minutes}
          badge={badge ? sx.ach.items[badge] : null}
          next={{ label: sx.practice.next, onClick: () => after("goal"), testId: "goal-next" }}
          more={next ? { label: sx.goal.oneMore, onClick: () => router.replace(`/lesson/${next}`) } : undefined}
        />
      );
    }
    if (end === "streak")
      return (
        <StreakScreen
          streak={streakInfo.current}
          best={streakInfo.best}
          week={streakInfo.week}
          next={{ label: sx.practice.next, onClick: () => after("streak"), testId: "streak-next" }}
          remind={{ label: sx.streak.remind, onClick: () => router.push("/settings") }}
        />
      );
    return (
      <DoneScreen
        tutorId={tutor}
        skill={skill.title_uz}
        xp={xp}
        accuracy={pct}
        ms={Date.now() - runStart.current}
        next={{ label: mode === "review" ? t.quiz.title : sx.practice.next, onClick: () => (mode === "review" ? restart("quiz") : after("done")), testId: "done-next" }}
      />
    );
  }
  if (done && !quizPassed(results)) return <FailScreen tutorId={tutor} pct={pct} toLesson={() => toLesson(true)} review={() => restart("review")} />;

  const qNo = Math.min(results.length + 1, total);
  const answered = flash !== null || revealed;
  const am = p ? answerMode(p.expect) : null;
  const filled = am === "tiles" ? !!value : am === "keypad" ? canSubmit(value) : !!value.trim();
  const locked = busy || answered;
  const isSum = !!p && p.q.length <= 30 && !/[A-Za-zʻ'’‘]{4,}/.test(p.q);
  const typed = am === "keypad" || am === "text";
  const squash = (s: string) => s.replace(/\s+/g, "");
  const inPrompt = !!p?.expect.prompt && squash(p.expect.prompt) === squash(p.q);
  const praise = sx.practice.praise[(results.length + (p?.key.length ?? 0)) % sx.practice.praise.length];
  const reportTarget = p ? { kind: "practice" as const, skillId: p.skillId ?? skillId, segmentId: p.key, source: "practice", question: p.q, answer: p.hint } : null;

  const footer = !p ? null : flash !== null ? (
    <FeedbackSheet
      kind="right"
      title={praise}
      detail={combo >= 2 ? sx.practice.combo(combo, gain) : sx.practice.plusXp(gain)}
      onReport={() => setReporting(true)}
      action={{ label: sx.practice.next, onClick: () => record(tries === 0 ? "first" : "retry") }}
    />
  ) : revealed ? (
    <FeedbackSheet
      kind="wrong"
      avatar={<img src={tutorArt(tutor, "idle_face")} alt="" width={44} height={44} className="h-11 w-11 object-cover" />}
      title={sx.practice.rightAnswer(uzDecimal(p.expect.answer))}
      detail={
        <>
          {p.hint} {sx.practice.again}
        </>
      }
      onReport={() => setReporting(true)}
      action={{ label: sx.practice.gotIt, onClick: () => record("skipped") }}
    />
  ) : hintOpen ? (
    <FeedbackSheet kind="hint" title={t.lesson.tryAgain} detail={<>{t.lesson.hint}: {p.hint}</>} onReport={() => setReporting(true)} action={{ label: t.quiz.retry, onClick: () => setHintOpen(false) }} />
  ) : (
    <footer className="v4s-foot">
      <MainButton type="submit" form="quiz-form" disabled={locked || !filled}>
        {sx.practice.check}
      </MainButton>
    </footer>
  );

  return (
    <main className="v4s-screen mx-auto w-full max-w-2xl" data-testid="practice">
      <LessonHeader value={((results.length + (answered ? 1 : 0)) / total) * 100} label={t.quiz.progress(qNo, total)} onExit={() => setLeaving(true)} exitLabel={t.quiz.close} combo={combo} />

      <form
        id="quiz-form"
        className="v4s-body flex flex-col gap-3 md:justify-center"
        data-answer-mode={am ?? ""}
        onSubmit={(e) => {
          e.preventDefault();
          if (filled && !locked) void submit(value.trim());
        }}
      >
        {/* the eyebrow + a visible "1/N" counter (B P2-7: the diagnostic has one, practice did not) */}
        <div className="flex items-center justify-between gap-3">
          <Eyebrow tone="purple">{mode === "review" ? sx.review.title : sx.practice.eyebrow}</Eyebrow>
          <span className="rounded-pill bg-ground-2 px-2.5 py-0.5 text-[13px] font-black text-ink-2 tabular-nums" data-testid="quiz-progress">
            {qNo}/{total}
          </span>
        </div>
        <h1 className={inPrompt ? "sr-only" : `m-0 ${isSum ? "text-[26px]" : "text-[20px] leading-snug"} font-black text-ink`} data-testid="quiz-question" data-key={p?.key ?? ""}>
          {p ? uzDecimal(p.q) : t.common.loading}
        </h1>
        {!(typed && tries > 0) && hasPicture(p?.skillId ?? skillId, getSkill(p?.skillId ?? skillId)?.section ?? skill.section, p?.q ?? "") && (
          <div className="v4s-card overflow-hidden p-1.5 shadow-none!">
            <PracticePicture skillId={p?.skillId ?? skillId} section={getSkill(p?.skillId ?? skillId)?.section ?? skill.section} q={p?.q ?? ""} compact />
          </div>
        )}
        {p && (
          <PracticeAnswer key={p.key} expect={p.expect} value={value} onChange={onChange} wrongs={wrongs} right={flash ?? (revealed ? p.expect.answer : null)} locked={locked} shake={shake} onEnter={() => filled && !locked && void submit(value)} />
        )}
        {p && !answered && <QuizA11y questionKey={p.key} question={p.q} choices={p.expect.kind === "choice" ? p.expect.choices : undefined} voice={tutor} busy={busy} onAnswer={(v) => void submit(v)} />}
        {revealed && (
          <GhostButton tone="text" className="mx-auto" onClick={() => toLesson(true)}>
            {t.quiz.reviewLesson}
          </GhostButton>
        )}
      </form>

      <div className="sticky bottom-0 z-10">{footer}</div>

      {/* Exit: the tutor asks; staying keeps everything (no question is fetched behind the sheet) */}
      <BottomSheet
        open={leaving}
        onClose={closeLeave}
        title={sx.practice.exitTitle}
        description={sx.practice.exitText}
        closeButton={false}
        hero={<img src={tutorArt(tutor, "idle_face")} alt="" width={80} height={80} className="v4-avatar" style={{ width: 80, height: 80 }} />}
        footer={
          <>
            <MainButton tone="blue" onClick={closeLeave}>
              {sx.practice.stay}
            </MainButton>
            <GhostButton tone="text" block onClick={leave} className="text-subj-english-ink!">
              {sx.practice.leave}
            </GhostButton>
          </>
        }
      />
      <ReportSheet open={reporting} onClose={() => setReporting(false)} target={reportTarget} />
    </main>
  );
}
