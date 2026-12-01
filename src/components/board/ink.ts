// The strokes of a board element, computed ONCE per element and shared by everything that needs them:
// the board renderer (<BoardInk>) and the classroom stage's tutor (BoardSurface.strokePath), so the
// tutor's chalk hand follows exactly the lines that get drawn. Pure (no DOM, no React).
import type { BoardEl } from "@/lib/board/model";
import { pathD, rngFrom, strokesFor, type PlotFn, type Stroke } from "./handwriting";

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** One random seed per page load → each run of a lesson looks a little different. */
export const SESSION_SEED = Math.floor(Math.random() * 1e9);

/** Strokes + their SVG path strings + bounds (board coords). */
export interface Ink {
  strokes: Stroke[];
  ds: string[];
  plotFn: PlotFn;
  box: { x: number; y: number; w: number; h: number };
}

export function boundsOf(strokes: Stroke[]) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const s of strokes)
    for (const [x, y] of s.pts) {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 };
}

/**
 * Keyed by the command object (board commands are immutable: a changed element gets a new cmd), then
 * by element key, which seeds the handwriting jitter together with the command's content, so the same
 * element always gets the same strokes within a page load, even from a different (equal) cmd object.
 */
const inkCache = new WeakMap<object, Map<string, Ink>>();
export function inkFor(el: Pick<BoardEl, "key" | "cmd">, plotFn: PlotFn): Ink {
  let byKey = inkCache.get(el.cmd);
  if (!byKey) inkCache.set(el.cmd, (byKey = new Map()));
  const hit = byKey.get(el.key);
  if (hit && hit.plotFn === plotFn) return hit;
  const strokes = strokesFor(el.cmd, rngFrom(SESSION_SEED ^ hash(el.key + JSON.stringify(el.cmd))), plotFn);
  const ink = { strokes, ds: strokes.map((s) => pathD(s.pts)), plotFn, box: boundsOf(strokes) };
  byKey.set(el.key, ink);
  return ink;
}

/** Compiled `plot` functions (mathjs, loaded lazily by the board); null until compiled or if invalid. */
export const plotCache = new Map<string, PlotFn>();
