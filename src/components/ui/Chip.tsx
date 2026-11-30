import type { ComponentProps, ReactNode } from "react";

/** v1 pill chip (globals.css .chip); `soft` = small tinted variant for tags. New screens use <Pill>. */
export function Chip({ soft, className = "", ...rest }: ComponentProps<"span"> & { soft?: boolean }) {
  return <span className={`chip ${soft ? "chip-soft" : ""} ${className}`} {...rest} />;
}

/**
 * v2 status pill (globals.css .v2-pill): white, 40 px, on a scene panel or the paper ("6-qavat", "x3", "3 / 8").
 * Not interactive — it is information. Don't put aria-label on it (not allowed on a plain span): when the visible
 * icon + number alone aren't clear ("x3"), pass `srLabel` — screen readers then read that text instead of the visible one.
 * For a value that changes while playing and must be announced, pass role="status" (or "timer") yourself.
 * Colour: use `tone` — "warm" = flame (streak, a running timer), "red" = bus red (Qizil avtobus), "green" = success.
 * (.v2-pill sits in the components layer, so a Tailwind text-* utility would also win, but tones keep it on tokens.)
 */
export function Pill({ icon, tone = "default", srLabel, className = "", children, ...rest }: ComponentProps<"span"> & { icon?: ReactNode; tone?: "default" | "warm" | "red" | "green"; srLabel?: string }) {
  return (
    <span className={`v2-pill ${tone === "default" ? "" : tone} ${className}`} {...rest}>
      {icon}
      {srLabel ? (
        <>
          <span aria-hidden>{children}</span>
          <span className="sr-only">{srLabel}</span>
        </>
      ) : (
        children
      )}
    </span>
  );
}
