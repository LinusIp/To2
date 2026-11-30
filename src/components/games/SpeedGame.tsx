"use client";
// Tezkor hisob (mockup v2 #9b) — a race to 5 against your tutor. A light-green panel with the painted race
// track and the clock pill; a white card with two lanes ("Sen" — your red car, and the tutor's blue car).
// Every right answer moves your car one step (sound, +XP); the tutor's car moves on its own every few
// seconds (in "Vaqtsiz rejim" only when you miss). First to the flag wins the lap; the cars start again.
// 60 seconds — or untimed (20 questions; forced on by the inclusive motor profile: <html data-untimed>
// → useGameSettings().untimed). Three chunky answer blocks; keys 1–3 / voice "javob n". Calm = no motion.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, Choices, EndCard, ExitButton } from "@/components/games/GameKit";
import { useRound } from "@/components/games/useRound";
import { fetchQuestions, loadBest, reportQuestion, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { SPEED_SECONDS, SPEED_UNTIMED_QUESTIONS, speedAnswer, speedStart, type SpeedState } from "@/lib/games/scoring";
import { LAP, RIVAL_EVERY_MS, threeChoices } from "@/lib/games/race";
import { play } from "@/lib/games/sfx";
import type { GameQuestion } from "@/lib/games/questions";
import { getCharacter } from "@/config/characters";
import { readPref, writePref } from "@/lib/client/prefs";
import { BoltIcon } from "@/components/games/icons";
import { MainButton } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Chip";
import { Hint } from "@/components/ui/Hint";
import { color, legacyColor } from "@/config/tokens";

function Car({ fill }: { fill: string }) {
  return (
    <svg viewBox="0 0 64 30" className="h-full w-full" aria-hidden>
      <path d="M4 20c0-5 4-7 9-8l9-7h17c4 0 8 3 11 7h6c3 0 5 3 5 6v2H4z" fill={fill} />
      <path d="M24 7h14c2 0 5 2 7 5H18z" fill={legacyColor["blue-100"]} />
      <rect x={50} y={14} width={8} height={3} rx={1.5} fill={color.white} />
      <circle cx={16} cy={22} r={5} fill={color.ink} />
      <circle cx={48} cy={22} r={5} fill={color.ink} />
    </svg>
  );
}

/** the chequered finish line (2 × 6 squares) */
function Finish() {
  return (
    <svg viewBox="0 0 2 6" preserveAspectRatio="none" className="absolute top-1 right-2 bottom-1 h-[calc(100%-0.5rem)] w-3" aria-hidden>
      {Array.from({ length: 12 }, (_, k) => (
        <rect key={k} x={k % 2} y={Math.floor(k / 2)} width={1} height={1} fill={(k + Math.floor(k / 2)) % 2 ? color.ink : color.white} />
      ))}
    </svg>
  );
}

function Lane({ label, n, fill, testId }: { label: string; n: number; fill: string; testId: string }) {
  return (
    <div>
      <div className="flex justify-between text-label font-extrabold text-mut">
        <span>{label}</span>
        <span data-testid={`${testId}-count`}>
          {n} / {LAP}
        </span>
      </div>
      <div className="relative mt-1 h-10 overflow-hidden rounded-tile bg-game-road">
        <span className="absolute inset-x-3 top-1/2 border-t-2 border-dashed border-white/60" aria-hidden />
        <Finish />
        <span className="lane-car absolute top-2 h-6 w-12" style={{ left: `calc(${(n / LAP) * 82}% + 0.25rem)` }} data-testid={testId}>
          <Car fill={fill} />
        </span>
      </div>
    </div>
  );
}

export default function SpeedGame({ settings }: { settings?: GameSettings }) {
  const { calm, untimed: a11yUntimed } = useGameSettings(settings); // a11y-hook
  const { skills, characterId } = useRound();
  const rivalName = getCharacter(characterId).name;
  const [phase, setPhase] = useState<"ready" | "play" | "end">("ready");
  const [untimed, setUntimed] = useState(false);
  const [qs, setQs] = useState<GameQuestion[]>([]);
  const [i, setI] = useState(0);
  const [s, setS] = useState<SpeedState>(speedStart);
  const [left, setLeft] = useState(SPEED_SECONDS);
  const [picked, setPicked] = useState<number | null>(null);
  const [me, setMe] = useState(0);
  const [rival, setRival] = useState(0);
  const [laps, setLaps] = useState({ won: 0, lost: 0 });
  const [note, setNote] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number; from?: { x: number; y: number } } | null>(null);
  const [best, setBest] = useState(0);
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(false);
  const shownAt = useRef(0);
  const lanes = useRef<HTMLDivElement>(null);
  const sRef = useRef(s);
  sRef.current = s;

  useEffect(() => {
    setUntimed(readPref("games-untimed", "0") === "1");
    void loadBest().then((b) => setBest(b.speed ?? 0));
  }, []);
  // a11y-hook: the motor profile ("vaqt cheklovi yo'q") always plays without the timer
  useEffect(() => {
    if (a11yUntimed) setUntimed(true);
  }, [a11yUntimed]);

  const finish = useCallback(() => {
    setPhase("end");
    setAnnounce(t.games.speed.done(sRef.current.score, sRef.current.correct));
    play("win", { soft: calm });
    void saveBest("speed", sRef.current.score).then((r) => {
      setEnd(r);
      setBest(r.best);
    });
  }, [calm]);

  /** a car reached the flag: count the lap, start again */
  const lapDone = useCallback(
    (iWon: boolean) => {
      setLaps((l) => (iWon ? { ...l, won: l.won + 1 } : { ...l, lost: l.lost + 1 }));
      setNote(iWon ? t.games.speed.lapWon : t.games.speed.lapLost(rivalName));
      setAnnounce(iWon ? t.games.speed.lapWon : t.games.speed.lapLost(rivalName));
      play(iWon ? "combo" : "stumble", { soft: calm });
      setTimeout(() => {
        setMe(0);
        setRival(0);
        setNote(null);
      }, 900);
    },
    [calm, rivalName],
  );

  const begin = async () => {
    if (!skills) return;
    setLoading(true);
    setErr(false);
    try {
      const q = await fetchQuestions("speed", skills);
      setQs(q);
      setI(0);
      setS(speedStart());
      setLeft(SPEED_SECONDS);
      setPicked(null);
      setMe(0);
      setRival(0);
      setLaps({ won: 0, lost: 0 });
      setNote(null);
      setXp(0);
      setEnd(null);
      setPhase("play");
      play("boost", { soft: calm });
      shownAt.current = Date.now();
      if (q[0]) setAnnounce(q[0].q);
    } catch {
      setErr(true);
    } finally {
      setLoading(false);
    }
  };

  // the clock (paused while the tab is hidden — it is a timer, not a punishment)
  useEffect(() => {
    if (phase !== "play" || untimed) return;
    const iv = setInterval(() => {
      if (document.hidden) return;
      setLeft((x) => {
        const n = x - 1;
        if (n === 10) setAnnounce(t.games.speed.timeLeft(10));
        if (n <= 5 && n > 0) play("tick", { soft: calm });
        return n;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, untimed, calm]);
  useEffect(() => {
    if (phase === "play" && !untimed && left <= 0) finish();
  }, [left, phase, untimed, finish]);

  // the tutor's car drives on its own (timed mode only)
  useEffect(() => {
    if (phase !== "play" || untimed) return;
    const iv = setInterval(() => {
      if (document.hidden) return;
      setRival((r) => Math.min(LAP, r + 1));
    }, RIVAL_EVERY_MS);
    return () => clearInterval(iv);
  }, [phase, untimed]);
  useEffect(() => {
    if (phase === "play" && rival >= LAP && me < LAP) lapDone(false);
  }, [rival, me, phase, lapDone]);

  const raw = qs[i % Math.max(1, qs.length)];
  const q = useMemo(() => (raw ? threeChoices(raw) : undefined), [raw]);

  const pick = useCallback(
    (k: number) => {
      if (!q || picked != null || phase !== "play" || k < 0 || k >= q.choices.length) return;
      const right = k === q.correct;
      const ns = speedAnswer(s, right);
      setS(ns);
      setPicked(k);
      if (right) {
        play("boost", { soft: calm });
        const m = Math.min(LAP, me + 1);
        setMe(m);
        if (m >= LAP) lapDone(true);
        void reportQuestion("speed", q, q.choices[k], Date.now() - shownAt.current).then((r) => {
          if (!r) return;
          setXp((x) => x + r.xp);
          const b = lanes.current?.getBoundingClientRect();
          setFly({ key: Date.now(), amount: r.xp, from: b ? { x: b.left + b.width * 0.3, y: b.top + 30 } : undefined });
        });
      } else {
        play("stumble", { soft: true });
        if (untimed) setRival((x) => Math.min(LAP, x + 1)); // untimed: the tutor only moves when you miss
      }
      const res = right ? t.games.right : t.games.wrong(q.choices[q.correct]);
      const lastUntimed = untimed && ns.answered >= SPEED_UNTIMED_QUESTIONS;
      setTimeout(
        () => {
          setPicked(null);
          if (lastUntimed || i + 1 >= qs.length) return finish();
          setI((x) => x + 1);
          shownAt.current = Date.now();
          setAnnounce(`${res}. ${qs[(i + 1) % qs.length].q}`);
        },
        right ? 420 : 1200,
      );
      setAnnounce(res);
    },
    [q, picked, phase, s, untimed, i, qs, finish, calm, me, lapDone],
  );

  const toggleUntimed = () => {
    setUntimed((u) => {
      writePref("games-untimed", u ? "0" : "1");
      return !u;
    });
  };

  const secs = Math.max(0, left);
  const clock = untimed ? `${s.answered}/${SPEED_UNTIMED_QUESTIONS}` : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <GameFrame v2 title={t.games.speed.name} calm={calm} announce={announce} testId="game-speed" xpFly={fly}>
      <div className="v2-panel flex-none bg-game-scene-speed px-gutter pt-3 pb-12">
        <div className="relative z-[2] flex items-center justify-between">
          <ExitButton />
          <Pill tone="warm" role="timer" data-testid="speed-clock">
            <BoltIcon size={18} />
            <span aria-hidden>{clock}</span>
            <span className="sr-only">{untimed ? t.games.speed.untimed : t.games.speed.timeLeft(left)}</span>
          </Pill>
        </div>
        <div className="mx-auto -mt-4 aspect-square w-[66%] max-w-72">
          <img src="/art/game-tezkor-hisob.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
        </div>
      </div>

      {/* you vs your tutor */}
      <div ref={lanes} className="relative z-[2] mx-gutter -mt-12 flex flex-col gap-2 rounded-md bg-card px-4 py-3.5 shadow-1" data-testid="race-lanes">
        <Lane label={t.games.speed.you} n={me} fill={color["bus-red"]} testId="race-me" />
        <Lane label={rivalName} n={rival} fill={color["block-blue"]} testId="race-rival" />
        {note && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-tile bg-ink px-4 py-2.5 text-center text-body font-black text-white" aria-hidden>
            {note}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-gutter pt-8 pb-6">
        {phase === "ready" && (
          <div className="flex flex-1 flex-col gap-3">
            <div className="v2-label text-caption!">{t.games.speed.goLabel}</div>
            <div className="t-body text-ink">{t.games.speed.desc2(rivalName)}</div>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-tile bg-card px-3.5 py-2.5 font-extrabold shadow-press-line">
              <input type="checkbox" className="h-5 w-5 accent-cta" checked={untimed} onChange={toggleUntimed} disabled={a11yUntimed} data-testid="speed-untimed" />
              <span>
                {t.games.speed.untimed}
                <span className="block text-caption text-mut">{a11yUntimed ? t.a11y.untimedByProfile : t.games.speed.untimedHint}</span>
              </span>
            </label>
            {err && (
              <Hint tone="soft" role="alert">
                {t.common.error}
              </Hint>
            )}
            <div className="mt-auto pt-3">
              <MainButton onClick={() => void begin()} disabled={!skills || loading} autoFocus>
                {loading ? t.games.loading : `${t.games.speed.start} · ${t.games.best(best)}`}
              </MainButton>
            </div>
          </div>
        )}
        {phase === "play" && q && (
          <>
            <div className="v2-label text-caption!">{t.games.speed.goLabel}</div>
            <div className="mt-1.5 font-head text-h1 leading-tight font-black text-ink" data-testid="game-question">
              {q.q}
            </div>
            <div className="mt-4">
              <Choices variant="v2blocks" cols={3} question={q.q} choices={q.choices} onPick={pick} disabled={picked != null} picked={picked} correct={picked != null ? q.correct : null} />
            </div>
            {picked != null && picked !== q.correct && (
              <Hint tone="soft" live className="mt-4">
                {t.games.wrong(q.choices[q.correct])}
              </Hint>
            )}
          </>
        )}
        {phase === "end" && (
          <EndCard hideTutor title={laps.won > laps.lost ? t.games.speed.youWon : t.success.title} line={`${t.games.speed.done(s.score, s.correct)} · ${t.games.speed.laps(laps.won, laps.lost)}`} best={end?.best ?? Math.max(best, s.score)} record={!!end?.record} xp={xp} characterId={characterId} calm={calm} onAgain={() => void begin()} />
        )}
      </div>
    </GameFrame>
  );
}
