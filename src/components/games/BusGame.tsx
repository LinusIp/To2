"use client";
// Qizil avtobus (mockup v2 #9) — English am / is / are. A passenger says a sentence with a gap; pick the
// word, press "Avtobusga chiqarish": right → the passenger hops onto the red bus and a seat fills (sound,
// +XP); not right → a friendly hint with the right word, the passenger waits for the next bus. 10 passengers.
// English is TEXT on screen. "Tingla" uses the device's own speech engine only (no /api/tts, 0 credits).
// Inclusive hooks: <Choices question> → GameVoice (voice "javob n" answers at once), keys 1–3 select,
// the main button checks; calm / reduced motion = no float, no hop.
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { GameFrame, Choices, EndCard, ExitButton } from "@/components/games/GameKit";
import { reportQuestion, saveBest, useGameSettings, type GameSettings } from "@/lib/games/client";
import { BUS_PASSENGERS, pickBus, type BusQuestion } from "@/lib/games/bus";
import { play } from "@/lib/games/sfx";
import { useRound } from "@/components/games/useRound";
import { BusIcon, CheckLineIcon, SoundIcon } from "@/components/games/icons";

/** device speech, English voice if the phone has one (never a network call) */
function sayEnglish(text: string) {
  try {
    const ss = window.speechSynthesis;
    if (!ss || typeof SpeechSynthesisUtterance === "undefined") return false;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    const v = ss.getVoices().find((x) => x.lang.toLowerCase().startsWith("en"));
    if (v) u.voice = v;
    u.rate = 0.9;
    ss.speak(u);
    return true;
  } catch {
    return false;
  }
}

/** does this device have an English voice? (voices load late on some phones → re-check on voiceschanged) */
function useEnglishVoice(): boolean | null {
  const [has, setHas] = useState<boolean | null>(null);
  useEffect(() => {
    const ss = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!ss || typeof SpeechSynthesisUtterance === "undefined") return setHas(false);
    const check = () => setHas(ss.getVoices().some((v) => v.lang.toLowerCase().startsWith("en")));
    check();
    ss.addEventListener?.("voiceschanged", check);
    const tm = setTimeout(check, 1500);
    return () => {
      ss.removeEventListener?.("voiceschanged", check);
      clearTimeout(tm);
    };
  }, []);
  return has;
}

function Passenger({ hue }: { hue: number }) {
  const shirt = ["#f97316", "#2563eb", "#2c6b35", "#a855f7", "#d63a2f"][hue % 5];
  return (
    <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden>
      <circle cx={24} cy={24} r={24} fill="#1e2563" />
      <rect x={15} y={26} width={18} height={14} rx={4} fill={shirt} />
      <rect x={17} y={38} width={5} height={8} fill="#2c6b35" />
      <rect x={26} y={38} width={5} height={8} fill="#2c6b35" />
      <rect x={17} y={11} width={14} height={14} rx={4} fill="#f2c9a0" />
      <rect x={16} y={9} width={16} height={5} rx={2} fill="#6e4520" />
      <rect x={20} y={17} width={2} height={2} fill="#1c1a17" />
      <rect x={26} y={17} width={2} height={2} fill="#1c1a17" />
    </svg>
  );
}

