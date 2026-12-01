// v4 hint box (globals.css .v2-hint), r14:
//   tone "tip"   = encouragement / goal (success-soft, trophy icon)
//   tone "soft"  = after a miss: a friendly nudge (amber wrong-soft, bulb icon) — never a red error
//   tone "note"  = a quiet info box on ground-2 with a brand icon (v4 OnbGoal "Har kuni shu vaqtda eslatamiz…")
//   tone "plain" = a quiet line on the ground (bulb icon, muted text)
// `live` makes it a polite live region, so a hint that appears after an answer is read out.
import type { ComponentProps, ReactNode } from "react";
import { BulbIcon, Icon, TrophyLineIcon } from "./icons";

export type HintTone = "tip" | "soft" | "note" | "plain";

export function Hint({ tone = "tip", icon, live, className = "", children, ...rest }: ComponentProps<"div"> & { tone?: HintTone; icon?: ReactNode | false; live?: boolean }) {
  const fallback = tone === "tip" ? <TrophyLineIcon size={20} /> : tone === "note" ? <Icon name="bell" size={20} strokeWidth={2.4} /> : <BulbIcon size={20} />;
  return (
    <div className={`v2-hint ${tone} ${className}`} role={live ? "status" : undefined} aria-live={live ? "polite" : undefined} {...rest}>
      {icon !== false && <span className="mt-px flex-none">{icon ?? fallback}</span>}
      <span className="min-w-0">{children}</span>
    </div>
  );
}
