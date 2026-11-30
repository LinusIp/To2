"use client";
// v2 segmented control (mockup 13: "Qo'lyozma | Bosma"): a radiogroup on a pill track; the selected segment is white with
// the press shadow. Keyboard: arrows / Home / End move AND select (roving tabindex, one Tab stop). ≥ 44 px segments.
import { useRef, type KeyboardEvent } from "react";
import { segmentKey } from "./keys";

export function SegmentedControl({ options, value, onChange, label }: { options: { value: string; label: string }[]; value: string; onChange(v: string): void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = Math.max(0, options.findIndex((o) => o.value === value));
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const to = segmentKey(e.key, cur, options.length);
    if (to == null) return;
    e.preventDefault();
    onChange(options[to].value);
    refs.current[to]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="segmented">
      {options.map((o, i) => {
        const on = i === cur;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={onKey}
            className="segment ui-ring"
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
