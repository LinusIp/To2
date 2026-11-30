// The 48 px round white button (globals.css .v2-exit look) with any icon: back, search, replay, sound…
// A link with `href` (client navigation), otherwise a button with `onClick`. `pressed` makes it a toggle (aria-pressed,
// e.g. sound on/off). `label` is the accessible name + tooltip. Focus ring: ink, or `ring="gold"` on dark panels.
// ExitButton is this with a ✕.
import Link from "next/link";
import type { CSSProperties, MouseEventHandler, ReactNode } from "react";

export type RoundButtonProps = {
  icon: ReactNode;
  label: string;
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  /** a toggle's state → aria-pressed (buttons only) */
  pressed?: boolean;
  ring?: "ink" | "gold";
  className?: string;
  testId?: string;
  [dataAttr: `data-${string}`]: string | undefined;
};

export function RoundButton({ icon, label, href, onClick, pressed, ring = "ink", className = "", testId, ...data }: RoundButtonProps) {
  const c = `v2-exit ui-ring ui-hover no-underline ${className}`;
  const style = ring === "gold" ? ({ ["--ring" as string]: "var(--color-gold)" } as CSSProperties) : undefined;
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
