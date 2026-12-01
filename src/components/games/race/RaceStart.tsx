"use client";
// Tezkor hisob v4 — start screen (mockup 2-tezkor-hisob-start.html): navy, ✕ + "Rekord 0:52", the floating race-track
// island, You vs Blokbek (your wins, his target time), the two modes (Poyga: 2 laps · 8 questions / Sokin: no timer)
// as a real radio group, the topic line, and the one big green START.
import Link from "next/link";
import { g4 } from "@/lib/games/strings.uz";
import { fmtRaceTime, type RaceMode } from "@/lib/games/race";
import css from "./race.module.css";

export function CloseButton({ label }: { label: string }) {
  return (
    <Link href="/games" aria-label={label} title={label} className={`${css.press} grid h-11 w-11 flex-none place-items-center rounded-full bg-white/92 text-[#1b1f2a] shadow-[0_3px_0_rgba(0,0,0,.12)]`} data-testid="game-exit">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </Link>
  );
}

export const TrophyIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" />
  </svg>
);

export const PlayIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </svg>
);

export function YouAvatar({ initial, size = 74 }: { initial: string; size?: number }) {
  return (
    <span className="grid flex-none place-items-center rounded-[22px] border-4 border-white bg-[#e5484d] font-black text-white shadow-[0_5px_0_#b3302b]" style={{ width: size, height: size, fontSize: size * 0.43 }} aria-hidden>
      {initial}
    </span>
  );
}

export function RaceStart(props: {
  recordMs: number | null;
  wins: number;
  initial: string;
  botName: string;
  botFace: string;
  botMs: number | null;
  mode: RaceMode;
  setMode: (m: RaceMode) => void;
  calmOnly: boolean;
  topic: string;
  loading: boolean;
  error: boolean;
  onStart: () => void;
}) {
  const { recordMs, wins, initial, botName, botFace, botMs, mode, setMode, calmOnly, topic, loading, error, onStart } = props;
  return (
    <div className={css.screen} data-testid="race-start">
      <header className="relative z-[3] flex items-center gap-2.5">
        <CloseButton label={g4.race.close} />
        <span className="flex-1" />
        <span className="flex h-10 items-center gap-1 rounded-[20px] bg-white px-3 text-[16px] font-black text-[#9a6400] shadow-[0_4px_0_rgba(0,0,0,.12)]" data-testid="race-record">
          <TrophyIcon />
          {recordMs ? g4.race.record(fmtRaceTime(recordMs)) : g4.race.noRecord}
        </span>
      </header>

      <img src="/art/game-tezkor-hisob.webp" alt="" width={600} height={600} className={`${css.float} mx-auto -mt-1 w-[82%] max-w-[320px]`} />

      <div className="-mt-1 flex items-center justify-center gap-[22px]">
        <div className="flex w-24 flex-col items-center gap-1.5">
          <YouAvatar initial={initial} />
          <span className="text-[16px] font-black">{g4.race.you}</span>
          <span className="text-[12px] font-extrabold text-[#c9cdf5]">{wins > 0 ? g4.race.wins(wins) : g4.race.firstRace}</span>
        </div>
        <span className="text-[34px] font-black text-[#ffb800] italic" aria-hidden>
          {g4.race.vs}
        </span>
        <div className="flex w-24 flex-col items-center gap-1.5">
          <span className="grid h-[74px] w-[74px] place-items-center overflow-hidden rounded-[22px] border-4 border-[#2563eb] bg-white shadow-[0_5px_0_#2563eb]">
            <img src={botFace} alt="" width={66} height={66} className="h-[66px] w-[66px] object-cover" />
          </span>
          <span className="text-[16px] font-black">{botName}</span>
          <span className="text-[12px] font-extrabold text-[#c9cdf5]" data-testid="race-bot-time">
            {mode === "race" && botMs ? fmtRaceTime(botMs) : g4.race.modeCalm}
          </span>
        </div>
      </div>

      <fieldset className="mt-6 flex gap-3 border-0 p-0" data-testid="race-modes">
        <legend className={css.srOnly}>{g4.race.modeGroup}</legend>
        <label className="flex flex-1">
          <input type="radio" name="race-mode" value="race" className={css.radio} checked={mode === "race"} onChange={() => setMode("race")} disabled={calmOnly} data-testid="race-mode-race" />
          <span className={`${css.modeCard} ${css.press}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
              <path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor" />
            </svg>
            <span className="text-[15px] font-black">{g4.race.modeRace}</span>
            <span className="text-[11px] font-extrabold text-[#c9cdf5]">{g4.race.modeRaceSub}</span>
          </span>
        </label>
        <label className="flex flex-1">
          {/* speed-untimed: the motor profile (no time limits) locks this on — e2e/inclusive2 */}
          <input type="radio" name="race-mode" value="calm" className={css.radio} checked={mode === "calm"} onChange={() => setMode("calm")} disabled={calmOnly} data-testid="speed-untimed" />
          <span className={`${css.modeCard} ${css.press}`}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11.5V5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.9-2.6L3 15.5a1.6 1.6 0 0 1 2.6-1.9L8 16" />
            </svg>
            <span className="text-[15px] font-black">{g4.race.modeCalm}</span>
            <span className="text-[11px] font-extrabold text-[#c9cdf5]">{g4.race.modeCalmSub}</span>
          </span>
        </label>
      </fieldset>

      <div className="mt-6 flex items-center justify-center gap-2 text-center text-[14px] font-extrabold text-[#c9cdf5]" data-testid="race-topic">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden className="flex-none">
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
        <span className="min-w-0 truncate">{topic}</span>
      </div>
      {error && (
        <p role="alert" className="mx-auto mt-3 rounded-[14px] border-2 border-[#f2c27c] bg-[#fff3e0] px-4 py-2 text-center text-[14px] font-extrabold text-[#7a3f02]">
          {g4.race.error}
        </p>
      )}

      <div className="mt-auto pt-6">
        <button
          type="button"
          onClick={onStart}
          disabled={loading}
          className={`${css.press} flex h-[68px] w-full items-center justify-center gap-3 rounded-[22px] border-0 bg-[#1f8a3a] text-[24px] font-black tracking-[.08em] text-white uppercase shadow-[0_6px_0_#156a2b] disabled:opacity-70`}
          data-testid="race-go"
        >
          <PlayIcon size={28} />
          {loading ? g4.race.loading : g4.race.start}
        </button>
      </div>
    </div>
  );
}
