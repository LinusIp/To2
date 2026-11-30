import type { ComponentProps, ReactNode } from "react";

/** v1 pill chip (globals.css .chip); `soft` = small tinted variant for tags. New screens use <Pill>. */
export function Chip({ soft, className = "", ...rest }: ComponentProps<"span"> & { soft?: boolean }) {
  return <span className={`chip ${soft ? "chip-soft" : ""} ${className}`} {...rest} />;
}

/**
 * v2 status pill (globals.css .v2-pill): white, 40 px, on a scene panel or the paper ("6-qavat", "x3", "3 / 8").
 * Not interactive — it is information. Give it `aria-label` when the icon/number alone isn't clear.
 * tone "warm" = flame text (streaks, a running timer).
 */
export function Pill({ icon, tone = "default", className = "", children, ...rest }: ComponentProps<"span"> & { icon?: ReactNode; tone?: "default" | "warm" }) {
  return (
    <span className={`v2-pill ${tone === "warm" ? "warm" : ""} ${className}`} {...rest}>
      {icon}
      {children}
    </span>
  );
}
