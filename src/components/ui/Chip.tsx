import type { ComponentProps, ReactNode } from "react";

/** v1 pill chip (globals.css .chip, restyled to v4: white, 2 px line, 3 px edge); `soft` = small brand-tinted tag.
 *  New screens use <Pill>. */
export function Chip({ soft, className = "", ...rest }: ComponentProps<"span"> & { soft?: boolean }) {
  return <span className={`chip ${soft ? "chip-soft" : ""} ${className}`} {...rest} />;
}

export type PillTone = "default" | "warm" | "red" | "green" | "xp" | "brand";

/**
 * v4 status pill / chip (globals.css .v2-pill) — information, not a button ("6-qavat", "x3", "3 / 8", "320").
 * surface "card" (default): white, 40 px, 2 px line border + 3 px edge — on the white ground.
 * surface "scene": 44 px, white 92 %, no border — floating over a painted scene (v4 Subject / Path header chips).
 * Colour with `tone`: "warm" = streak ink, "xp" = XP ink, "green" = success ink, "brand" = blue, "red" = bus red.
 * Don't put aria-label on it (not allowed on a plain span): when the visible icon + number alone aren't clear ("x3"),
 * pass `srLabel` — screen readers then read that text instead of the visible one. For a value that changes while
 * playing and must be announced, pass role="status" (or "timer") yourself.
 */
export function Pill({ icon, tone = "default", surface = "card", srLabel, className = "", children, ...rest }: ComponentProps<"span"> & { icon?: ReactNode; tone?: PillTone; surface?: "card" | "scene"; srLabel?: string }) {
  return (
    <span className={`v2-pill ${tone === "default" ? "" : tone} ${surface === "scene" ? "scene" : ""} ${className}`} {...rest}>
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
