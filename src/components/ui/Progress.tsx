"use client";
// Progress bars.
//   <ProgressBar>  v2: a warm track (line) with a green fill, or `segments` = one pill per step (mockup 10:
//                  done = green, current = gold, to do = line). Use this in new screens.
//   <Progress>     v1 look (glossy fill on a blue-grey track), kept for screens not restyled yet.
// Both fill from 0 on mount; the transition is off under reduced motion and calm mode (globals.css).
import { useEffect, useState } from "react";
import { ui } from "@/i18n/uz-ui";

export function Progress({ value, max = 100, color, className = "", label, height = 12 }: { value: number; max?: number; color?: string; className?: string; label?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div className={`bar ${className}`} style={{ height }} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <b style={{ width: `${shown}%`, background: color, minWidth: shown > 0 ? height : 0 }} />
    </div>
  );
}

export type ProgressTone = "cta" | "gold" | "navy" | "ink"; // ink = the Profil XP bar (mockup 12)
const FILL: Record<ProgressTone, string> = { cta: "var(--color-cta)", gold: "var(--color-gold)", navy: "var(--color-navy-3)", ink: "var(--color-ink)" };

/**
 * v2 progress. `segments` (e.g. 5 steps): value = steps done; the next one is "current" (gold).
 * `label` is required: screen readers hear "<label>: 2 / 5 qadam" (segments) or the percentage.
 */
export function ProgressBar({ value, max = 100, segments, tone = "cta", label, height = 12, className = "" }: { value: number; max?: number; segments?: number; tone?: ProgressTone; label: string; height?: number; className?: string }) {
  if (segments) {
    const done = Math.max(0, Math.min(segments, Math.round(value)));
    return (
      <div className={`flex gap-1.5 ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={segments} aria-valuenow={done} aria-valuetext={ui.kit.progress(done, segments)} aria-label={label}>
        {Array.from({ length: segments }, (_, k) => (
          <span key={k} className="flex-1 rounded-pill" style={{ height, background: k < done ? FILL[tone] : k === done ? "var(--color-gold)" : "var(--color-line)" }} />
        ))}
      </div>
    );
  }
  return <Progress value={value} max={max} label={label} height={height} color={FILL[tone]} className={`bar-flat ${className}`} />;
}
