"use client";
// Practice quiz after a lesson (docs/mockups/v2/6-mashq.png): QUIZ_LEN generated problems, checked on the server
// (mathjs), XP + mastery per answer, then a score. Look: ✕ + progress bar + "3/5", the flat picture, "HISOBLA" + the
// question, then the answer area (src/components/practice/PracticeAnswer: 2×2 ChoiceTiles when the problem has choices,
// else the big NumberKeypad), the feedback Hint and the screen's ONE MainButton (Tekshir → Davom etish).
// No dead ends (REPORT.md "Lesson ↔ quiz flow"):
//   • a miss → a friendly hint (never red); after 2 misses → "Ko‘rsatib ber" (shows the answer, then "Keyingi savol")
//     and "Darsni qayta ko'rish"
//   • score < 60 % → the tutor encourages: back to the lesson's explanation, or a quick easier review
//   • ✕ always works (confirm sheet → lesson or roadmap); browser back = plain history (no traps, no loops)
//   • pass → "Keyingi dars" = next open lesson (src/lib/learning/access.ts), else the roadmap
// ?mode=review = the quick review (REVIEW_LEN easier questions from the prerequisites);
// ?from=lesson = we came from the lesson page, so "back to the lesson" is a history step (no duplicates).
import { uzDecimal } from "@/lib/format/uzNum";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import SuccessScreen from "@/components/ui/SuccessScreen";
import TutorPortrait from "@/components/characters/TutorPortrait";
import PracticePicture from "@/components/practice/PracticePicture";
import PracticeAnswer, { answerMode } from "@/components/practice/PracticeAnswer";
import { canSubmit } from "@/components/practice/keypad";
import { createAdvanceTimer } from "@/components/practice/advanceTimer";
import QuizA11y from "@/components/a11y/QuizA11y";
import ReportButton from "@/components/report/ReportButton"; // report-hook (P6)
import { GhostButton, MainButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ExitButton } from "@/components/ui/ExitButton";
import { Hint } from "@/components/ui/Hint";
import { ProgressBar } from "@/components/ui/Progress";
import { BottomSheet } from "@/components/ui/Sheet";
import { ArrowIcon, CheckIcon } from "@/components/ui/icons";
import { getSkill } from "@/data/skills";
import { getCharacter } from "@/config/characters";
import { useMe } from "@/lib/client/me";
import { OFFER_LESSON_AFTER, QUIZ_LEN, REVIEW_LEN, nextLesson, quizPassed, quizScore, type QuizResult } from "@/lib/learning/access";
import type { Problem } from "@/data/problems";

/** how long "Barakalla!" stays before the next question comes by itself ("Davom etish" is sooner) */
const RIGHT_MS = 1200;

