// The ✕ (44 px) at the top-left of a game / lesson / practice flow — a RoundButton with CloseIcon. Screens with it hide
// the tab bar. tone "scene" (default) = white circle over a painted scene; "plain" = a muted ✕ next to a progress bar on
// the white ground (v4 Q / LessonHeader). A link by default (`href`, client navigation); pass `onClick` without `href`
// for a button. Focus ring: ink (light backgrounds) or `ring="gold"` on dark scene panels (navy, chalkboard).
import type { MouseEventHandler } from "react";
import { ui } from "@/i18n/uz-ui";
import { CloseIcon } from "./icons";
import { RoundButton, type RoundTone } from "./RoundButton";

export function ExitButton({
  label = ui.kit.exit,
  tone = "scene",
  ...rest
}: {
  href?: string;
  onClick?: MouseEventHandler<HTMLElement>;
  /** what the ✕ does, said by screen readers and shown as a tooltip */
  label?: string;
  ring?: "ink" | "gold";
  tone?: RoundTone;
  className?: string;
  testId?: string;
  [dataAttr: `data-${string}`]: string | undefined;
}) {
  return <RoundButton icon={<CloseIcon size={tone === "plain" ? 26 : 22} />} label={label} tone={tone} {...rest} />;
}
