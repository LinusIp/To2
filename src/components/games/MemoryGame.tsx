"use client";
// Juftini top (mockup v2 #9a): a tan panel ("JUFTINI TOP · Kasr va uning rasmi", the painted classroom desk,
// the "0 / 6 juft" pill), 12 green cards with a circle on the back, the tutor's tip card, then "Qaytadan" and
// the moves counter. Pairs: a fraction ↔ its circle picture (sectors), plus formula ↔ name and English
// word ↔ translation decks for other skills. A found pair updates its skill's mastery (+XP flies).
// Cards are real buttons (Tab + Enter/Space); the live region reads every turned card; voice-first reads
// them aloud and "karta besh" flips card 5 (useCardVoice). Calm = no flip animation.
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, EndCard, ExitButton } from "@/components/games/GameKit";
import { CardVoiceHint, useCardVoice } from "@/components/a11y/GameVoice"; // a11y-hook
import { useRound } from "@/components/games/useRound";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { reportAnswer, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { deal, flip, memoryDone, memoryStart, PAIR_BY_ID, type Card, type Face, type MemoryState } from "@/lib/games/memory";
import { memoryScore } from "@/lib/games/scoring";
import { play } from "@/lib/games/sfx";
import { StarOutlineIcon } from "@/components/games/icons";

/** a circle cut into `parts` sectors, `filled` of them green */
function CircleFace({ parts, filled }: { parts: number; filled: number }) {
  const r = 30, c = 34;
  const pt = (k: number) => [c + r * Math.sin((2 * Math.PI * k) / parts), c - r * Math.cos((2 * Math.PI * k) / parts)];
  return (
    <svg viewBox="0 0 68 68" className="h-[74%] w-[74%]" aria-hidden>
      {Array.from({ length: parts }, (_, k) => {
        const [x1, y1] = pt(k);
        const [x2, y2] = pt(k + 1);
        return <path key={k} d={`M${c} ${c}L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}z`} fill={k < filled ? "#2c6b35" : "#f3ead9"} stroke="#fff" strokeWidth={2} />;
      })}
      <circle cx={c} cy={c} r={r} fill="none" stroke="#2c6b35" strokeWidth={2.5} />
    </svg>
  );
}

function FaceView({ f }: { f: Face }) {
  if (f.kind === "circle") return <CircleFace parts={f.parts} filled={f.filled} />;
  if (f.kind === "fracbar")
    return (
      <span className="flex h-7 w-[86%] overflow-hidden rounded-md border-2 border-[#2c6b35]" aria-hidden>
        {Array.from({ length: f.parts }, (_, i) => (
          <span key={i} className="h-full flex-1" style={{ background: i < f.filled ? "#2c6b35" : "#fff", borderLeft: i ? "2px solid #2c6b35" : undefined }} />
        ))}
      </span>
    );
  return <span className={`leading-tight font-black ${f.text.length > 12 ? "text-[14px]" : f.text.length > 6 ? "text-[18px]" : "text-[28px]"}`}>{f.text}</span>;
}

const faceText = (f: Face) => (f.kind === "text" ? f.text : f.kind === "circle" ? t.games.memory.circle(f.filled, f.parts) : t.games.memory.fracbar(f.filled, f.parts));

export default function MemoryGame({ settings }: { settings?: GameSettings }) {
  const { calm } = useGameSettings(settings); // a11y-hook
  const { skills, characterId } = useRound();
  const [cards, setCards] = useState<Card[]>([]);
  const [s, setS] = useState<MemoryState>(memoryStart);
  const [announce, setAnnounce] = useState("");
  const [tip, setTip] = useState<string>(t.games.memory.tapTip);
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number; from?: { x: number; y: number } } | null>(null);
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);
  const cardEls = useRef<Record<string, HTMLButtonElement | null>>({});

  const start = useCallback(() => {
    setCards(deal({ skillIds: skills ?? [] }));
    setS(memoryStart());
    setXp(0);
    setEnd(null);
    setTip(t.games.memory.tapTip);
    setAnnounce(t.games.memory.desc);
  }, [skills]);
  useEffect(() => {
    if (skills) start();
  }, [skills, start]);

  const done = memoryDone(s, cards);
  const pairs = cards.length / 2;
  // the deck's theme: all fraction ↔ circle → "Kasr va uning rasmi"
  const fractions = cards.length > 0 && cards.every((c) => c.pairId.startsWith("fb"));

  const onFlip = (uid: string) => {
    const card = cards.find((c) => c.uid === uid);
    const r = flip(s, cards, uid);
    if (r.event === "none" || !card) return;
    setS(r.state);
    if (r.event === "open") {
      play("flip", { soft: calm });
      setTip(t.games.memory.findMate);
      setAnnounce(faceText(card.face));
    } else if (r.event === "match" && r.pairId) {
      play("match", { soft: calm });
      const label = PAIR_BY_ID[r.pairId]?.label ?? "";
      setTip(t.games.memory.foundShort(label));
      setAnnounce(`${faceText(card.face)}. ${t.games.memory.found(label)}`);
      void reportAnswer({ game: "memory", kind: "pair", pairId: r.pairId }).then((x) => {
        if (!x) return;
        setXp((v) => v + x.xp);
        const b = cardEls.current[uid]?.getBoundingClientRect();
        setFly({ key: Date.now(), amount: x.xp, from: b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : undefined });
      });
      if (memoryDone(r.state, cards)) {
        setTimeout(() => play("win", { soft: calm }), 400);
        void saveBest("memory", memoryScore(cards.length / 2, r.state.moves)).then(setEnd);
      }
    } else {
      play("flip", { soft: calm });
      setTip(t.games.memory.miss);
      setAnnounce(`${faceText(card.face)}. ${t.games.memory.miss}`);
    }
  };

  // a11y-hook: voice-first reads each turned card; "karta besh" flips card 5
  const voiceOn = useCardVoice(announce, cards.length, (i) => cards[i] && onFlip(cards[i].uid));

  // a mismatched pair closes by itself after a moment (or with the next flip)
  useEffect(() => {
    if (s.open.length !== 2) return;
    const tm = setTimeout(() => setS((x) => (x.open.length === 2 ? { ...x, open: [] } : x)), calm ? 1600 : 1100);
    return () => clearTimeout(tm);
  }, [s.open, calm]);

  return (
    <GameFrame v2 title={t.games.memory.name} calm={calm} announce={announce} testId="game-memory" xpFly={fly}>
      <div className="v2-panel flex-none bg-[#f6e3c4] px-4 pt-3 pb-5">
        <div className="relative z-[2] flex items-center justify-between">
          <ExitButton />
          <span className="v2-pill text-[#2c6b35]" aria-label={t.games.memory.pairs(s.matched.length, pairs)} data-testid="memory-pairs">
            <StarOutlineIcon size={18} /> {s.matched.length} / {pairs} {t.games.memory.pairsShort}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="v2-label text-[#a0522d]!">{t.games.memory.name}</div>
            <div className="mt-1 font-head text-[30px] leading-[1.05] font-black text-ink" data-testid="memory-board">
              {fractions ? t.games.memory.fracTitle : t.games.memory.pairsTitle}
            </div>
            <div className="mt-2 text-[14.5px] leading-snug font-bold text-[#6b6357]">{fractions ? t.games.memory.fracSub : t.games.memory.desc}</div>
          </div>
          <img src="/art/game-juftini-top.webp" alt="" width={600} height={600} className="art-float h-[150px] w-[150px] flex-none object-contain" />
        </div>
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 pb-5">
        <div className="grid grid-cols-4 gap-2.5" role="group" aria-label={t.games.memory.name}>
          {cards.map((c, i) => {
            const isDone = s.matched.includes(c.pairId);
            const open = isDone || s.open.includes(c.uid);
            return (
              <button
                key={c.uid}
                ref={(el) => {
                  cardEls.current[c.uid] = el;
                }}
                type="button"
                className="mem-card v2-mem block w-full p-0"
                style={{ aspectRatio: "0.86" }}
                data-open={open ? "1" : "0"}
                data-done={isDone ? "1" : "0"}
                aria-label={open ? faceText(c.face) : t.games.memory.card(i + 1)}
                aria-pressed={open}
                disabled={isDone}
                onClick={() => onFlip(c.uid)}
                data-testid="mem-card"
              >
                <span className="mem-inner block">
                  <span className="mem-face mem-back" aria-hidden>
                    <span className="block aspect-square w-[52%] rounded-full border-[3px] border-white/45" />
                  </span>
                  <span className="mem-face mem-front" aria-hidden>
                    <FaceView f={c.face} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {!done && (
          <>
            <div className="mt-5 flex items-center gap-3 rounded-[22px] bg-white px-3.5 py-3 shadow-[0_3px_0_var(--color-line)]" role="status">
              <span className="h-11 w-11 flex-none overflow-hidden rounded-full bg-[#f3ead9]">
                <TutorPortrait id={characterId} pose="idle" frame="face" alt="" className="h-11 w-11" />
              </span>
              <span className="text-[16px] font-extrabold text-ink">{tip}</span>
            </div>
            {voiceOn && <CardVoiceHint />}
            <div className="mt-auto flex gap-3 pt-5">
              <button type="button" className="v2-ghost flex-1" onClick={start} data-testid="memory-restart">
                {t.games.memory.restart}
              </button>
              <div className="flex w-[44%] flex-none flex-col items-center justify-center rounded-[20px] bg-[#f3ead9]">
                <span className="v2-label text-[11.5px]!">{t.games.memory.movesLabel}</span>
                <span className="font-head text-[24px] leading-none font-black text-ink" data-testid="memory-moves">
                  {s.moves}
                </span>
              </div>
            </div>
          </>
        )}

        {done && (
          <div className="mt-4">
            <EndCard title={t.success.title} line={t.games.memory.done(s.moves)} best={end?.best ?? memoryScore(pairs, s.moves)} record={!!end?.record} xp={xp} characterId={characterId} calm={calm} onAgain={start} />
          </div>
        )}
      </div>
    </GameFrame>
  );
}
