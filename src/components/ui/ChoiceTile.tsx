"use client";
// Answer tiles (docs/mockups/v2: 8 Blok minorasi, 9b Tezkor hisob = coloured blocks; 9 Qizil avtobus, 10 Kasb sinovi =
// white cards). Look = globals.css .v2-block / .v2-card (+ .choice-tile, .ui-ring, .ui-hover).
//   <ChoiceTiles>   the 2-column group, number keys 1–4 pick (unless typing in a field)
//   <ChoiceTile>    one tile: variant "block" (index 0–3 → blue / orange / green / red, ≥ 64 px) or "card" (white)
// States: idle · selected (select-then-check games) · right · wrong · disabled. Wrong is soft (faded block / tan card) —
// never a red error. The state is also said in words for screen readers.
import { useEffect, type ComponentProps, type ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import type { AnswerIndex } from "@/config/tokens";

export type ChoiceState = "idle" | "selected" | "right" | "wrong";

export type ChoiceTileProps = Omit<ComponentProps<"button">, "children"> & {
  variant?: "block" | "card";
  /** position 0–3: the block colour and the number key (index + 1) */
  index: number;
  state?: ChoiceState;
  /** show the small number key in the corner (keyboard 1–4). Default: true */
  showKey?: boolean;
  /** true in select-then-check games: the tile reports aria-pressed (selected or not) */
  selectable?: boolean;
  children: ReactNode;
};

const STATE_SR: Record<ChoiceState, string | null> = { idle: null, selected: ui.kit.stateSelected, right: ui.kit.stateRight, wrong: ui.kit.stateWrong };

export function ChoiceTile({ variant = "block", index, state = "idle", showKey = true, selectable, disabled, className = "", children, type = "button", ...rest }: ChoiceTileProps) {
  const i = (((index % 4) + 4) % 4) as AnswerIndex;
  const sr = STATE_SR[state];
  return (
    <button
      type={type}
      className={`game-choice ${variant === "block" ? "v2-block" : "v2-card"} choice-tile ui-ring ui-hover px-2 ${className}`}
      data-i={i}
      data-state={state === "right" || state === "wrong" ? state : undefined}
      data-dim={disabled && (state === "idle" || state === "selected") ? "" : undefined}
      aria-pressed={selectable ? state === "selected" : undefined}
      disabled={disabled}
      {...rest}
    >
      {showKey && (
        <span className="choice-key" aria-hidden>
          {index + 1}
        </span>
      )}
      <span className="choice-text">{children}</span>
      {sr && state !== "selected" && <span className="sr-only">, {sr}</span>}
    </button>
  );
}

/** A 2-column group of tiles with keyboard 1–4 → onPick(index). Render <ChoiceTile>s as children. */
export function ChoiceTiles({ count, onPick, disabled, label = ui.kit.choicesLabel, cols = 2, className = "", children }: { count: number; onPick: (i: number) => void; disabled?: boolean; label?: string; cols?: 2 | 3; className?: string; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (disabled || e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < Math.min(count, 4)) {
        e.preventDefault();
        onPick(i);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [count, disabled, onPick]);
  return (
    <div role="group" aria-label={label} className={`grid gap-stack ${cols === 3 ? "grid-cols-3" : "grid-cols-2"} ${className}`}>
      {children}
    </div>
  );
}
