"use client";
// Answer box (lesson + practice), Buddy v2 (docs/mockups/v2/6-mashq.png): big choice cards in a 2×2 grid
// (one column when the answers are long), or a big answer field; ONE green "Tekshir" button.
// A wrong pick never turns red: a warm tan edge + a gentle shake (off with reduced motion / calm).
import { uzDecimal } from "@/lib/format/uzNum";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Expect } from "@/lib/ai/schema";
import { t } from "@/i18n/uz";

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
  /** stretch to the parent's height and keep the button at the bottom (practice screen) */
  fill?: boolean;
  /** shown right above the green button (practice: the hint / "Barakalla!" banner) */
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

  const root = `flex flex-col gap-3 ${fill ? "flex-1" : ""}`;
  const action = (submitType: "button" | "submit", enabled: boolean, onClick?: () => void) => (
    <div className={`flex flex-col gap-3 ${fill ? "mt-auto pt-2" : ""}`}>
      {aboveAction}
      <button type={submitType} className="btn btn-primary w-full" disabled={disabled || !enabled} onClick={onClick}>
        {t.lesson.check}
      </button>
    </div>
  );

  if (expect.kind === "choice" && expect.choices?.length) {
    const grid = expect.choices.length <= 4 && expect.choices.every((c) => uzDecimal(c).length <= 9);
    return (
      <div className={root}>
        <div role="radiogroup" aria-label={t.lesson.choose} className={grid ? "grid grid-cols-2 gap-3" : "flex flex-col gap-2.5"}>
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
                className={`relative flex min-h-[68px] items-center rounded-[20px] border-2 px-4 py-3 text-left transition-[transform,box-shadow,background] duration-100 active:translate-y-[3px] ${grid ? "justify-center" : "gap-3"} ${
                  bad
                    ? "motion-safe:animate-[shake_.35s] border-tan bg-[#fff6e8] shadow-[0_4px_0_#e7b472]"
                    : on
                      ? "border-cta bg-[#e4efe1] text-cta-pressed shadow-[0_4px_0_var(--color-cta)]"
                      : "border-line bg-white shadow-[0_4px_0_#efe5d6]"
                }`}
              >
                {/* the letter stays in the accessible name ("A 6") for voice answers and the tests */}
                <i className={`not-italic ${grid ? "absolute top-2 left-3 text-[12px]" : "grid h-8 w-8 flex-none place-items-center rounded-[10px] bg-paper text-[14px]"} font-black text-mut`}>{LETTERS[i]}</i>
                <span className={`font-head font-black ${grid ? "text-[26px]" : "text-[19px]"}`}>{uzDecimal(c)}</span>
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
          <label htmlFor="ans" className="font-head text-[24px] font-black whitespace-nowrap">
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
          className={`h-16 min-w-0 flex-1 rounded-[20px] border-2 bg-white px-4 text-center font-head text-[28px] font-black text-ink shadow-[0_4px_0_#efe5d6] outline-none placeholder:text-[#c9bfae] focus:border-cta focus:shadow-[0_4px_0_var(--color-cta)] ${wrong ? "motion-safe:animate-[shake_.35s] border-tan" : "border-line"}`}
        />
        {after && <span className="font-head text-[24px] font-black whitespace-nowrap">{uzDecimal(after)}</span>}
      </div>
      {action("submit", !!v.trim())}
    </form>
  );
}
