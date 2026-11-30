// The round white ✕ (globals.css .v2-exit, 48 px) at the top-left of a game / full-screen flow. Screens with it hide the
// tab bar. A link by default (`href`, client navigation); pass `onClick` without `href` for a button.
// Focus ring: ink (light backgrounds) or `ring="gold"` on dark scene panels (navy, chalkboard).
import Link from "next/link";
import type { CSSProperties, MouseEventHandler } from "react";
import { ui } from "@/i18n/uz-ui";
import { CloseIcon } from "./icons";

export function ExitButton({
  href,
  onClick,
  label = ui.kit.exit,
  ring = "ink",
  className = "",
  testId,
  ...data
}: {
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  /** what the ✕ does, said by screen readers and shown as a tooltip */
  label?: string;
  ring?: "ink" | "gold";
  className?: string;
  testId?: string;
  [dataAttr: `data-${string}`]: string | undefined;
}) {
  const c = `v2-exit ui-ring ui-hover no-underline ${className}`;
  const style = ring === "gold" ? ({ ["--ring" as string]: "var(--color-gold)" } as CSSProperties) : undefined;
  if (href)
    return (
      <Link href={href} onClick={onClick} aria-label={label} title={label} className={c} style={style} data-testid={testId} {...data}>
        <CloseIcon />
      </Link>
    );
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`${c} border-0`} style={style} data-testid={testId} {...data}>
      <CloseIcon />
    </button>
  );
}
