"use client";
// Blok minorasi (mockup v2 #8): a navy panel with the painted crane site; the tutor stands full-body on
// the ground with a speech bubble; the pills show the tower height ("6-qavat") and the streak (flame).
// Below on paper: "QAYSI BLOK TO'G'RI?", the question, and four chunky coloured blocks. Tap a block →
// right: the crane drops it onto the tower (thud, +XP, combo ×2/×3 counts extra floors); not right: the
// block lands, wobbles and falls off — "qayta urinib ko'r" (the same question again, that block greyed).
// 10 questions; height = score. Keys 1–4 / voice "javob n" answer (Choices → GameVoice); calm = no motion.
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, Choices, EndCard, FullTutor, Bubble, ExitButton } from "@/components/games/GameKit";
import { useRound } from "@/components/games/useRound";
import { fetchQuestions, reportQuestion, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { TOWER_QUESTIONS, comboMultiplier, towerAnswer, towerStart, type TowerState } from "@/lib/games/scoring";
import { play } from "@/lib/games/sfx";
import type { GameQuestion } from "@/lib/games/questions";
import { getSkill } from "@/data/skills";
import { answerBlocks } from "@/config/tokens";
import type { Pose } from "@/components/characters/voxel";
import { BulbIcon, FlameLineIcon, TrophyLineIcon } from "@/components/games/icons";

/** the colours of the four answer blocks (same order as .v2-block[data-i]) */
const BLOCK = answerBlocks.map((b) => b.fill); // the block-* tokens (src/config/tokens.ts)

export default function TowerGame({ settings }: { settings?: GameSettings }) {
  const { calm } = useGameSettings(settings); // a11y-hook
  const { skills, characterId } = useRound();
  const [qs, setQs] = useState<GameQuestion[] | null>(null);
  const [err, setErr] = useState(false);
  const [s, setS] = useState<TowerState>(towerStart);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrongs, setWrongs] = useState<number[]>([]); // blocks that fell on this question
  const [shown, setShown] = useState(0);
  const [drop, setDrop] = useState<{ key: number; color: string; label: string; fall: boolean } | null>(null);
  const [pose, setPose] = useState<Pose>("thumbs");
  const [act, setAct] = useState<"place" | "wobble" | "cheer" | null>(null);
  const [bubble, setBubble] = useState<string>(t.games.tower.go);
  const [announce, setAnnounce] = useState("");
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number; from?: { x: number; y: number } } | null>(null);
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);
  const started = useRef(0);
  const scene = useRef<HTMLDivElement>(null);

  const start = useCallback(async () => {
    if (!skills) return;
    setQs(null);
    setErr(false);
    setS(towerStart());
    setShown(0);
    setPicked(null);
    setWrongs([]);
    setDrop(null);
    setPose("thumbs");
    setAct(null);
    setBubble(t.games.tower.go);
    setXp(0);
    setEnd(null);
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

  const total = qs ? Math.min(TOWER_QUESTIONS, qs.length) : TOWER_QUESTIONS;
  const q = qs?.[shown];

  const next = useCallback(
    (ns: TowerState) => {
      if (ns.done) return;
      setPicked(null);
      setWrongs([]);
      setPose("thumbs");
      setAct(null);
      setShown(ns.index);
      started.current = Date.now();
      const nq = qs?.[ns.index];
      if (nq) setAnnounce(`${t.games.question(ns.index + 1, total)}. ${nq.q}`);
    },
    [qs, total],
  );

  const pick = useCallback(
    (i: number) => {
      if (!q || s.done || i < 0 || i >= q.choices.length) return;
      if (picked === q.correct || wrongs.includes(i)) return; // already placed / that block already fell
      const right = i === q.correct;
      setPicked(i);
      play("tap", { soft: calm });
      setDrop({ key: Date.now(), color: BLOCK[i % 4], label: q.choices[i], fall: !right });
      if (right) {
        const ns = towerAnswer(s, true, total);
        setS(ns);
        const m = comboMultiplier(ns.streak);
        setPose(m > 1 ? "cheer" : "thumbs");
        setAct(m > 1 ? "cheer" : "place");
        setBubble(m > 1 ? t.games.combo(m) : t.games.tower.oneMore);
        setTimeout(() => play(m > 1 ? "combo" : "place", { soft: calm }), calm ? 0 : 420);
        setAnnounce(`${t.games.right} ${t.games.tower.placed(m)} ${t.games.tower.floors(ns.height)}`);
        void reportQuestion("tower", q, q.choices[i], Date.now() - started.current).then((r) => {
          if (!r) return;
          setXp((x) => x + r.xp);
          const b = scene.current?.getBoundingClientRect();
          setFly({ key: Date.now(), amount: r.xp, from: b ? { x: b.left + b.width * 0.6, y: b.top + b.height * 0.35 } : undefined });
        });
        if (ns.done) {
          setTimeout(() => play("win", { soft: calm }), 900);
          void saveBest("tower", ns.height).then(setEnd);
        } else setTimeout(() => next(ns), calm ? 800 : 1100);
      } else {
        // a fallen block breaks the streak; the same question stays — try another block
        setS((x) => ({ ...x, streak: 0 }));
        setWrongs((w) => [...w, i]);
        setPose("point");
        setAct("wobble");
        setBubble(q.hint);
        play("wrong", { soft: true });
        setTimeout(() => play("fall", { soft: calm }), calm ? 0 : 450);
        setAnnounce(`${t.games.tower.fell} ${q.hint}`);
      }
    },
    [q, picked, wrongs, s, total, calm, next],
  );

  const skill = getSkill(skills?.[0] ?? "");
  const placed = picked != null && q && picked === q.correct;

  return (
    <GameFrame v2 title={t.games.tower.name} calm={calm} announce={announce} testId="game-tower" xpFly={fly}>
      {/* the navy crane site */}
      <div ref={scene} className="v2-panel relative flex-none bg-navy px-4 pt-3 pb-4" data-testid="tower-site">
        <div className="relative z-[3] flex items-center justify-between gap-2">
          <ExitButton />
          <div className="flex gap-2">
            <span className="v2-pill" data-testid="tower-height">
              <TrophyLineIcon size={18} /> {t.games.tower.floor(s.height)}
            </span>
            <span className="v2-pill text-[#c2410c]" aria-label={t.games.tower.streak(s.streak)}>
              <FlameLineIcon size={18} /> ×{s.streak}
            </span>
          </div>
        </div>
        <div className="relative mx-auto -mt-1 aspect-square w-[86%] max-w-[360px]">
          <img src="/art/game-blok-minorasi.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
          {/* the block the crane drops: lands on the tower, or wobbles and falls off */}
          {drop && (
            <span
              key={drop.key}
              className={`${drop.fall ? "tw-fall" : "tw-drop"} absolute top-[28%] left-[52%] z-[2] grid h-[11%] w-[16%] place-items-center rounded-[6px] text-[12px] font-black text-white`}
              style={{ background: drop.color, boxShadow: "inset 0 -5px 0 rgba(0,0,0,.22), inset 0 4px 0 rgba(255,255,255,.3)" }}
              aria-hidden
            >
              {drop.label}
            </span>
          )}
        </div>
        <FullTutor id={characterId} pose={pose} act={calm ? null : act} className="absolute bottom-3 left-2 z-[2] h-[150px] w-[100px]" />
        {bubble && !s.done && (
          <Bubble className="bottom-[86px] left-[92px] max-w-[60%]!" tail="left">
            {bubble}
          </Bubble>
        )}
      </div>

      <div className="flex flex-1 flex-col px-5 pt-5 pb-6">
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
            <div className="v2-label">
              {t.games.tower.which} · {t.games.question(Math.min(shown + 1, total), total)}
            </div>
            <div className="mt-1.5 font-head text-[38px] leading-[1.1] font-black text-ink" data-testid="game-question">
              {q ? q.q : qs && !qs.length ? t.games.noQuestions : t.games.loading}
            </div>
            <div className="mt-2 text-[15px] font-bold text-[#6b6357]">{skill ? `${skill.title_uz} · ` : ""}{t.games.tower.tapHint}</div>
            {q && (
              <div className="mt-5">
                <Choices variant="v2blocks" cols={2} question={q.q} choices={q.choices} onPick={pick} disabled={!!placed} picked={picked} correct={placed ? q.correct : null} />
              </div>
            )}
            <div className={`v2-hint mt-5 ${wrongs.length ? "soft" : "bg-transparent px-0 text-[#6b6357]"}`} role={wrongs.length ? "status" : undefined}>
              <BulbIcon size={20} className="mt-0.5 flex-none" />
              <span>{wrongs.length && q ? `${t.games.tower.fell} ${q.hint}` : t.games.tower.retryTip}</span>
            </div>
          </>
        )}
        {s.done && (
          <EndCard
            hideTutor
            title={s.height >= 10 ? t.games.tower.goalReached : t.success.title}
            line={t.games.tower.done(s.height)}
            best={end?.best ?? s.height}
            record={!!end?.record}
            xp={xp}
            characterId={characterId}
            calm={calm}
            onAgain={() => void start()}
          />
        )}
      </div>
    </GameFrame>
  );
}
