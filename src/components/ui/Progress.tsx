"use client";
// Progress bars (design v4: a 16 px pill track, a flat fill with a light stripe — v3ds progress()).
//   <ProgressBar>  continuous (tone: cta / brand = mint → teal, success green, gold, ink) on a `track`: "line" (white ground),
//                  "scene" (white 75 % over a painted scene — the lesson header), "dark" (white 25 % on a blue / coloured
//                  header). Or `segments` = one pill per step (done = teal / tone, current = mint, to do = line).
//   <Progress>     the v1 name, same look, kept for screens not rebuilt yet.
// Both fill from 0 on mount; the transition is off under reduced motion and calm mode (globals.css).
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ui } from "@/i18n/uz-ui";

export function Progress({ value, max = 100, color, className = "", label, height = 16 }: { value: number; max?: number; color?: string; className?: string; label?: string; height?: number }) {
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

export type ProgressTone = "cta" | "success" | "brand" | "gold" | "ink";
/** v5: "cta" (the default) and "brand" are the mint → teal track fill; the others are flat */
const TRACK_FILL = "linear-gradient(90deg, var(--color-mint), var(--color-teal))";
const FILL: Record<ProgressTone, string> = {
  cta: TRACK_FILL,
  success: "var(--color-success)",
  brand: TRACK_FILL,
  gold: "var(--color-xp)",
  ink: "var(--color-ink)",
};
export type ProgressTrack = "line" | "scene" | "dark";
const TRACK: Record<ProgressTrack, string> = { line: "bar-flat", scene: "bar-scene", dark: "bar-dark" };

/**
 * v4 progress. `segments` (e.g. 5 steps): value = steps done; the next one is "current" (mint).
 * `label` is required: screen readers hear "<label>: 2 / 5 qadam" (segments) or the percentage.
 */
export function ProgressBar({ value, max = 100, segments, tone = "cta", track = "line", label, height = 16, className = "" }: { value: number; max?: number; segments?: number; tone?: ProgressTone; track?: ProgressTrack; label: string; height?: number; className?: string }) {
  if (segments) {
    const done = Math.max(0, Math.min(segments, Math.round(value)));
    return (
      <div className={`flex gap-1.5 ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={segments} aria-valuenow={done} aria-valuetext={ui.kit.progress(done, segments)} aria-label={label}>
        {Array.from({ length: segments }, (_, k) => (
          <span key={k} className="flex-1 rounded-pill" style={{ height, background: k < done ? (tone === "cta" || tone === "brand" ? "var(--color-teal)" : FILL[tone]) : k === done ? "var(--color-mint)" : "var(--color-line)" }} />
        ))}
      </div>
    );
  }
  return <Progress value={value} max={max} label={label} height={height} color={FILL[tone]} className={`${TRACK[track]} ${className}`} />;
}

/**
 * v5 progress track (mockup .track): 12 px, white 60 % on a colour card (surface "paper" = line track on paper /
 * white), a mint → teal fill and a white knob ringed in teal at its end. `count` ("3/12 dars") sits 22 px above the
 * track's right end (absolute, so leave room above). Position / width the track with `className` (Darslar: absolute,
 * left 20, right 156, bottom 20). Screen readers hear `label` + `valueText` (or the percentage).
 */
export function ProgressTrack({ value, max = 100, label, valueText, count, surface = "color", className = "", style }: { value: number; max?: number; label: string; valueText?: string; count?: ReactNode; surface?: "color" | "paper"; className?: string; style?: CSSProperties }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  // as in the mockup (.track): fill width = knob centre = the percentage; the count sits 22 px above the track's end
  const at = `${shown}%`;
  return (
    <div className={`v5-track ${className}`.trim()} style={style} data-surface={surface === "paper" ? "paper" : undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={valueText}>
      <i className="v5-track-fill" style={{ width: at }} />
      <b className="v5-track-knob" style={{ left: at }} />
      {count != null && (
        <em className="v5-track-count" aria-hidden>
          {count}
        </em>
      )}
    </div>
  );
}
