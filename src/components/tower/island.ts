// Geometry of a unit's path on the modular voxel island (art: public/ui/island/{top,tile,bottom}.webp + parts.json,
// built by tools/blender/island_modular.py). Pure (tested in island.test.ts). All numbers are px in the 390 px column the
// path is drawn in, from the top of the phone frame (the sticky header overlaps the sky at the top, as in the v5 mockup).
//
// · A unit is drawn as top + tile × n + bottom, stacked edge to edge (the tile is one road period; the pieces are cut
//   on the period's boundary rows, so the stack reads as one island). n = max(0, ceil(lessons / 2) − 2): every piece
//   holds 2 stop slots, so there are 2·(n + 2) ≥ lessons slots.
// · The pieces are 1200 px wide; they are drawn ART_W = 600 css px wide (SCALE 0.5: whole-pixel heights, no seams),
//   shifted so the two road lanes are centred in the column. Stops come from parts.json (px inside each piece, lower
//   stop first), scaled with the piece. The i-th tile uses pieces.tile.variants[(unitIndex + i) % 4] (same edges and
//   stops), so neighbouring units don't repeat the same middle.
// · Lessons fill the slots bottom-first; slots left over at the top stay plain road. The unit test sits at top.test
//   (the temple steps).
// · Reward chests (every CHEST_EVERY lessons) stand on the road halfway between their two lessons, nudged away from
//   the current stop when it is one of them, so its callout never covers the chest.
// · Dirt stepping stones follow the road through every slot (used or not) up to the temple, kept clear of nodes.
// · The declared height is the whole stack (B's P0-1: no white void; the tablet's sticky sidebar keeps its full
//   containing block).
import parts from "../../../public/ui/island/parts.json";

export const COL = 390;
/** the pieces' rendered width; every parts.json coordinate is scaled by ART_W / parts.width */
export const ART_W = 600;
export const SCALE = ART_W / parts.width;
/** the island's top edge in the column (under the header, as the v5 mockup's island) */
export const ART_TOP = 66;
type PartName = "top" | "tile" | "bottom";
const P = parts.pieces;
/** the pieces' heights in css px (whole numbers at SCALE 0.5) */
export const PIECE_H: Record<PartName, number> = { top: P.top.height * SCALE, tile: P.tile.height * SCALE, bottom: P.bottom.height * SCALE };
export const PIECE_SRC: Record<PartName, string> = { top: "/ui/island/top.webp", tile: "/ui/island/tile.webp", bottom: "/ui/island/bottom.webp" };
/** the middle-tile variants (same edges and stops; tools/blender/island_modular.py) */
export const TILE_VARIANTS = P.tile.variants.map((f) => `/ui/island/${f}`);
/** the i-th tile of the unit with index `unitIndex` (its place among its course's units) */
export const tileSrc = (unitIndex: number, i: number) => TILE_VARIANTS[(((unitIndex + i) % TILE_VARIANTS.length) + TILE_VARIANTS.length) % TILE_VARIANTS.length];
/** the art's left edge: the two lanes (every piece uses the same two x's) centred in the column */
const LANES = P.tile.stops.map(([x]) => x * SCALE);
export const ART_LEFT = Math.round(COL / 2 - (LANES[0] + LANES[1]) / 2);
/** stone spacing on the trail */
const STONE_GAP = 48;
/** how far a chest moves along its hop, away from a current neighbour (clears that stop's callout) */
const CHEST_NUDGE = 0.1;

export type SlotKind = "lesson" | "chest";
export interface Pt {
  x: number;
  y: number;
}
export interface Piece {
  part: PartName;
  src: string;
  y: number;
  h: number;
}
export interface IslandLayout {
  /** top → bottom, edge to edge */
  pieces: Piece[];
  /** one centre per item of the sequence (same order: bottom → top) */
  at: Pt[];
  /** every stop slot on the road, bottom → top (the first `used` hold lessons; the rest are plain road) */
  slots: Pt[];
  used: number;
  /** the unit-test tile on the temple steps */
  boss: Pt;
  /** dirt stepping stones along the road (decoration) */
  stones: Pt[];
  /** the declared height of the path's box */
  height: number;
}

/** tiles between the top and the bottom piece for a unit of `lessons` lessons */
export const tileCount = (lessons: number) => Math.max(0, Math.ceil(lessons / 2) - 2);

type XY = readonly [number, number];
const dist = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * Stones on the straight hop a → b between two nodes of radius rA and rB, about STONE_GAP apart and kept clear of both
 * (a node of radius 0 is a plain road point). A 250 px hop between two stops gets 4.
 */
