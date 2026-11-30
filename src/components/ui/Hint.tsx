// v2 hint line under a question (globals.css .v2-hint), mockups 8 / 9 / 10:
//   tone "tip"   = encouragement / goal (soft green, trophy icon)
//   tone "soft"  = after a miss: a friendly nudge (warm tan, bulb icon) — never a red error
//   tone "plain" = a quiet line on the paper (bulb icon, muted text)
// `live` makes it a polite live region, so a hint that appears after an answer is read out.
import type { ComponentProps, ReactNode } from "react";
import { BulbIcon, TrophyLineIcon } from "./icons";

export type HintTone = "tip" | "soft" | "plain";

export function Hint({ tone = "tip", icon, live, className = "", children, ...rest }: ComponentProps<"div"> & { tone?: HintTone; icon?: ReactNode | false; live?: boolean }) {
  const Icon = tone === "tip" ? TrophyLineIcon : BulbIcon;
  return (
    <div className={`v2-hint ${tone} ${className}`} role={live ? "status" : undefined} aria-live={live ? "polite" : undefined} {...rest}>
      {icon !== false && <span className="mt-px flex-none">{icon ?? <Icon size={20} />}</span>}
      <span className="min-w-0">{children}</span>
    </div>
  );
}
