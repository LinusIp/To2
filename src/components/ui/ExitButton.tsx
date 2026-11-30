// The round white ✕ (48 px) at the top-left of a game / full-screen flow — a RoundButton with CloseIcon. Screens with it
// hide the tab bar. A link by default (`href`, client navigation); pass `onClick` without `href` for a button.
// Focus ring: ink (light backgrounds) or `ring="gold"` on dark scene panels (navy, chalkboard).
import type { MouseEventHandler } from "react";
import { ui } from "@/i18n/uz-ui";
import { CloseIcon } from "./icons";
import { RoundButton } from "./RoundButton";

export function ExitButton({
  label = ui.kit.exit,
  ...rest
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
  return <RoundButton icon={<CloseIcon />} label={label} {...rest} />;
}