export default function BusGame({ settings }: { settings?: GameSettings }) {
  const { calm } = useGameSettings(settings); // a11y-hook
  const { characterId } = useRound();
  const [qs, setQs] = useState<BusQuestion[]>([]);
  const [i, setI] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [boarded, setBoarded] = useState(0);
  const [hop, setHop] = useState(0);
  const [xp, setXp] = useState(0);
  const [fly, setFly] = useState<{ key: number; amount: number; from?: { x: number; y: number } } | null>(null);
  const [announce, setAnnounce] = useState("");
  const [done, setDone] = useState(false);
  const [end, setEnd] = useState<{ best: number; record: boolean } | null>(null);
  const seats = useRef<HTMLDivElement>(null);
  const english = useEnglishVoice();
  const started = useRef(0);

  const start = useCallback(() => {
    const q = pickBus();
    setQs(q);
    setI(0);
    setSelected(null);
    setPicked(null);
    setBoarded(0);
    setXp(0);
    setDone(false);
    setEnd(null);
    started.current = Date.now();
    if (q[0]) setAnnounce(`${t.games.bus.says} ${q[0].q}. ${q[0].uz}`);
  }, []);
  useEffect(() => start(), [start]);

  const q = qs[i];
  const right = picked != null && q && picked === q.correct;

  /** check an answer (the main button, or a voice answer straight away) */
  const check = useCallback(
    (k: number) => {
      if (!q || picked != null || done || k < 0 || k >= q.choices.length) return;
      setSelected(k);
      setPicked(k);
      if (k === q.correct) {
        setBoarded((b) => b + 1);
        setHop(Date.now());
        play("right", { soft: calm });
        setTimeout(() => play("place", { soft: calm }), calm ? 0 : 450);
        setAnnounce(`${t.games.right} ${t.games.bus.boarded} ${t.games.bus.passengers(boarded + 1, BUS_PASSENGERS)}`);
        void reportQuestion("bus", q, q.choices[k], Date.now() - started.current).then((r) => {
          if (!r) return;
          setXp((x) => x + r.xp);
          const b = seats.current?.getBoundingClientRect();
          setFly({ key: Date.now(), amount: r.xp, from: b ? { x: b.left + b.width * 0.5, y: b.top } : undefined });
        });
      } else {
        play("wrong", { soft: true });
        setAnnounce(t.games.bus.notYet(q.choices[q.correct]));
      }
    },
    [q, picked, done, calm, boarded],
  );

  const next = () => {
    if (i + 1 >= qs.length) {
      setDone(true);
      play("win", { soft: calm });
      setAnnounce(t.games.bus.done(boarded, BUS_PASSENGERS));
      void saveBest("bus", boarded).then(setEnd);
      return;
    }
    setI(i + 1);
    setSelected(null);
    setPicked(null);
    started.current = Date.now();
    setAnnounce(`${t.games.bus.says} ${qs[i + 1].q}. ${qs[i + 1].uz}`);
  };

  const word = picked != null && q ? q.choices[picked] : selected != null && q ? q.choices[selected] : "";

  return (
    <GameFrame v2 title={t.games.bus.name} calm={calm} announce={announce} testId="game-bus" xpFly={fly}>
      {/* the painted London stop */}
      <div className="v2-panel flex-none bg-[#fde4e1] px-4 pt-3 pb-12">
        <div className="relative z-[2] flex items-center justify-between">
          <ExitButton />
          <span className="v2-pill text-[#b42318]" data-testid="bus-count">
            <BusIcon size={19} /> {t.games.bus.passengers(boarded, BUS_PASSENGERS)}
          </span>
        </div>
        <div className="relative mx-auto -mt-2 aspect-square w-[78%] max-w-[330px]">
          <img src="/art/game-qizil-avtobus.webp" alt="" width={600} height={600} className="art-float h-full w-full object-contain" />
          {hop > 0 && right && (
            <span key={hop} className="bus-hop absolute bottom-[34%] left-[18%] h-10 w-10" aria-hidden>
              <Passenger hue={i} />
            </span>
          )}
        </div>
      </div>

      {/* the bus filling up */}
      <div ref={seats} className="relative z-[2] mx-4 -mt-10 flex items-center gap-3 rounded-[24px] bg-white px-4 py-3.5 shadow-[0_6px_18px_rgba(60,30,20,.08)]">
        <span className="w-[78px] flex-none text-[14px] leading-tight font-extrabold text-[#6b6357]">{t.games.bus.filling}</span>
        <div className="flex flex-1 gap-1.5" role="img" aria-label={t.games.bus.passengers(boarded, BUS_PASSENGERS)}>
          {Array.from({ length: BUS_PASSENGERS }, (_, k) => (
            <span key={k} className={`bus-seat ${k < boarded ? "on" : ""} ${k === boarded - 1 && right ? "new" : ""}`} />
          ))}
        </div>
      </div>

      {!done && q && (
        <div className="flex flex-1 flex-col px-4 pt-5 pb-5">
          <div className="flex items-center gap-3">
            <span className="h-12 w-12 flex-none">
              <Passenger hue={i} />
            </span>
            <span className="flex-1 text-[15px] font-extrabold text-[#6b6357]">{t.games.bus.says}</span>
            <button
              type="button"
              className="flex h-11 items-center gap-2 rounded-full bg-[#1c1a17] px-4 text-[15px] font-black text-white disabled:opacity-40"
              onClick={() => sayEnglish(`${q.before} … ${q.after}`)}
              disabled={english === false}
              aria-describedby={english === false ? "bus-no-voice" : undefined}
              data-testid="bus-listen"
            >
              <SoundIcon size={18} /> {t.games.bus.listen}
            </button>
          </div>
          {english === false && (
            <p id="bus-no-voice" className="m-0 mt-2 text-right text-[12.5px] font-bold text-[#6b6357]" data-testid="bus-no-voice">
              {t.games.bus.noVoice}
            </p>
          )}
          {/* the sentence; the gap shows the chosen word */}
          <p className="m-0 mt-4 font-head text-[38px] leading-[1.15] font-black text-ink" lang="en" data-testid="game-question">
            {q.before}{" "}
            <span className={`inline-block min-w-[78px] border-b-[5px] px-1 text-center ${picked == null ? "border-[#d63a2f] text-[#d63a2f]" : right ? "border-[#2c6b35] text-[#2c6b35]" : "border-[#e7b472] text-[#8a5a00]"}`}>{word || " "}</span>{" "}
            {q.after}
          </p>
          <p className="m-0 mt-3 text-[15px] leading-snug font-bold text-[#6b6357]">
            {q.uz ? `${q.uz} — ` : ""}
            {t.games.bus.pick}
          </p>
          <div className="mt-4" style={{ "--sel": "#d63a2f", "--sel-bg": "#fdecea" } as React.CSSProperties}>
            <Choices variant="v2cards" cols={3} question={q.q} choices={q.choices} onPick={check} onSelect={(k) => picked == null && setSelected(k)} selected={selected} disabled={picked != null} picked={picked} correct={picked != null ? q.correct : null} />
          </div>
          {picked != null && (
            <div className={`v2-hint mt-4 ${right ? "tip" : "soft"}`} role="status">
              {right ? t.games.bus.boarded : t.games.bus.notYet(q.choices[q.correct])}
            </div>
          )}
          <div className="mt-auto pt-5">
            {picked == null ? (
              <button type="button" className="v2-main red" disabled={selected == null} onClick={() => selected != null && check(selected)} data-testid="bus-board">
                <CheckLineIcon size={20} /> {selected == null ? t.games.bus.choose : t.games.bus.board}
              </button>
            ) : (
              <button type="button" className="v2-main red" onClick={next} autoFocus data-testid="bus-next">
                {i + 1 >= qs.length ? t.games.bus.doneTitle : t.games.bus.next}
              </button>
            )}
          </div>
        </div>
      )}

      {done && (
        <div className="px-4 pb-6">
          <EndCard title={t.games.bus.doneTitle} line={t.games.bus.done(boarded, BUS_PASSENGERS)} best={end?.best ?? boarded} record={!!end?.record} xp={xp} characterId={characterId} calm={calm} onAgain={start} />
        </div>
      )}
    </GameFrame>
  );
}
