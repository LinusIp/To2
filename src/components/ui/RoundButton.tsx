// The 44 px icon button (globals.css .v2-exit) with any icon: back, ✕, search, replay, sound, more…
//   tone "scene" (default): a white circle with a 3 px shadow edge — over a painted scene / game panel (v4 rbtn)
//   tone "plain": no box, muted icon — in a white header or next to a progress bar (v4 ibtn)
//   tone "boxed": a white rounded square with an edge border, ink icon — "hear the voice" next to a tutor row
//   v5: tone "line": a white 44 px circle with a 1 px line (the one circle action right of a screen title);
//       tone "ink": a black 44 px circle with a white icon (on a colour card / the ask bar)
// A link with `href` (client navigation), otherwise a button with `onClick`. `pressed` makes it a toggle (aria-pressed,
// e.g. sound on/off → brand-soft). `label` is the accessible name + tooltip. Focus ring: ink, or `ring="gold"` on dark panels.
// ExitButton is this with a ✕.
import Link from "next/link";
import type { CSSProperties, MouseEventHandler, ReactNode } from "react";

export type RoundTone = "scene" | "plain" | "boxed" | "line" | "ink";

export type RoundButtonProps = {
  icon: ReactNode;
  label: string;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  /** a toggle's state → aria-pressed (buttons only) */
  pressed?: boolean;
  ring?: "ink" | "gold";
  tone?: RoundTone;
  className?: string;
  testId?: string;
  [dataAttr: `data-${string}`]: string | undefined;
};

export function RoundButton({ icon, label, href, onClick, pressed, ring = "ink", tone = "scene", className = "", testId, ...data }: RoundButtonProps) {
  const c = `v2-exit ${tone === "scene" ? "" : tone} ui-ring ui-hover no-underline ${className}`;
  const style = ring === "gold" ? ({ ["--ring" as string]: "var(--color-xp)" } as CSSProperties) : undefined;
  if (href)
    return (
      <Link href={href} onClick={onClick} aria-label={label} title={label} className={c} style={style} data-testid={testId} {...data}>
        {icon}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed} className={`${c} border-0`} style={style} data-testid={testId} {...data}>
      {icon}
    </button>
  );
}
