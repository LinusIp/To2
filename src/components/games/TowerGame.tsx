"use client";
// Blok minorasi (3D). A real three.js building site (tower3d/: rounded tiles, the climbing crane, rounded
// blocks, the goal line at 10 floors, soft sky; the tutor standing beside the tower). Gameplay is unchanged:
// 10 four-choice questions from the course bank, server-checked answers, mastery (capped), XP.
//   right → the hanging block is lowered onto the tower, lands with a bounce, the tower wobbles, the tutor
//           cheers, +XP flies to the counter; combos (×2/×3) are taller blocks with the label on the face
//   wrong → the block tips off the side and falls; the tutor points and the hint shows in a bubble; the hint is
//           voiced only if /api/tts?check=1 says the line is already cached (0 credits); the same question stays
//   goal  → confetti, the tutor waves, the end card
// One progress place: "7 / 10" (floors toward the goal line; it stops at "10 / 10" once the goal is reached). The topic's name is on the chalk heading. The
// question and the four numbered answer buttons are real DOM (screen readers, keys 1–4, voice "javob n").
// Calm mode / reduced motion: no swing, wobble or falling — blocks just appear.
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, Choices, EndCard, Bubble, GameHead, GameSheet } from "@/components/games/GameKit";
import { g4 } from "@/lib/games/strings.uz";
import { useRound } from "@/components/games/useRound";
import { fetchQuestions, reportQuestion, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { TOWER_QUESTIONS, comboMultiplier, towerAnswer, towerStart, type TowerState } from "@/lib/games/scoring";
import { addTime, noteTower } from "@/lib/progress/client";
import { play } from "@/lib/games/sfx";
import { playCachedLine, stopCachedLine } from "@/lib/games/cachedLine";
import type { GameQuestion } from "@/lib/games/questions";
import { getSkill } from "@/data/skills";
import { BulbIcon, FlameLineIcon } from "@/components/games/icons";
import { GOAL_FLOORS } from "./tower3d/layout";
import type { Tower3DHandle } from "./tower3d/Tower3D";

const Tower3D = lazy(() => import("./tower3d/Tower3D"));

/** the type steps a question may use, biggest first (design tokens, docs/interfaces.md) */
const FIT = ["t-display", "t-h1", "t-h2", "t-h3"] as const;
/**
 * The question in the biggest type step that keeps it to 2 lines (so long questions never push the answer tiles down).
 * Measured, not guessed: it also follows the inclusive text scale and the screen width. The smallest step may wrap
 * further rather than hide any of the question.
 */
function FitQuestion({ text }: { text: string }) {
  const el = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useLayoutEffect(() => {
    const d = el.current;
    if (!d || step >= FIT.length - 1) return;
    const lh = parseFloat(getComputedStyle(d).lineHeight) || 1;
    if (Math.round(d.scrollHeight / lh) > 2) setStep(step + 1);
  }, [step, text]);
  useEffect(() => {
    const d = el.current;
    if (!d || typeof ResizeObserver === "undefined") return;
    let w = d.clientWidth;
    const ro = new ResizeObserver(() => {
      if (Math.abs(d.clientWidth - w) < 1) return;
      w = d.clientWidth;
      setStep(0); // re-fit from the biggest step
    });
    ro.observe(d);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={el} className={`mt-1 text-ink ${FIT[step]}`} data-testid="game-question" data-fit={FIT[step]}>
      {text}
    </div>
  );
}

export default function TowerGame({ settings }: { settings?: GameSettings }) {
  const { calm } = useGameSettings(settings); // a11y-hook
  const { skills, characterId } = useRound();
  const [qs, setQs] = useState<GameQuestion[] | null>(null);
  const [err, setErr] = useState(false);
  const [s, setS] = useState<TowerState>(towerStart);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrongs, setWrongs] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(0);
  const [bubble, setBubble] = useState<string>(t.games.tower.go);
  const [announce, setAnnounce] = useState("");
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number; from?: { x: number; y: number } } | null>(null);
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);
  const [goalHit, setGoalHit] = useState(false);
  const started = useRef(0);
  /** when this round began (progress-v4 addTime) */
  const startedAt = useRef(Date.now());
  const site = useRef<Tower3DHandle>(null);
  const pill = useRef<HTMLSpanElement>(null);

  const start = useCallback(async () => {
    if (!skills) return;
    startedAt.current = Date.now();
    setQs(null);
    setErr(false);
    setS(towerStart());
    setShown(0);
    setPicked(null);
    setWrongs([]);
    setBusy(false);
    setBubble(t.games.tower.go);
    setXp(0);
    setEnd(null);
    setGoalHit(false);
    site.current?.setBlocks([]);
    try {
      const q = await fetchQuestions("tower", skills);
      setQs(q);
      started.current = Date.now();
      if (q[0]) setAnnounce(`${t.games.question(1, q.length)}. ${q[0].q}`);
    } catch {
      setErr(true);
    }
  }, [skills]);

  useEffect(() => {
    void start();
  }, [start]);
  useEffect(() => stopCachedLine, []);

  const total = qs ? Math.min(TOWER_QUESTIONS, qs.length) : TOWER_QUESTIONS;
  const q = qs?.[shown];

  const next = useCallback(
    (ns: TowerState) => {
      if (ns.done) return;
      setPicked(null);
      setWrongs([]);
      setShown(ns.index);
      started.current = Date.now();
      const nq = qs?.[ns.index];
      if (nq) setAnnounce(`${t.games.question(ns.index + 1, total)}. ${nq.q}`);
    },
    [qs, total],
  );

  const finish = useCallback(
    (ns: TowerState) => {
      play("win", { soft: calm });
      site.current?.hang(false);
      site.current?.showAll();
      site.current?.celebrate();
      site.current?.wave();
      void saveBest("tower", ns.height).then(setEnd);
      void noteTower(ns.height); // progress-v4: may unlock "Quruvchi"
      void addTime(Date.now() - startedAt.current, `tower:${startedAt.current}`);
    },
    [calm],
  );

  const pick = useCallback(
    (i: number) => {
      if (!q || s.done || busy || i < 0 || i >= q.choices.length) return;
      if (picked === q.correct || wrongs.includes(i)) return;
      const right = i === q.correct;
      setPicked(i);
      setBusy(true);
      play("tap", { soft: calm });
      if (right) {
        const ns = towerAnswer(s, true, total);
        const m = comboMultiplier(ns.streak);
        setBubble(m > 1 ? t.games.combo(m) : t.games.tower.oneMore);
        setAnnounce(`${t.games.right} ${t.games.tower.placed(m)} ${t.games.tower.progress(ns.height, GOAL_FLOORS)}`);
        const sent = reportQuestion("tower", q, q.choices[i], Date.now() - started.current);
        void (site.current?.land(m) ?? Promise.resolve()).then(() => {
          setS(ns);
          setBusy(false);
          play(m > 1 ? "combo" : "place", { soft: calm });
          site.current?.cheer();
          void sent.then((r) => {
            if (!r) return;
            setXp((x) => x + r.xp);
            setFly({ key: Date.now(), amount: r.xp, from: site.current?.topOnScreen() ?? undefined });
          });
          if (ns.height >= GOAL_FLOORS && !goalHit) {
            setGoalHit(true);
            setBubble(t.games.tower.goalReached);
            site.current?.celebrate();
            site.current?.wave();
          }
          if (ns.done) finish(ns);
          else {
            site.current?.hang(true);
            setTimeout(() => next(ns), calm ? 350 : 600);
          }
        });
      } else {
        setS((x) => ({ ...x, streak: 0 }));
        setWrongs((w) => [...w, i]);
        setBubble(q.hint);
        play("wrong", { soft: true });
        setTimeout(() => play("fall", { soft: calm }), calm ? 0 : 400);
        site.current?.point();
        void playCachedLine(q.hint, characterId);
        setAnnounce(`${t.games.tower.fell} ${q.hint}`);
        void (site.current?.fall() ?? Promise.resolve()).then(() => setBusy(false));
      }
    },
    [q, s, busy, picked, wrongs, total, calm, next, finish, goalHit, characterId],
  );

  // the topic on the chalk heading: the current question's skill (never "your path's topics")
  const topic = getSkill(q?.skillId ?? skills?.[0] ?? "")?.title_uz ?? t.games.tower.name;
  const placed = picked != null && q && picked === q.correct;

  return (
    <GameFrame v2 title={t.games.tower.name} calm={calm} announce={announce} testId="game-tower" xpFly={fly} xpTo={pill}>
      <div className="relative h-[52dvh] min-h-[340px] flex-none overflow-hidden bg-blue-100" data-testid="tower-site">
        <Suspense fallback={<img src="/art/game-blok-minorasi.webp" alt="" width={600} height={600} className="absolute inset-x-0 top-[8%] mx-auto h-[84%] w-auto object-contain" />}>
          {/* the tutor's bubble sits above the tutor's head (Tower3D follows the camera) */}
          <Tower3D
            ref={site}
            characterId={characterId}
            calm={calm}
            blocks={s.blocks}
            bubble={
              bubble && !s.done ? (
                <Bubble className="relative! inset-auto! max-w-none!" tail="left" testId="tower-bubble">
                  {bubble}
                </Bubble>
              ) : null
            }
          />
        </Suspense>
        {/* v4 chrome: ✕ + the progress bar toward the goal line (+ the combo flame) */}
        <GameHead className="absolute! inset-x-0 top-0" value={(Math.min(s.height, GOAL_FLOORS) / GOAL_FLOORS) * 100} label={t.games.tower.progress(s.height, GOAL_FLOORS)} combo={s.streak} />
        {/* the topic, chalked on a little board */}
        <div className="chalk-sign absolute top-[68px] left-1/2 z-[3] max-w-[80%] -translate-x-1/2 truncate px-3 py-1 text-center font-chalk text-h3 leading-tight" data-testid="tower-topic">
          {topic}
        </div>
      </div>

      <GameSheet>
        {/* the eyebrow row: "n / 10 QAVAT" (the +XP lands here) and the streak. Info only: the short visible text is
            aria-hidden, a full sentence is there for screen readers */}
        <div className="flex items-center justify-between gap-2">
          <span ref={pill} className="v2-label text-brand!" data-testid="tower-height" data-floors={s.height}>
            <span aria-hidden>
              <span data-testid="tower-height-n">
                {Math.min(s.height, GOAL_FLOORS)} / {GOAL_FLOORS}
              </span>{" "}
              {g4.kit.floors}
            </span>
            <span className="sr-only">{s.height >= GOAL_FLOORS ? `${t.games.tower.goalReached} ${t.games.tower.floors(s.height)}` : t.games.tower.progress(s.height, GOAL_FLOORS)}</span>
          </span>
          <span className="flex items-center gap-1 font-black text-streak-ink" data-testid="tower-streak">
            <FlameLineIcon size={18} aria-hidden />
            <span aria-hidden>×{s.streak}</span>
            <span className="sr-only">{t.games.tower.streak(s.streak)}</span>
          </span>
        </div>
        {err && (
          <div className="v2-hint soft" role="alert">
            {t.common.error}
            <button type="button" className="v2-main mt-3" onClick={() => void start()}>
              {t.common.retry}
            </button>
          </div>
        )}
        {!s.done && !err && (
          <>
            <FitQuestion key={q?.id ?? "none"} text={q ? q.q : qs && !qs.length ? t.games.noQuestions : t.games.loading} />
            {q && (
              <div className="mt-4">
                <Choices variant="v2blocks" numbered cols={2} question={q.q} choices={q.choices} onPick={pick} disabled={!!placed || busy} picked={picked} correct={placed ? q.correct : null} />
              </div>
            )}
            <div className={`v2-hint mt-4 ${wrongs.length ? "soft" : "bg-transparent px-0 text-mut"}`} role={wrongs.length ? "status" : undefined}>
              <BulbIcon size={20} className="mt-0.5 flex-none" />
              <span>{wrongs.length && q ? `${t.games.tower.fell} ${q.hint}` : t.games.tower.retryTip}</span>
            </div>
          </>
        )}
        {s.done && (
          <EndCard
            hideTutor
            title={s.height >= GOAL_FLOORS ? t.games.tower.goalReached : t.success.title}
            line={t.games.tower.done(s.height)}
            best={end?.best ?? s.height}
            record={!!end?.record}
            xp={xp}
            characterId={characterId}
            calm={calm}
            onAgain={() => void start()}
          />
        )}
      </GameSheet>
    </GameFrame>
  );
}
