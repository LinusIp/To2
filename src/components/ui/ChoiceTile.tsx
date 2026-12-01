"use client";
// Answer tiles, design v4 (v3ds choice() + the Tower blocks). Look = globals.css .v2-block / .v2-card (+ .choice-tile,
// .ui-ring, .ui-hover). Card = white tile, r16, edge border + 4 px edge: selected = blue, right = green, wrong = amber,
// dim (disabled, after the answer) = faint. Block = coloured (blue / orange / green / purple), selected = 4 px ink border.
//   <ChoiceTiles>   the 2-column group, number keys 1–4 pick (unless typing in a field)
//   <ChoiceTile>    one tile: variant "block" (index 0–3 → blue / orange / green / red, ≥ 64 px) or "card" (white)
// States: idle · selected (select-then-check games) · right · wrong · disabled. Wrong is amber — never a red error.
// The state is also said in words for screen readers.
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";
import type { AnswerIndex } from "@/config/tokens";
import { choiceKey, MODAL_SELECTOR, type KeyLike } from "./keys";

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

/** A 2-column group of tiles with keyboard 1–4 → onPick(index) (ignored while typing in a field or while a modal sheet
 *  is open over the tiles). Render <ChoiceTile>s as children. */
export function ChoiceTiles({ count, onPick, disabled, label = ui.kit.choicesLabel, cols = 2, className = "", children }: { count: number; onPick: (i: number) => void; disabled?: boolean; label?: string; cols?: 2 | 3; className?: string; children: ReactNode }) {
  const group = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // not while typing, not while a modal sheet is open over the tiles (keys.ts choiceKey)
      const i = choiceKey(e as unknown as KeyLike, { count, disabled, modalOpen: !!document.querySelector(MODAL_SELECTOR), insideModal: !!group.current?.closest(MODAL_SELECTOR) });
      if (i == null) return;
      e.preventDefault();
      pick.current(i);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [count, disabled]);
  return (
    <div ref={group} role="group" aria-label={label} className={`grid gap-stack ${cols === 3 ? "grid-cols-3" : "grid-cols-2"} ${className}`}>
      {children}
    </div>
  );
}
