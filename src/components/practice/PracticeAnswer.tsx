"use client";
// The answer area of the practice screen (docs/mockups/v2/6-mashq.png + the user's decision of 30 Nov):
//   • the problem has choices → 2×2 white ChoiceTiles (tap = select, keys 1–4 select, the screen's "Tekshir" checks;
//     long answers get one column)
//   • a free number / fraction answer → the big NumberKeypad
//   • an expression answer ("7x + 3") → the same answer box with the phone's own keyboard (the keypad has no letters)
// Controlled: the page owns the value and the feedback, because voice answers (QuizA11y) skip this component.
// Wrong is soft (tan tile / tan box), right is green; nothing turns red.
import { useEffect } from "react";
import type { Expect } from "@/lib/ai/schema";
import { uzDecimal } from "@/lib/format/uzNum";
import { ChoiceTile, ChoiceTiles, type ChoiceState } from "@/components/ui/ChoiceTile";
import { t } from "@/i18n/uz";
import NumberKeypad from "./NumberKeypad";

/** what the answer area looks like for this problem */
export function answerMode(expect: Expect): "tiles" | "keypad" | "text" {
  if (expect.kind === "choice" && expect.choices?.length) return "tiles";
  return expect.kind === "expression" ? "text" : "keypad";
}

export default function PracticeAnswer({
  expect,
  value,
  onChange,
  wrongs,
  right,
  locked,
  shake,
  onEnter,
}: {
  expect: Expect;
  /** keypad text, or the selected choice */
  value: string;
  onChange: (v: string) => void;
  /** answers already given wrong for this question */
  wrongs: readonly string[];
  /** the answer to show as right (after a right answer, or "Ko‘rsatib ber") */
  right: string | null;
  /** no more input (right / revealed / checking) */
  locked: boolean;
  /** the last check was wrong and nothing was changed since: the box shows the soft wrong state */
  shake: boolean;
  /** Enter with a tile selected (keyboard users): check it */
  onEnter: () => void;
}) {
  const mode = answerMode(expect);
  const choices = expect.choices ?? [];

  // Enter checks the selected tile (the keypad box sits inside the page's <form>, so Enter there submits natively)
  useEffect(() => {
    if (mode !== "tiles") return;
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || locked || !value) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA" || tag === "A") return;
      e.preventDefault();
      onEnter();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [mode, locked, value, onEnter]);

  if (mode === "tiles") {
    const len = Math.max(...choices.map((c) => uzDecimal(c).length));
    const grid = choices.length <= 4 && len <= 12; // "Hech biriga" still fits a half-width tile
    const big = grid && len <= 6; // numbers and fractions: the mockup's big digits
    const stateOf = (c: string): ChoiceState => (right === c ? "right" : value === c && !locked ? "selected" : wrongs.includes(c) ? "wrong" : "idle");
    return (
      <ChoiceTiles count={choices.length} disabled={locked} label={t.lesson.choose} onPick={(i) => choices[i] !== undefined && onChange(choices[i])} className={grid ? "" : "grid-cols-1!"}>
        {choices.map((c, i) => (
          <ChoiceTile
            key={c}
            variant="card"
            index={i}
            selectable
            state={stateOf(c)}
            // the mockup shows no key numbers; keys 1–4 still pick (ChoiceTiles)
            showKey={false}
            aria-disabled={locked || undefined}
            onClick={() => !locked && onChange(c)}
            className={`min-h-18! ${big ? "text-h1!" : "px-3! text-h3!"} ${right != null && stateOf(c) === "idle" ? "opacity-45" : ""}`}
          >
            {uzDecimal(c)}
          </ChoiceTile>
        ))}
      </ChoiceTiles>
    );
  }

  return (
    <NumberKeypad
      value={right ?? value}
      onChange={onChange}
      prompt={expect.prompt}
      state={right ? "right" : shake ? "wrong" : "idle"}
      disabled={locked}
      keys={mode === "keypad"}
    />
  );
}
