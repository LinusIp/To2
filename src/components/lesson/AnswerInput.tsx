"use client";
// Answer box for the lesson and the diagnostic (the practice screen has its own: src/components/practice/PracticeAnswer
// with ChoiceTiles + the number keypad). Buddy v2 look on the shared tokens: big choice cards in a 2×2 grid (one column
// when the answers are long), or a big answer field; ONE green "Tekshir" MainButton.
// The options stay role="radio" (letters A–D in the name) because voice answers and the lesson scripts/tests use them.
// A wrong pick never turns red: a warm tan edge + a gentle shake (off with reduced motion / calm mode).
import { uzDecimal } from "@/lib/format/uzNum";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Expect } from "@/lib/ai/schema";
import { t } from "@/i18n/uz";
import { MainButton } from "@/components/ui/Button";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function AnswerInput({
  expect,
  onSubmit,
  disabled,
  autoFocus = true,
  wrong = false,
  fill = false,
  aboveAction,
}: {
  expect: Expect;
  onSubmit: (v: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  /** shake the picked option */
  wrong?: boolean;
  /** stretch to the parent's height and keep the button at the bottom */
  fill?: boolean;
  /** shown right above the green button (e.g. a hint banner) */
  aboveAction?: ReactNode;
}) {
  const [v, setV] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setV("");
    setPick(null);
    if (autoFocus && typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches) ref.current?.focus();
  }, [expect, autoFocus]);

  const root = `flex flex-col gap-stack ${fill ? "flex-1" : ""}`;
  const action = (submitType: "button" | "submit", enabled: boolean, onClick?: () => void) => (
    <div className={`flex flex-col gap-stack ${fill ? "mt-auto pt-2" : ""}`}>
      {aboveAction}
      <MainButton type={submitType} disabled={disabled || !enabled} onClick={onClick}>
        {t.lesson.check}
      </MainButton>
    </div>
  );

  if (expect.kind === "choice" && expect.choices?.length) {
    const grid = expect.choices.length <= 4 && expect.choices.every((c) => uzDecimal(c).length <= 9);
    return (
      <div className={root}>
        <div role="radiogroup" aria-label={t.lesson.choose} className={grid ? "grid grid-cols-2 gap-stack" : "flex flex-col gap-2.5"}>
          {expect.choices.map((c, i) => {
            const on = pick === c;
            const bad = wrong && on;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                onClick={() => setPick(c)}
                className={`ui-ring relative flex min-h-tile items-center rounded-sm border-2 px-4 py-3 text-left transition-[transform,box-shadow,background] duration-100 active:translate-y-1 ${grid ? "justify-center" : "gap-3"} ${
                  bad
                    ? "border-soft-wrong bg-soft-wrong-bg shadow-[0_var(--press-md)_0_var(--color-soft-wrong)] motion-safe:animate-[shake_.35s]"
                    : on
                      ? "border-success bg-success-soft text-success shadow-[0_var(--press-md)_0_var(--color-success)]"
                      : "border-line bg-card shadow-press-edge"
                }`}
              >
                {/* the letter stays in the accessible name ("A 6") for voice answers and the tests */}
                <i className={`not-italic ${grid ? "absolute top-2 left-3 text-caption" : "grid h-8 w-8 flex-none place-items-center rounded-xl bg-paper text-small"} font-black text-mut`}>{LETTERS[i]}</i>
                <span className={`font-head font-black ${grid ? "text-choice" : "text-h3"}`}>{uzDecimal(c)}</span>
              </button>
            );
          })}
        </div>
        {action("button", !!pick, () => pick && onSubmit(pick))}
      </div>
    );
  }

  const prompt = expect.prompt ?? "";
  const m = prompt.match(/^(.*?)\?(.*)$/);
  const before = m ? m[1].trim() : prompt;
  const after = m ? m[2].trim() : "";

  return (
    <form
      className={root}
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onSubmit(v.trim());
      }}
    >
      <div className="flex items-center gap-3">
        {before && (
          <label htmlFor="ans" className="font-head text-choice-card font-black whitespace-nowrap">
            {uzDecimal(before)}
          </label>
        )}
        <input
          ref={ref}
          id="ans"
          value={v}
          onChange={(e) => setV(e.target.value)}
          inputMode={expect.kind === "number" ? "decimal" : "text"}
          autoComplete="off"
          placeholder="?"
          disabled={disabled}
          aria-label={t.lesson.answer}
          className={`h-16 min-w-0 flex-1 rounded-sm border-2 bg-card px-4 text-center font-head text-h1 font-black text-ink shadow-press-edge outline-none placeholder:text-faint focus:border-cta focus:shadow-[0_var(--press-md)_0_var(--color-cta)] ${wrong ? "border-soft-wrong motion-safe:animate-[shake_.35s]" : "border-line"}`}
        />
        {after && <span className="font-head text-choice-card font-black whitespace-nowrap">{uzDecimal(after)}</span>}
      </div>
      {action("submit", !!v.trim())}
    </form>
  );
}