export function stonesAlong(a: XY, b: XY, rA: number, rB: number): Pt[] {
  const len = dist(a, b);
  const s0 = Math.max(rA + 6, Math.min(0.3 * len, 52));
  const s1 = len - Math.max(rB + 6, Math.min(0.3 * len, 52));
  if (s1 < s0) return [];
  const n = Math.max(1, Math.round((s1 - s0) / STONE_GAP) + 1);
  return Array.from({ length: n }, (_, i) => {
    const s = n === 1 ? (s0 + s1) / 2 : s0 + ((s1 - s0) * i) / (n - 1);
    return { x: Math.round(a[0] + ((b[0] - a[0]) * s) / len), y: Math.round(a[1] + ((b[1] - a[1]) * s) / len) };
  });
}

/**
 * Lay out a unit: `seq` is its lessons and chests bottom → top (the unit test always sits at the temple).
 * `radius(i)` = half the size of item i (the current stop is bigger); `current` = the index in `seq` of the current
 * stop (or −1), so a chest next to it can step out of its callout's way.
 */
export function layoutIsland(
  seq: SlotKind[],
  radius: (i: number) => number = (i) => (seq[i] === "chest" ? 32 : 30),
  current = -1,
  { unitIndex = 0, bossRadius = 28 }: { unitIndex?: number; bossRadius?: number } = {},
): IslandLayout {
  const lessonIdx = seq.flatMap((k, i) => (k === "lesson" ? [i] : []));
  const n = tileCount(lessonIdx.length);

  // the stack, top → bottom
  const pieces: Piece[] = [];
  let y = ART_TOP;
  let tile = 0;
  for (const part of ["top", ...Array<PartName>(n).fill("tile"), "bottom"] as PartName[]) {
    pieces.push({ part, src: part === "tile" ? tileSrc(unitIndex, tile++) : PIECE_SRC[part], y, h: PIECE_H[part] });
    y += PIECE_H[part];
  }
  const height = y;

  // slots, bottom → top: each piece's stops (lower first), from the bottom piece up
  const place = (pc: Piece, [sx, sy]: readonly number[]): Pt => ({ x: Math.round(ART_LEFT + sx * SCALE), y: Math.round(pc.y + sy * SCALE) });
  const slots = [...pieces].reverse().flatMap((pc) => P[pc.part].stops.map((s) => place(pc, s)));
  const boss = place(pieces[0], P.top.test);

  const at: Pt[] = new Array(seq.length);
  lessonIdx.forEach((idx, j) => (at[idx] = slots[j]));
  // chests: halfway along the hop between their two lessons, nudged away from a current neighbour
  for (let i = 0; i < seq.length; i++) {
    if (seq[i] !== "chest") continue;
    const lo = [...lessonIdx].reverse().find((j) => j < i);
    const hi = lessonIdx.find((j) => j > i);
    if (lo === undefined || hi === undefined) {
      at[i] = slots[Math.min(slots.length - 1, lessonIdx.length)];
      continue;
    }
    const f = 0.5 + (current === lo ? CHEST_NUDGE : current === hi ? -CHEST_NUDGE : 0);
    at[i] = { x: Math.round(at[lo].x + (at[hi].x - at[lo].x) * f), y: Math.round(at[lo].y + (at[hi].y - at[lo].y) * f) };
  }

  // stones: along the road from the first slot through every slot (used or plain road) to the temple; none under a chest
  const road: { p: Pt; r: number }[] = [
    ...slots.map((p, j) => ({ p, r: j < lessonIdx.length ? radius(lessonIdx[j]) : 0 })),
    { p: boss, r: bossRadius },
  ];
  const chests = seq.flatMap((k, i) => (k === "chest" ? [at[i]] : []));
  const stones: Pt[] = [];
  if (lessonIdx.length)
    for (let j = 0; j + 1 < road.length; j++) {
      const a = road[j];
      const b = road[j + 1];
      stones.push(...stonesAlong([a.p.x, a.p.y], [b.p.x, b.p.y], a.r, b.r).filter((s) => chests.every((c) => Math.abs(s.x - c.x) > 45 || Math.abs(s.y - c.y) > 40)));
    }

  return { pieces, at, slots, used: lessonIdx.length, boss, stones, height };
}

/**
 * The callout beside a stop at x of size `size`: on the side away from the nearer screen edge (left half → right of
 * the stop), its tail at the stop. `width` is the most it may take; on a narrower column CSS shrinks it further.
 */
export function calloutBeside(x: number, size: number, maxWidth = 216, col = COL): { side: "left" | "right"; left: number; width: number } {
  const gap = size / 2 + 12;
  if (x < col / 2) {
    const left = Math.round(x + gap);
    return { side: "right", left, width: Math.min(maxWidth, col - 8 - left) };
  }
  const left = Math.max(8, Math.round(x - gap - maxWidth));
  return { side: "left", left, width: Math.round(x - gap - left) };
}

/** The callout above a tile centred at x (the open unit test: the temple sits behind it, the road below it). */
export function calloutAbove(x: number, maxWidth = 216, col = COL): { side: "above"; left: number; width: number } {
  return { side: "above", left: Math.round(Math.min(col - 8 - maxWidth, Math.max(8, x - maxWidth / 2))), width: maxWidth };
}
