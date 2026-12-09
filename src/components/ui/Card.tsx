// Cards (v5): white, r28, a 1 px line, flat (globals.css .card). `press` = tappable: scales to 0.97 on press
// (.card-press). Tones "white" (default) and "line" are the same card. Coloured cards are <BentoCard> (./Bento).
import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

export type CardTone = "white" | "line";
const TONE: Record<CardTone, string> = { white: "", line: "card-line" };

export function Card({ press, tone = "white", className = "", ...rest }: ComponentProps<"div"> & { press?: boolean; tone?: CardTone }) {
  return <div className={`card ${TONE[tone]} ${press ? "card-press" : ""} ${className}`} {...rest} />;
}

/** A whole card that is a link (tappable: lifts on hover, sinks on press, focus ring). */
export function LinkCard({ tone = "white", className = "", ...rest }: ComponentProps<typeof Link> & { tone?: CardTone }) {
  return <Link className={`card ${TONE[tone]} card-press ui-ring no-underline ${className}`} {...rest} />;
}

/** Flat accent header strip (no gradient washes — CLAUDE.md §10). */
export function CardHeader({ color = "var(--color-teal)", className = "", children, style }: { color?: string; className?: string; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`card-head ${className}`} style={{ ["--hd" as string]: color, ...style }}>
      {children}
    </div>
  );
}

/** Rounded-square icon tile in an accent colour (v4; v5 screens use <IconChip> from ./Bento). */
export function IconTile({ color = "var(--color-teal)", size = 48, children, className = "" }: { color?: string; size?: number; children: ReactNode; className?: string }) {
  return (
    <span className={`icon-tile ${className}`} style={{ ["--tile" as string]: color, width: size, height: size, borderRadius: size >= 44 ? 16 : 12 }} aria-hidden>
      {children}
    </span>
  );
}
