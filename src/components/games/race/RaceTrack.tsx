"use client";
// Tezkor hisob v4 — the two lanes (mockup 4-tezkor-hisob-poyga.html): a grey road per car with a dashed line,
// 4 checkpoint gates per lap and the chequered flag. Each car shows its progress on its CURRENT lap (it loops back to
// the start line for lap 2); a lap badge shows when the two cars are on different laps. Positions are driven by the
// pure reducer every frame (transform only). Nitro = a flame behind your car; a spin-out = one 0.8 s spin.
import { memo } from "react";
import { LAPS, PER_LAP } from "@/lib/games/race";
import { g4 } from "@/lib/games/strings.uz";
import css from "./race.module.css";

const lapPos = (pos: number) => (pos >= 1 ? 1 : (pos * LAPS) % 1);
const lapNo = (pos: number) => Math.min(LAPS, Math.floor(pos * LAPS) + 1);

/** car x on the lane: 0 = start line (left), 1 = in front of the flag */
const carX = (p: number) => ({ transform: `translateX(calc((100cqw - 100px) * ${p.toFixed(4)}))` });

const Gates = memo(function Gates({ passed }: { passed: number }) {
  return (
    <>
      {Array.from({ length: PER_LAP - 1 }, (_, k) => (
        <span key={k} aria-hidden className={`${css.gate} ${k < passed ? css.gatePassed : ""}`} style={{ left: `calc(37px + (100% - 100px) * ${(k + 1) / PER_LAP})` }} />
      ))}
    </>
  );
});

export function Lanes({ me, bot, boosting, superBoost, spinKey, botFace, botName, calm }: { me: number; bot: number; boosting: boolean; superBoost: boolean; spinKey: number; botFace: string; botName: string; calm: boolean }) {
  const myLap = lapNo(me);
  const botLap = lapNo(bot);
  const gatesPassed = Math.floor(lapPos(me) * PER_LAP + 1e-9);
  return (
    <div className="flex flex-col gap-[22px] rounded-[22px] bg-[#1d2266] p-[14px]" data-testid="race-lanes">
      <div className={css.lane} role="img" aria-label={`${g4.race.you_lane}: ${g4.race.lap(myLap, LAPS)}`}>
        <span className={css.dash} aria-hidden />
        <Gates passed={gatesPassed} />
        <span className={css.flag} aria-hidden />
        <div className={css.car} style={carX(lapPos(me))} data-testid="race-me" data-pos={me.toFixed(3)}>
          <div key={spinKey} className={spinKey && !calm ? css.spinning : undefined} style={{ position: "absolute", inset: 0 }}>
            {boosting && !calm && <span className={`${css.flame} ${superBoost ? css.flameSuper : ""}`} aria-hidden />}
            {!calm && (
              <>
                <span className={css.trail} style={{ left: -14, top: 8, width: 12, opacity: boosting ? 1 : 0.5 }} aria-hidden />
                <span className={css.trail} style={{ left: -30, top: 11, width: 12, opacity: boosting ? 0.75 : 0.35 }} aria-hidden />
              </>
            )}
            <span className={css.carBody} style={{ background: "#e5484d" }} aria-hidden />
            <span className={css.carWindow} aria-hidden />
          </div>
          <span className={css.tag} aria-hidden>
            {g4.race.you.toUpperCase()}
          </span>
          {myLap !== botLap && myLap > 1 && <span className={css.lapBadge}>{myLap}</span>}
        </div>
      </div>
      <div className={css.lane} role="img" aria-label={`${g4.race.bot_lane(botName)}: ${g4.race.lap(botLap, LAPS)}`}>
        <span className={css.dash} aria-hidden />
        <span className={css.flag} aria-hidden />
        <div className={css.car} style={carX(lapPos(bot))} data-testid="race-bot" data-pos={bot.toFixed(3)}>
          <span className={css.carBody} style={{ background: "#2563eb" }} aria-hidden />
          <span className={css.carWindow} aria-hidden />
          <img src={botFace} alt="" width={22} height={22} className={css.face} />
          {myLap !== botLap && botLap > 1 && <span className={css.lapBadge}>{botLap}</span>}
        </div>
      </div>
    </div>
  );
}

/** the nitro meter: right answers in a row towards the super boost (3 segments, orange) */
export const NitroMeter = memo(function NitroMeter({ chain, superOn }: { chain: number; superOn: boolean }) {
  const filled = superOn ? 3 : chain;
  return (
    <div className="flex items-center gap-2.5" role="meter" aria-valuemin={0} aria-valuemax={3} aria-valuenow={filled} aria-label={g4.race.nitroAria(filled, 3)} data-testid="race-nitro" data-chain={filled}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="flex-none text-[#ff7a1a]">
        <path d="M12 2.8c.6 3.6 5.6 5.6 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.8 1.6-4 2-6.6 1.5 1.1 2.4 2.6 2.4 4.4 1.2-2 1.4-5.6 1.2-8.8z" fill="currentColor" />
      </svg>
      <div className="flex flex-1 gap-1.5">
        {[0, 1, 2].map((k) => (
          <span key={k} className="h-3.5 flex-1 rounded-[5px] transition-colors duration-200" style={{ background: k < filled ? (superOn ? "#ffd34d" : "#ff7a1a") : "rgba(255,255,255,.15)" }} />
        ))}
      </div>
      <span className="text-[14px] font-black tracking-wide text-[#ff7a1a] uppercase">{g4.race.nitro}</span>
    </div>
  );
});
