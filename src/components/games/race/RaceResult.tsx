"use client";
// Tezkor hisob v4 — result (mockup 3-tezkor-hisob-natija.html): the podium (1 = gold, 2 = grey) with both racers
// and their times, "Yangi rekord!" + "0:48 · avvalgisi 0:52", three stat tiles (To'g'ri, Nitro, XP), the big green
// YANA POYGA, and "n ta xatoni ko'rish" (each missed question with its right answer, in amber).
import { useState } from "react";
import { g4 } from "@/lib/games/strings.uz";
import { fmtRaceTime, type Attempt, type RaceMode } from "@/lib/games/race";
import { CloseButton, PlayIcon, YouAvatar } from "./RaceStart";
import css from "./race.module.css";

const CONFETTI = [
  [40, 90, "#ffb800", 20],
  [120, 60, "#7ee08f", -15],
  [300, 80, "#ff7a1a", 35],
  [250, 140, "#9cc7ff", 10],
  [70, 200, "#ff6b9a", -30],
  [340, 210, "#ffb800", 25],
  [190, 40, "#ff6b9a", 0],
] as const;

function Step({ place, label, children, testId }: { place: 1 | 2; label: string; children: React.ReactNode; testId: string }) {
  const gold = place === 1;
  return (
    <div className="flex flex-1 flex-col items-center justify-end" data-testid={testId}>
      {children}
      <span className="mt-1.5 mb-2 text-center text-[15px] font-black text-white">{label}</span>
      <div
        className="flex w-full justify-center rounded-t-2xl pt-2.5 text-[34px] font-black text-white"
        style={{ height: gold ? 170 : 110, background: gold ? "#ffb800" : "#9aa1ad", boxShadow: `inset 0 -10px 0 ${gold ? "#c98f00" : "#6b7382"}` }}
        aria-hidden
      >
        {place}
      </div>
    </div>
  );
}

export function RaceResult(props: {
  mode: RaceMode;
  won: boolean;
  record: boolean;
  finishMs: number | null;
  botFinishMs: number | null;
  prevBestMs: number | null;
  right: number;
  total: number;
  nitro: number;
  xp: number;
  mistakes: Attempt[];
  initial: string;
  botName: string;
  botFace: string;
  calm: boolean;
  onAgain: () => void;
}) {
  const { mode, won, record, finishMs, botFinishMs, prevBestMs, right, total, nitro, xp, mistakes, initial, botName, botFace, calm, onAgain } = props;
  const [review, setReview] = useState(false);
  const timed = mode === "race";
  const title = record ? g4.race.newRecord : won ? g4.race.first : g4.race.second;
  const sub = timed && finishMs != null ? (record && prevBestMs ? g4.race.prev(fmtRaceTime(finishMs), fmtRaceTime(prevBestMs)) : g4.race.yourTime(fmtRaceTime(finishMs))) : g4.race.calmDone;
  const you = (
    <>
      <YouAvatar initial={initial} size={78} />
    </>
  );
  const bot = (
    <img src={botFace} alt="" width={64} height={64} className="h-16 w-16 rounded-[20px] border-4 border-white bg-white object-cover" />
  );
  const youLabel = timed ? g4.race.podiumName(g4.race.you, fmtRaceTime(finishMs)) : g4.race.you;
  const botLabel = timed ? g4.race.podiumName(botName, fmtRaceTime(botFinishMs)) : botName;
  return (
    <div className={`${css.screen} ${calm ? css.calm : ""}`} data-testid="race-result" data-won={won ? "1" : "0"} data-record={record ? "1" : "0"}>
      {won && !calm && (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI.map(([x, y, c, r], i) => (
            <span key={i} className={css.confetti} style={{ left: `${(x / 390) * 100}%`, top: y, background: c, rotate: `${r}deg`, animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
      )}
      <header className="relative z-[2] flex items-center">
        <CloseButton label={g4.race.close} />
      </header>
      <h2 className={`m-0 mt-2 text-center text-[34px] leading-tight font-black ${record || won ? "text-[#ffb800]" : "text-white"} ${css.pop}`} data-testid="race-title">
        {title}
      </h2>
      <div className="mt-1 text-center text-[18px] font-black text-[#c9cdf5]" data-testid="race-time">
        {sub}
      </div>

      <div className="mx-6 mt-8 flex items-end gap-3" style={{ minHeight: 300 }}>
        {won ? (
          <>
            <Step place={1} label={youLabel} testId="podium-you">
              {you}
            </Step>
            <Step place={2} label={botLabel} testId="podium-bot">
              {bot}
            </Step>
          </>
        ) : (
          <>
            <Step place={1} label={botLabel} testId="podium-bot">
              {bot}
            </Step>
            <Step place={2} label={youLabel} testId="podium-you">
              {you}
            </Step>
          </>
        )}
      </div>

      <dl className="m-0 mt-7 flex gap-2.5" data-testid="race-stats">
        {(
          [
            [g4.race.statRight, `${right}/${total}`, "#7ee08f"],
            [g4.race.statNitro, `×${nitro}`, "#ff7a1a"],
            [g4.race.statXp, `+${xp}`, "#ffb800"],
          ] as const
        ).map(([k, v, c]) => (
          <div key={k} className="flex flex-1 flex-col-reverse rounded-2xl bg-[#1d2266] px-1.5 py-3 text-center">
            <dd className="m-0 mt-1 text-[22px] font-black" style={{ color: c }} data-testid={`race-stat-${k === g4.race.statXp ? "xp" : k === g4.race.statNitro ? "nitro" : "right"}`}>
              {v}
            </dd>
            <dt className="text-[11px] font-black tracking-[.06em] text-[#a9aee0] uppercase">{k}</dt>
          </div>
        ))}
      </dl>

      {review && (
        <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0" data-testid="race-mistakes">
          {mistakes.map((m, i) => (
            <li key={i} className="rounded-[14px] border-2 border-[#f2c27c] bg-[#fff3e0] px-4 py-2.5 text-[17px] font-black text-[#7a3f02]">
              {g4.race.mistake(m.q, m.answer)}
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-auto flex flex-col gap-3 pt-6">
        <button type="button" onClick={onAgain} className={`${css.press} flex h-[60px] w-full items-center justify-center gap-2.5 rounded-[20px] border-0 bg-[#1f8a3a] text-[18px] font-black tracking-[.06em] text-white uppercase shadow-[0_6px_0_#156a2b]`} data-testid="race-again" autoFocus>
          <PlayIcon />
          {g4.race.again}
        </button>
        {mistakes.length > 0 ? (
          <button type="button" onClick={() => setReview((v) => !v)} aria-expanded={review} className="flex h-11 items-center justify-center gap-2 border-0 bg-transparent text-[15px] font-black text-[#c9cdf5]" data-testid="race-review">
            {review ? g4.race.hideMistakes : g4.race.reviewMistakes(mistakes.length)}
          </button>
        ) : (
          <div className="flex h-11 items-center justify-center text-[15px] font-black text-[#7ee08f]">{g4.race.noMistakes}</div>
        )}
      </footer>
    </div>
  );
}
