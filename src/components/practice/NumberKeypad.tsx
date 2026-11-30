"use client";
// Big number keypad for free answers (practice, user decision on docs/mockups/v2/6-mashq.png): an answer box + 14 keys
// (digits, "/", "−", ",", backspace) in a 4-column grid. The "Tekshir" button is NOT here: it is the screen's ONE
// MainButton, so wrap this in the <form> that owns it (Enter in the box submits that form).
// The box is a real <input> (label "Javobing") with inputMode="none": phones don't open their own keyboard, while a
// physical keyboard, voice input and the e2e tests can still type into it; typed text goes through the same rules
// (keypad.ts). The answer is checked by mathjs on the server, never here.
// States: idle · wrong (warm tan + a short shake, never red) · right (green). The shake is off under reduced motion
// and calm mode (globals.css html[data-calm]).
import { useEffect, useRef } from "react";
import { t } from "@/i18n/uz";
import { ui } from "@/i18n/uz-ui";
import { uzDecimal } from "@/lib/format/uzNum";
import { GhostButton } from "@/components/ui/Button";
import { BackspaceIcon } from "@/components/ui/icons";
import { KEYPAD_ROWS, applyKey, keyLabel, sanitizeTyped, type KeypadKey } from "./keypad";

export type KeypadState = "idle" | "wrong" | "right";

const BOX: Record<KeypadState, string> = {
  idle: "border-line bg-card text-ink shadow-press-line focus:border-cta",
  wrong: "border-soft-wrong bg-soft-wrong-bg text-ink shadow-[0_var(--press-lg)_0_var(--color-soft-wrong)] motion-safe:animate-[shake_.35s]",
  right: "border-success bg-success-soft text-success shadow-[0_var(--press-lg)_0_var(--color-success)]",
};

const names = { slash: ui.practice.keySlash, minus: ui.practice.keyMinus, comma: ui.practice.keyComma, back: ui.practice.keyBack };

export default function NumberKeypad({
  value,
  onChange,
  prompt,
  state = "idle",
  disabled,
  keys = true,
  autoFocus = true,
}: {
  value: string;
  onChange: (v: string) => void;
  /** e.g. "1/3 = ?/6": the box takes the place of "?" */
  prompt?: string;
  state?: KeypadState;
  disabled?: boolean;
  /** false = only the box with the phone's own keyboard (expression answers like "7x + 3" need letters) */
  keys?: boolean;
  autoFocus?: boolean;
}) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // desktop only: on phones a focused box would scroll the page and (for `keys={false}`) open the keyboard
    if (autoFocus && window.matchMedia("(min-width: 768px)").matches) box.current?.focus();
  }, [autoFocus]);

  const m = (prompt ?? "").match(/^(.*?)\?(.*)$/);
  const before = m ? m[1].trim() : "";
  const after = m ? m[2].trim() : "";
  const press = (k: KeypadKey) => {
    if (disabled) return;
    onChange(applyKey(value, k));
  };

  return (
    <div className="flex flex-col gap-stack">
      <div className="flex items-center justify-center gap-3">
        {before && (
          <label htmlFor="ans" className="t-h1 whitespace-nowrap text-ink">
            {uzDecimal(before)}
          </label>
        )}
        <input
          ref={box}
          id="ans"
          value={keys ? uzDecimal(value) : value}
          onChange={(e) => onChange(keys ? sanitizeTyped(e.target.value) : e.target.value)}
          inputMode={keys ? "none" : "text"}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          placeholder="?"
          disabled={disabled && state !== "right"}
          readOnly={disabled}
          aria-label={t.lesson.answer}
          data-state={state}
          data-testid="keypad-display"
          className={`h-tile min-w-0 flex-1 rounded-sm border-2 px-4 text-center font-head text-h1 font-black outline-none placeholder:text-faint ${BOX[state]}`}
        />
        {after && <span className="t-h1 whitespace-nowrap text-ink">{uzDecimal(after)}</span>}
      </div>

      {keys && (
        <div role="group" aria-label={ui.practice.keypad} className="grid grid-cols-4 gap-2" data-testid="keypad">
          {KEYPAD_ROWS.flat().map((k) => (
            <GhostButton
              key={k}
              block
              disabled={disabled}
              aria-label={keyLabel(k, names)}
              data-key={k}
              onClick={() => press(k)}
              // a key press must not move focus away from the box on desktop (Enter still submits)
              onMouseDown={(e) => e.preventDefault()}
              className={`min-h-tap-lg! rounded-tile! px-0! text-choice-card! select-none ${k === "0" || k === "back" ? "col-span-2" : ""}`}
            >
              {k === "back" ? <BackspaceIcon size={28} className="mx-auto block" /> : <span aria-hidden>{k}</span>}
            </GhostButton>
          ))}
        </div>
      )}
    </div>
  );
}