export default function QuizPage({ params }: { params: Promise<{ skillId: string }> }) {
  const { skillId } = use(params);
  const skill = getSkill(skillId);
  const router = useRouter();
  const { user, load } = useMe();
  const ch = getCharacter(user?.characterId);

  const [mode, setMode] = useState<"quiz" | "review">("quiz");
  const [fromLesson, setFromLesson] = useState(false);
  const total = mode === "review" ? REVIEW_LEN : QUIZ_LEN;
  const [p, setP] = useState<Problem | null>(null);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [tries, setTries] = useState(0);
  const [value, setValue] = useState(""); // keypad text or the selected choice
  const [wrongs, setWrongs] = useState<string[]>([]); // answers given wrong for this question
  const [shake, setShake] = useState(false); // last check was wrong, nothing changed since
  const [busy, setBusy] = useState(false);
  const [xp, setXp] = useState(0);
  const [flash, setFlash] = useState<string | null>(null); // the right answer just given ("Barakalla!" moment)
  const [revealed, setRevealed] = useState(false); // "Ko‘rsatib ber" was used
  const [leaving, setLeaving] = useState(false);
  const [next, setNext] = useState<string | null | undefined>(undefined);
  const startedAt = useRef(0);
  // the "Barakalla!" auto-advance: paused while the ✕ sheet is open, cancelled on unmount (advanceTimer.ts)
  const timer = useRef(createAdvanceTimer()).current;
  // the in-flight /api/practice request: aborted when a newer one starts or the page unmounts
  const fetchCtl = useRef<AbortController | null>(null);
  const done = results.length >= total;

  // read ?mode / ?from once (client only)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setMode(q.get("mode") === "review" ? "review" : "quiz");
    setFromLesson(q.get("from") === "lesson");
  }, []);

  const fetchProblem = useCallback(async () => {
    setTries(0);
    setValue("");
    setWrongs([]);
    setShake(false);
    setRevealed(false);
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
      /* aborted (a newer question or the page left) or offline: nothing to show */
    }
  }, [skillId]);

  useEffect(() => {
    void load();
    void fetchProblem();
    return () => {
      timer.cancel();
      fetchCtl.current?.abort();
    };
  }, [load, fetchProblem, timer]);

  // the ✕ sheet holds the quiz still: no next question behind it; "Testni davom ettirish" continues the countdown
  const leavingRef = useRef(false);
  useEffect(() => {
    leavingRef.current = leaving;
    if (leaving) timer.pause();
    else timer.resume();
  }, [leaving, timer]);

  // when the quiz ends: refresh mastery/roadmap, then work out the next lesson
  useEffect(() => {
    if (!done) return;
    void load(true).then(() => {
      const rm = useMe.getState().roadmap;
      setNext(rm ? nextLesson(rm, skillId) : null);
    });
  }, [done, load, skillId]);

  const record = (r: QuizResult) => {
    setResults((x) => [...x, r]);
    if (results.length + 1 < total) void fetchProblem();
  };

  const submit = async (given: string) => {
    if (!p || busy || flash !== null || revealed) return;
    setBusy(true);
    try {
      const r = await fetch("/api/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ skillId: p.skillId ?? skillId, expect: p.expect, given, question: p.q, source: "practice", firstTry: tries === 0, hintUsed: tries > 0, msTaken: Date.now() - startedAt.current }),
      });
      const j = (await r.json()) as { correct: boolean; xp: number; unreadable?: boolean };
      if (j.unreadable) return;
      setXp((x) => x + (j.xp ?? 0));
      if (j.correct) {
        // "Barakalla!" for a moment, then the next question (or sooner with "Davom etish")
        setFlash(given);
        const res = tries === 0 ? "first" : "retry";
        timer.start(RIGHT_MS, () => {
          setFlash(null);
          record(res);
        });
        if (leavingRef.current) timer.pause(); // the learner tapped ✕ while we were checking
      } else {
        setWrongs((w) => (w.includes(given) ? w : [...w, given]));
        setTries((x) => x + 1);
        setShake(true);
        // a wrong tile is marked (tan); the learner picks again. The keypad keeps the text to fix it.
        if (p.expect.kind === "choice") setValue("");
      }
    } finally {
      setBusy(false);
    }
  };

  const onChange = (v: string) => {
    setValue(v);
    setShake(false);
  };

  /** Back to the lesson. `explain` = start at the explanation step. History step if we came from it. */
  const toLesson = (explain: boolean) => {
    try {
      if (explain) sessionStorage.setItem(`to2:lesson-at:${skillId}`, "explain");
    } catch {
      /* the lesson then just offers its normal start */
    }
    if (fromLesson && window.history.length > 1) router.back();
    else router.replace(`/lesson/${skillId}`);
  };
  const toMap = () => router.replace("/roadmap");
  const restart = (m: "quiz" | "review") => {
    setResults([]);
    setXp(0);
    setNext(undefined);
    setMode(m);
    router.replace(`/practice/${skillId}?${m === "review" ? "mode=review&" : ""}${fromLesson ? "from=lesson" : ""}`);
    void fetchProblem();
  };
  const closeLeave = useCallback(() => setLeaving(false), []);

  if (!skill) return null;
  const score = quizScore(results);
  const pct = Math.round(score * 100);
  const qNo = Math.min(results.length + 1, total);
  const answered = flash !== null || revealed; // this question is finished (bar moves on, like the mockup's 3/5)

  const am = p ? answerMode(p.expect) : null;
  const filled = am === "tiles" ? !!value : am === "keypad" ? canSubmit(value) : !!value.trim();
  const locked = busy || answered;
  // a short sum ("2/7 + 3/7 = ?", "7x = 77. x = ?") is shown big; a word problem as a sentence
  const isSum = !!p && p.q.length <= 30 && !/[A-Za-zʻ'’]{4,}/.test(p.q);
  const typed = am === "keypad" || am === "text";
  // "1/3 = ?/6": the keypad's prompt row already shows the whole question (with the box for "?"), so it is said once
  const squash = (s: string) => s.replace(/\s+/g, "");
  const inPrompt = !!p?.expect.prompt && squash(p.expect.prompt) === squash(p.q);

  const feedback = !p ? null : flash !== null ? (
    <Hint tone="tip" live icon={<CheckIcon size={20} />}>
      {t.lesson.correct}
    </Hint>
  ) : revealed ? (
    <Hint tone="tip" live icon={<CheckIcon size={20} />}>
      <b className="font-black">{ui.practice.rightAnswer(uzDecimal(p.expect.answer))}</b> · {p.hint}
    </Hint>
  ) : tries > 0 ? (
    <Hint tone="soft" live>
      <b className="font-black">{t.lesson.hint}:</b> {p.hint}
    </Hint>
  ) : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col bg-paper px-gutter pt-4 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))]">
      <div className="flex h-13 items-center gap-3.5">
        <ExitButton label={t.quiz.close} onClick={() => (done ? toMap() : setLeaving(true))} className="flex-none" testId="quiz-close" />
        <ProgressBar value={results.length + (answered ? 1 : 0)} max={total} label={t.quiz.progress(qNo, total)} className="flex-1" />
        <div className="text-pill font-black whitespace-nowrap text-ink" data-testid="quiz-progress">
          {qNo}/{total}
        </div>
      </div>
      <div className="sr-only">
        {mode === "review" ? t.quiz.review : t.quiz.title} · {skill.title_uz}
      </div>

      {!done && (
        <form
          className="mt-3 flex flex-1 flex-col gap-stack"
          data-answer-mode={am ?? ""}
          onSubmit={(e) => {
            e.preventDefault();
            if (filled && !locked) void submit(value.trim());
          }}
        >
          {/* decorative: on keypad questions it makes room for the hint once there is one (the CTA stays on screen) */}
          {!(typed && tries > 0) && <PracticePicture skillId={p?.skillId ?? skillId} section={getSkill(p?.skillId ?? skillId)?.section ?? skill.section} q={p?.q ?? ""} compact={typed} />}
          <div className="mt-1 text-label font-black tracking-widest text-mut uppercase">{am === "tiles" ? t.quiz.eyebrowPick : t.quiz.eyebrowCalc}</div>
          <div className={inPrompt ? "sr-only" : isSum ? "t-display text-ink" : "text-h3 leading-snug font-extrabold text-ink"} data-testid="quiz-question" data-key={p?.key ?? ""}>
            {p ? uzDecimal(p.q) : t.common.loading}
          </div>

          {p && (
            <PracticeAnswer
              key={p.key}
              expect={p.expect}
              value={value}
              onChange={onChange}
              wrongs={wrongs}
              right={flash ?? (revealed ? p.expect.answer : null)}
              locked={locked}
              shake={shake}
              onEnter={() => filled && !locked && void submit(value)}
            />
          )}
          {p && !answered && <QuizA11y questionKey={p.key} question={p.q} choices={p.expect.kind === "choice" ? p.expect.choices : undefined} voice={ch.id} busy={busy} onAnswer={(v) => void submit(v)} />}

          {p && (
            <div className="mt-auto flex flex-col gap-stack pt-2">
              {feedback}
              {tries > 0 && flash === null && (
                // report-hook: "Xabar berish" (P6) — flag a bad hint
                <ReportButton key={p.key} target={{ kind: "practice", skillId: p.skillId, segmentId: p.key, source: "practice", question: p.q, answer: p.hint }} className="-mt-1 justify-end" />
              )}
              {tries >= OFFER_LESSON_AFTER && !answered && (
                <div className="grid grid-cols-2 gap-2">
                  <GhostButton block onClick={() => setRevealed(true)} data-testid="quiz-show-me">
                    {ui.practice.showMe}
                  </GhostButton>
                  <GhostButton block onClick={() => toLesson(true)}>
                    {t.quiz.reviewLesson}
                  </GhostButton>
                </div>
              )}
              {flash !== null ? (
                <MainButton icon={<ArrowIcon />} onClick={() => timer.fire()}>
                  {t.quiz.continueNow}
                </MainButton>
              ) : revealed ? (
                <MainButton icon={<ArrowIcon />} onClick={() => record("skipped")}>
                  {t.quiz.skip}
                </MainButton>
              ) : (
                <MainButton type="submit" disabled={locked || !filled}>
                  {t.lesson.check}
                </MainButton>
              )}
            </div>
          )}
        </form>
      )}

      {/* end: passed */}
      {done && quizPassed(results) && next !== undefined && (
        <SuccessScreen
          title={t.success.title}
          subtitle={t.quiz.passText(pct, xp)}
          characterId={ch.id}
          primary={
            mode === "review"
              ? { label: t.quiz.title, onClick: () => restart("quiz") }
              : next
                ? { label: t.quiz.nextLesson, onClick: () => router.replace(`/lesson/${next}`) }
                : { label: t.quiz.toMap, onClick: toMap }
          }
          secondary={next && mode !== "review" ? { label: t.quiz.toMap, onClick: toMap } : { label: t.quiz.backToLesson, onClick: () => toLesson(false) }}
        />
      )}

      {/* end: under 60 % → encourage, back to the explanation or a quick review */}
      {done && !quizPassed(results) && (
        <Card className="mt-4 flex flex-col items-center gap-stack p-5 text-center" role="status" data-testid="quiz-fail">
          <TutorPortrait id={ch.id} pose="point" frame="half" alt={ch.name} className="h-40 w-40" />
          <h2 className="t-h2 m-0">{t.quiz.failTitle}</h2>
          <p className="t-small m-0 text-mut">{t.quiz.failText(pct)}</p>
          <MainButton onClick={() => toLesson(true)}>{t.quiz.backToLesson}</MainButton>
          <GhostButton block onClick={() => restart("review")}>
            {t.quiz.review}
          </GhostButton>
        </Card>
      )}

      {/* ✕ confirmation: the shared bottom sheet (focus trap, Esc, backdrop), not a browser dialog */}
      <BottomSheet
        open={leaving}
        onClose={closeLeave}
        title={t.quiz.leaveTitle}
        description={t.quiz.leaveText}
        footer={
          <>
            <MainButton onClick={closeLeave}>{t.quiz.stay}</MainButton>
            <GhostButton block onClick={() => toLesson(false)}>
              {t.quiz.backToLesson}
            </GhostButton>
            <GhostButton block onClick={toMap}>
              {t.quiz.toMap}
            </GhostButton>
          </>
        }
      />
    </main>
  );
}
