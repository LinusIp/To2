"use client";
// Shared game chrome (Buddy v2, mockups 8–10): the <main> frame with a polite live region (each game draws its own
// scene panel with the ✕ exit and pills), the +XP that flies into a pill, the tutor in a scene, speech bubbles, the end
// card, and the answer tiles (<Choices> on the ui ChoiceTiles primitive: keys 1–4, GameVoice / to2:voice).
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { ExitButton as UiExitButton } from "@/components/ui/ExitButton";
import { ChoiceTile, ChoiceTiles, type ChoiceState } from "@/components/ui/ChoiceTile";
import { MainButton, GhostButton } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Chip";
import { Card } from "@/components/ui/Card";
import TutorPortrait from "@/components/characters/TutorPortrait";
import { LessonHeader, StatTile } from "@/components/ui/v4";
import { g4 } from "@/lib/games/strings.uz";
import Confetti from "@/components/characters/Confetti";
import { GameVoice } from "@/components/a11y/GameVoice"; // a11y-hook: voice-first + hands-free answers
import type { Pose } from "@/components/characters/voxel";

export function GameFrame({ title, calm, announce, children, testId, xpFly, xpTo }: {
  title: string;
  calm: boolean;
  announce: string;
  children: React.ReactNode;
  testId?: string;
  /** bump `key` to fly "+amount XP" from the scene centre (or `from`, viewport px) to `xpTo` */
  xpFly?: { key: number; amount: number; from?: { x: number; y: number } } | null;
  /** kept for old call sites: every game uses the v2 layout (no top bar; the scene panel has its own ✕ and pills) */
  v2?: boolean;
  /** where the +XP flies to (e.g. the game's progress pill). It flies UNDER the scene's heading and pills
   *  (z-index below them), so it never covers their text. */
  xpTo?: React.RefObject<HTMLElement | null>;
}) {
  const fallback = useRef<HTMLElement | null>(null);
  return (
    <main className={`v2-game mx-auto flex min-h-dvh max-w-140 flex-col ${calm ? "game-calm" : ""}`} data-testid={testId} aria-label={title}>
      <h1 className="sr-only">{title}</h1>
      {/* every question and result is read out; one region per game screen */}
      <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="game-live">
        {announce}
      </div>
      {children}
      {xpFly && xpFly.amount > 0 && <XpFly key={xpFly.key} amount={xpFly.amount} from={xpFly.from} to={xpTo ?? fallback} calm={calm} under={!!xpTo} />}
    </main>
  );
}

/**
 * v4 game chrome (mockup project/{Tower,Bus,Cards}.dc.html): ✕ + the green progress bar (+ the combo flame from 2) over the
 * scene. `value` 0–100. Games hide the tab bar.
 */
export function GameHead({ value, label, combo, className = "" }: { value: number; label: string; combo?: number; className?: string }) {
  return <LessonHeader value={Math.max(0, Math.min(100, value))} label={label} exitHref="/games" exitLabel={t.games.close} surface="scene" combo={combo} className={`relative z-[3] ${className}`} />;
}

