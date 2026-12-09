// The v5 four-colour bento rotation (Buddy-DESIGN.md: cards cycle cyan → mint → sand → teal-soft, and two
// neighbouring cards are never the same colour). Pure, tested in bentoTone.test.ts.
import { bentoRotation, type BentoColor } from "@/config/tokens";

export type BentoTone = BentoColor;

/**
 * The colour of item `i` in a grid of `cols` columns (row-major). Left/right neighbours always differ (the rotation
 * steps by 1), and so do up/down neighbours: a row of 4 would line up with the row above, so each row then starts one
 * colour later. `start` shifts the whole rotation (e.g. start = 1 when a cyan hero sits right above the grid).
 */
export function bentoTone(i: number, cols = 2, start = 0): (typeof bentoRotation)[number] {
  const n = bentoRotation.length;
  const c = Math.max(1, Math.floor(cols));
  const row = Math.floor(i / c);
  const shift = c % n === 0 ? row : 0;
  return bentoRotation[(((i + shift + start) % n) + n) % n];
}

/** `count` colours for a grid (see bentoTone) */
export const bentoTones = (count: number, cols = 2, start = 0) => Array.from({ length: Math.max(0, count) }, (_, i) => bentoTone(i, cols, start));
