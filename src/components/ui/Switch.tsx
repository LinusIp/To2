"use client";
// v2 on/off row (screens 12 / 13, /settings): the whole row is one role="switch" button (≥ 56 px), label + optional
// description on the left, the track on the right (globals.css .switch: off = light tan track, on = cta green; the knob
// slides, no motion in calm / reduced motion). Focus ring: .ui-ring.
import { useId } from "react";

export function Switch({ checked, onChange, label, description, disabled, id }: { checked: boolean; onChange(checked: boolean): void; label: string; description?: string; disabled?: boolean; id?: string }) {
  const auto = useId();
  const base = id ?? `sw${auto.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${base}-l`}
      aria-describedby={description ? `${base}-d` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="ui-ring flex min-h-tap-lg w-full cursor-pointer items-center gap-stack rounded-tile border-0 bg-transparent px-1 py-2 text-left font-[inherit] text-ink disabled:cursor-not-allowed disabled:opacity-55"
    >
      <span className="min-w-0 flex-1">
        <span id={`${base}-l`} className="block text-body font-extrabold">
          {label}
        </span>
        {description && (
          <span id={`${base}-d`} className="mt-0.5 block text-small font-bold text-mut">
            {description}
          </span>
        )}
      </span>
      <span className="switch" data-on={checked} aria-hidden />
    </button>
  );
}