/** The white sheet under the scene, rounded on top and pulled up over it (v4 game layout). */
export function GameSheet({ children, className = "", testId }: { children: React.ReactNode; className?: string; testId?: string }) {
  return (
    <div className={`relative z-[2] -mt-6 flex flex-1 flex-col rounded-t-[24px] bg-card px-5 pt-5 pb-6 ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}

/** The round white ✕ in a v2 scene panel (games hide the tab bar). */
export function ExitButton() {
  return <UiExitButton href="/games" label={t.games.close} testId="game-exit" ring="gold" />;
}

/** "+5 XP" flying from the scene into a pill (calm: appears by the pill, no flight). */
function XpFly({ amount, from, to, calm, under = false }: { amount: number; from?: { x: number; y: number }; to: React.RefObject<HTMLElement | null>; calm: boolean; under?: boolean }) {
  const [style, setStyle] = useState<React.CSSProperties | null>(null);
  useEffect(() => {
    const r = to.current?.getBoundingClientRect();
    const x0 = from?.x ?? window.innerWidth / 2;
    const y0 = from?.y ?? window.innerHeight * 0.45;
    const x1 = r ? r.left + r.width / 2 : window.innerWidth - 60;
    const y1 = r ? r.top + r.height / 2 : 30;
    setStyle(calm ? { left: x1, top: y1 + 26 } : ({ left: x0, top: y0, "--dx": `${x1 - x0}px`, "--dy": `${y1 - y0}px` } as React.CSSProperties));
    const tm = setTimeout(() => {
      const el = to.current;
      if (!el) return;
      el.classList.remove("xp-bump");
      void el.offsetWidth;
      el.classList.add("xp-bump");
    }, calm ? 0 : 650);
    return () => clearTimeout(tm);
  }, [from, to, calm]);
  if (!style) return null;
  return (
    <span className={`xp-fly ${calm ? "xp-fly-calm" : ""} ${under ? "xp-fly-under" : ""}`} style={style} aria-hidden data-testid="xp-fly">
      +{amount} XP
    </span>
  );
}

/** The tutor standing full-body on the scene's ground; `act` = a short body reaction. */
export function FullTutor({ id, pose, act, className, style }: { id: string; pose: Pose; act?: "place" | "wobble" | "cheer" | "run" | null; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`full-tutor ${act ? `ft-${act}` : ""} ${className ?? ""}`} style={style} aria-hidden data-testid="game-tutor" data-pose={pose}>
      <TutorPortrait id={id} pose={pose} frame="full" alt="" className="h-full w-full object-contain object-bottom" />
    </div>
  );
}

/** A speech bubble inside the scene (captions; no voice lines). */
export function Bubble({ children, className, tail = "left", testId }: { children: React.ReactNode; className?: string; tail?: "left" | "right" | "down"; testId?: string }) {
  return (
    <div className={`scene-bubble tail-${tail} ${className ?? ""}`} aria-hidden data-testid={testId}>
      {children}
    </div>
  );
}

export function EndCard({ title, line, best, record, xp, characterId, calm, onAgain, extra, hideTutor = false }: { title: string; line: string; best: number; record: boolean; xp: number; characterId: string; calm: boolean; onAgain: () => void; extra?: React.ReactNode; /** the scene already shows the tutor cheering */ hideTutor?: boolean }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (!calm) setBurst(Date.now() % 100000);
  }, [calm]);
  const body = (
    <>
      {/* behind the text: its own stacking layer under the title, line and buttons */}
      {!calm && (
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
          <Confetti burst={burst} />
        </div>
      )}
      {!hideTutor && (
        <div className="relative flex h-38 w-38 items-end justify-center">
          <span className="absolute inset-x-3 bottom-0 h-2 rounded-pill bg-line" aria-hidden />
          <FullTutor id={characterId} pose="cheer" act={calm ? null : "cheer"} className="relative h-38 w-30" />
        </div>
      )}
      {/* v4 GameWin (mockup project/GameWin.dc.html): title, one line, three stat tiles, the green button, a text link */}
      <div className="relative z-[1] t-h1 text-ink">{title}</div>
      {record && (
        <span className="relative z-[1] -mt-1 font-black text-xp-ink" role="status">
          {t.games.newRecord}
        </span>
      )}
      <div className="relative z-[1] t-body text-ink-2">{line}</div>
      {extra}
      <div className="relative z-[1] mt-2 grid w-full grid-cols-2 gap-2.5 text-left" data-testid="game-end-stats">
        <StatTile variant="card" tone="brand" icon="trophy" label={g4.kit.best} value={best} />
        <StatTile variant="card" tone="xp" icon="bolt" label="XP" value={`+${xp}`} />
      </div>
      <MainButton className="relative z-[1] mt-3" onClick={onAgain} autoFocus>
        {t.games.again}
      </MainButton>
      <GhostButton block tone="text" href="/games" className="relative z-[1]">
        {t.games.toGames}
      </GhostButton>
    </>
  );
  const cls = "relative flex flex-col items-center gap-2 overflow-visible text-center";
  return hideTutor ? (
    <div className={`${cls} pt-1`} role="status" data-testid="game-end">
      {body}
    </div>
  ) : (
    <Card tone="line" className={`${cls} mt-1 p-5`} role="status" data-testid="game-end">
      {body}
    </Card>
  );
}

/**
 * The answer tiles (ui <ChoiceTiles> / <ChoiceTile>): keys 1–4 answer (or select), and <GameVoice/> is mounted here
 * (a11y-hook: questions read aloud, "javob n" via the to2:voice event answers at once).
 *   v2blocks — chunky coloured blocks, 64 px (Blok minorasi, Tezkor hisob)
 *   v2cards  — white cards (Kasb sinovi, Qizil avtobus: select, then the screen's main button checks)
 * Every tile: data-testid="game-choice", data-state right/wrong after the answer, aria-label "n: answer[, state]".
 * The old v1 variants map onto these two (grid → cards, blocks / lanes → blocks with the key number).
 */
export function Choices({ choices, onPick, disabled, picked, correct, question, variant = "v2cards", onSelect, selected = null, cols, numbered = false }: {
  choices: string[];
  /** answer now (keys 1–4, voice "javob n", taps unless `onSelect`) */
  onPick: (i: number) => void;
  disabled: boolean;
  picked: number | null;
  correct: number | null;
  /** read aloud in voice-first mode */
  question?: string;
  variant?: "v2blocks" | "v2cards" | "grid" | "blocks" | "lanes";
  /** select-then-check screens (mockups 9, 10): a tap or a key only selects; the screen's main button answers.
   *  Voice answers (GameVoice) still answer at once — hands-free players can't press the button. */
  onSelect?: (i: number) => void;
  selected?: number | null;
  cols?: 2 | 3;
  /** show the 1–4 number on each tile (keys / voice "javob n") */
  numbered?: boolean;
}) {
  const block = variant === "v2blocks" || variant === "blocks" || variant === "lanes";
  const choose = onSelect ?? onPick;
  const stateOf = (i: number): ChoiceState => (picked == null ? (onSelect && selected === i ? "selected" : "idle") : i === correct ? "right" : i === picked ? "wrong" : "idle");
  const said: Partial<Record<ChoiceState, string>> = { right: ui.kit.stateRight, wrong: ui.kit.stateWrong };
  return (
    <>
      <ChoiceTiles count={choices.length} onPick={choose} disabled={disabled} cols={cols ?? (choices.length === 3 ? 3 : 2)}>
        {choices.map((c, i) => {
          const state = stateOf(i);
          return (
            <ChoiceTile
              key={`${i}-${c}`}
              variant={block ? "block" : "card"}
              index={i}
              state={state}
              showKey={numbered || variant === "blocks" || variant === "lanes"}
              selectable={!!onSelect}
              disabled={disabled}
              onClick={() => choose(i)}
              aria-label={`${i + 1}: ${c}${said[state] ? `, ${said[state]}` : ""}`}
              data-testid="game-choice"
            >
              {c}
            </ChoiceTile>
          );
        })}
      </ChoiceTiles>
      <GameVoice question={question} choices={choices} disabled={disabled} onPick={onPick} />
    </>
  );
}
