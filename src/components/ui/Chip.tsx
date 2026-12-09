import Link from "next/link";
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

/* ───────────── v5 ───────────── */

/**
 * v5 filter pill: 40 px white with a 1 px line (44 px hit area); `active` = ink with white text. A button with
 * aria-pressed, or — with `href` — a link with aria-current="page". `count` is shown after a middle dot ("Hammasi · 10").
 * Put a row of them in <FilterRow label="…">.
 */
export function FilterPill({ active = false, count, href, onClick, icon, className = "", children }: { active?: boolean; count?: number; href?: string; onClick?: () => void; icon?: ReactNode; className?: string; children: ReactNode }) {
  const c = `v5-pill ui-ring no-underline ${className}`.trim();
  // one text run, as in the mockup ("Hammasi · 10")
  const inner = (
    <>
      {icon}
      <span>
        {children}
        {count != null && <> · {count}</>}
      </span>
    </>
  );
  if (href)
    return (
      <Link href={href} className={c} aria-current={active ? "page" : undefined} onClick={onClick}>
        {inner}
      </Link>
    );
  return (
    <button type="button" className={c} aria-pressed={active} onClick={onClick}>
      {inner}
    </button>
  );
}

/** a horizontally scrolling row of FilterPills (8 px gap), named for screen readers */
export function FilterRow({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className={`no-scrollbar -mx-gutter flex gap-2 overflow-x-auto px-gutter py-0.5 ${className}`}>
      {children}
    </div>
  );
}

/** v5 info pill (not a button): "⚡ 1 031", "Matematika ▾" look — white + 1 px line, Outfit 600 15 */
export function InfoPill({ icon, size = "md", className = "", children, ...rest }: ComponentProps<"span"> & { icon?: ReactNode; /** "sm" = the 30 px pill (.week .head .pill) */ size?: "md" | "sm" }) {
  return (
    <span className={`v5-pill ${size === "sm" ? "sm" : ""} ${className}`.trim()} {...rest}>
      {icon}
      {children}
    </span>
  );
}
