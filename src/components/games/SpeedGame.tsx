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

function Car({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 64 30" className="h-full w-full" aria-hidden>
      <path d="M4 20c0-5 4-7 9-8l9-7h17c4 0 8 3 11 7h6c3 0 5 3 5 6v2H4z" fill={color} />
      <path d="M24 7h14c2 0 5 2 7 5H18z" fill="#dbe6ff" />
      <rect x={50} y={14} width={8} height={3} rx={1.5} fill="#fff" />
      <circle cx={16} cy={22} r={5} fill="#1c1a17" />
      <circle cx={48} cy={22} r={5} fill="#1c1a17" />
    </svg>
  );
}

function Lane({ label, n, color, testId }: { label: string; n: number; color: string; testId: string }) {
  return (
    <div>
      <div className="flex justify-between text-[15px] font-extrabold text-[#6b6357]">
        <span>{label}</span>
        <span data-testid={`${testId}-count`}>
          {n} / {LAP}
        </span>
      </div>
      <div className="relative mt-1.5 h-[44px] overflow-hidden rounded-[14px] bg-[#5b5f78]">
        <span className="absolute inset-x-3 top-1/2 border-t-2 border-dashed border-white/60" aria-hidden />
        <span className="absolute top-1 right-2 bottom-1 w-[12px] bg-[repeating-linear-gradient(0deg,#fff_0_6px,#1c1a17_6px_12px)]" aria-hidden />
        <span className="lane-car absolute top-[7px] h-[30px] w-[60px]" style={{ left: `calc(${(n / LAP) * 82}% + 4px)` }} data-testid={testId}>
          <Car color={color} />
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
      <div className="v2-panel flex-none bg-[#dcefd5] px-4 pt-3 pb-14">
        <div className="relative z-[2] flex items-center justify-between">
          <ExitButton />
          <span className={`v2-pill ${!untimed && left <= 10 && phase === "play" ? "text-[#b42318]" : "text-[#c2410c]"}`} role="timer" aria-label={untimed ? t.games.speed.untimed : t.games.speed.timeLeft(left)} data-testid="speed-clock">
            <BoltIcon size={18} /> {clock}
          </span>
        </div>
        <div className="mx-auto -mt-2 aspect-square w-[70%] max-w-[300px]">
          <img src="/art/game-tezkor-hisob.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
        </div>
      </div>

      {/* you vs your tutor */}
      <div ref={lanes} className="relative z-[2] mx-4 -mt-14 flex flex-col gap-3 rounded-[26px] bg-white px-4 py-4 shadow-[0_6px_18px_rgba(30,60,20,.08)]" data-testid="race-lanes">
        <Lane label={t.games.speed.you} n={me} color="#d63a2f" testId="race-me" />
        <Lane label={rivalName} n={rival} color="#2563eb" testId="race-rival" />
        {note && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-[16px] bg-[#1c1a17] px-4 py-2.5 text-center text-[16px] font-black text-white" aria-hidden>
            {note}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-5 pt-5 pb-6">
        {phase === "ready" && (
          <div className="flex flex-1 flex-col gap-3">
            <div className="v2-label">{t.games.speed.goLabel}</div>
            <div className="text-[16px] font-bold text-[#3d382f]">{t.games.speed.desc2(rivalName)}</div>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-[18px] bg-white px-3.5 py-2.5 font-extrabold shadow-[0_3px_0_var(--color-line)]">
              <input type="checkbox" className="h-5 w-5 accent-[#2c6b35]" checked={untimed} onChange={toggleUntimed} disabled={a11yUntimed} data-testid="speed-untimed" />
              <span>
                {t.games.speed.untimed}
                <span className="block text-[12.5px] text-[#6b6357]">{a11yUntimed ? t.a11y.untimedByProfile : t.games.speed.untimedHint}</span>
              </span>
            </label>
            {err && (
              <div role="alert" className="v2-hint soft">
                {t.common.error}
              </div>
            )}
            <div className="mt-auto pt-3">
              <button type="button" className="v2-main" onClick={() => void begin()} disabled={!skills || loading} autoFocus>
                {loading ? t.games.loading : `${t.games.speed.start} · ${t.games.best(best)}`}
              </button>
            </div>
          </div>
        )}
        {phase === "play" && q && (
          <>
            <div className="v2-label">{t.games.speed.goLabel}</div>
            <div className="mt-1.5 font-head text-[40px] leading-[1.1] font-black text-ink" data-testid="game-question">
              {q.q}
            </div>
            <div className="mt-5">
              <Choices variant="v2blocks" cols={3} question={q.q} choices={q.choices} onPick={pick} disabled={picked != null} picked={picked} correct={picked != null ? q.correct : null} />
            </div>
            {picked != null && picked !== q.correct && (
              <div className="v2-hint soft mt-4" role="status">
                {t.games.wrong(q.choices[q.correct])}
              </div>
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
