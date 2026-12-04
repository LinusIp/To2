// Geometry of a unit's path on the voxel island (design v5, docs/design/buddy-design-v5/darslar-island.html).
// Pure (tested in island.test.ts). All numbers are px in the 390 px column the path is drawn in, from the top of the
// phone frame (the header overlaps the sky at the top, as in the mockup).
//
// · The island art (public/ui/island.webp, 792×947) is drawn 580 px wide at left −95, top 66. Its paved road zig-zags
//   up to the temple; ROAD holds the 6 lesson stops on it (the mockup's POS, bottom → top) and TEMPLE the unit-test tile.
// · Up to 6 lessons sit on the island: 6 on ROAD, fewer on ROAD points picked evenly from the bottom to the top. Longer units (Kasrlar has 9–10) keep
//   the LAST 6 lessons on the island; the earlier ones continue below it on today's stacked meadow (meadow-island.webp),
//   zig-zagging on the same two lanes, so the page scrolls.
// · Reward chests (every CHEST_EVERY lessons) sit at the hop between two lessons: on the island beside the road, on
//   the outer side of the left-lane stop of the two (never where a callout goes); on the meadow in their own slot.
// · The declared height always includes the island, the lowest stop and the last meadow isle (B's P0-1: no white void,
//   the tablet's sticky sidebar keeps its full containing block).

export const COL = 390;
export const ISLAND_ART = { left: -95, top: 66, width: 580, height: 693 } as const;
export const ROAD: readonly (readonly [number, number])[] = [
  [116, 690],
  [274, 616],
  [116, 542],
  [274, 470],
  [116, 398],
  [262, 328],
];
export const TEMPLE = [292, 242] as const;
/** the meadow under the island: two lanes (the island road's), one slot every STEP px */
export const MEADOW_XS = [274, 116] as const;
export const STEP = 72;
/** the top meadow slot, under the island's rocks */
export const MEADOW_TOP = ROAD[0][1] + 100;
/** room under the lowest stop */
export const BOTTOM = 70;
/** the stacked meadow ground (meadow-island.webp 780×637 at 470 px), one isle every ISLE_STEP px from ISLE_TOP */
export const ISLE_W = 470;
export const ISLE_H = Math.round((ISLE_W * 637) / 780);
export const ISLE_STEP = 250;
export const ISLE_TOP = 560;
/** the gap between an island chest and the stop it stands beside (clears the current stop's ring too) */
const CHEST_GAP = 12;
/** stone spacing on the trail, and the gap kept between a stone and a node's edge */
const STONE_GAP = 35;

export type SlotKind = "lesson" | "chest";
export interface Pt {
  x: number;
  y: number;
}
export interface IslandLayout {
  /** one centre per item of the sequence (same order: bottom → top) */
  at: Pt[];
  /** items that stand on the island (the rest are on the meadow below) */
  onIsland: boolean[];
  /** the unit-test tile at the temple's steps */
  boss: Pt;
  /** dirt stepping stones along the road (decoration) */
  stones: Pt[];
  /** the declared height of the path's box */
  height: number;
  /** tops of the stacked meadow isles (empty when the whole unit fits on the island) */
  isles: number[];
}

type P = readonly [number, number];
const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** a polyline's point at arc length `s` (clamped) */
function along(line: readonly P[], s: number): [number, number] {
  let left = Math.max(0, s);
  for (let i = 1; i < line.length; i++) {
    const d = dist(line[i - 1], line[i]);
    if (left <= d || i === line.length - 1) {
      const f = d ? Math.min(1, left / d) : 0;
      return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * f, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * f];
    }
    left -= d;
  }
  return [line[0][0], line[0][1]];
}
const length = (line: readonly P[]) => line.slice(1).reduce((a, p, i) => a + dist(line[i], p), 0);

/** the island road as one polyline and each ROAD point's arc position on it */
const ROAD_S = ROAD.map((_, i) => length(ROAD.slice(0, i + 1)));

/** the part of the island road between two arc positions (for stones that follow the road's turns) */
function roadBetween(s0: number, s1: number): P[] {
  const pts: P[] = [along(ROAD, s0)];
  ROAD_S.forEach((s, i) => {
    if (s > s0 + 0.5 && s < s1 - 0.5) pts.push(ROAD[i]);
  });
  pts.push(along(ROAD, s1));
  return pts;
}

/**
 * Stones along `line` between two nodes of radius rA (start) and rB (end): about STONE_GAP apart, kept clear of both
 * nodes. A 174 px hop between two 60 px stops gets the mockup's 3 stones (at 30 / 50 / 70 %), the short hop up to the
 * temple gets 2.
 */
export function stonesAlong(line: readonly P[], rA: number, rB: number): Pt[] {
  const len = length(line);
  const a = Math.max(rA + 6, Math.min(0.3 * len, 52));
  const b = len - Math.max(rB + 6, Math.min(0.3 * len, 52));
  if (b < a) return [];
  const n = Math.max(1, Math.round((b - a) / STONE_GAP) + 1);
  return Array.from({ length: n }, (_, i) => {
    const [x, y] = along(line, n === 1 ? (a + b) / 2 : a + ((b - a) * i) / (n - 1));
    return { x: Math.round(x), y: Math.round(y) };
  });
}

/**
 * Lay out a unit: `seq` is its lessons and chests bottom → top (no unit test; it always sits at the temple).
 * `radius(i)` = half the size of item i (the current stop is bigger), used to keep stones clear of the nodes.
 */
export function layoutIsland(seq: SlotKind[], radius: (i: number) => number = (i) => (seq[i] === "chest" ? 32 : 30), bossRadius = 28): IslandLayout {
  const lessonIdx = seq.flatMap((k, i) => (k === "lesson" ? [i] : []));
  const k = Math.min(lessonIdx.length, ROAD.length);
  const firstOnIsland = k ? lessonIdx[lessonIdx.length - k] : seq.length;
  const at: Pt[] = new Array(seq.length);
  const sOf: number[] = new Array(seq.length).fill(-1); // arc position on the road (island items)

  // island lessons: on the ROAD points (all 6, or fewer picked evenly from the bottom stop to the top one, so a stop
  // never lands on a turn of the road where it would crowd its neighbour)
  lessonIdx.slice(lessonIdx.length - k).forEach((idx, j) => {
    const s = ROAD_S[k === 1 ? 0 : Math.round((j * (ROAD.length - 1)) / (k - 1))];
    const [x, y] = along(ROAD, s);
    at[idx] = { x: Math.round(x), y: Math.round(y) };
    sOf[idx] = s;
  });
  // island chests: beside the road at the hop between their two lessons, on the outer side of the stop in the left
  // lane. Not ON the road between them: the zig-zag puts that spot in the middle column, right where the callout of
  // either neighbour (when it is the current stop) is drawn.
  for (let i = firstOnIsland; i < seq.length; i++) {
    if (seq[i] !== "chest") continue;
    const below = [...lessonIdx].reverse().find((j) => j < i)!;
    const above = lessonIdx.find((j) => j > i)!;
    const h = at[below].x <= at[above].x ? below : above;
    at[i] = { x: at[h].x - (radius(h) + CHEST_GAP + radius(i)), y: at[h].y };
  }
  // meadow items: two lanes going down from under the island (the top slot is on the lane opposite ROAD[0])
  const m = firstOnIsland;
  for (let i = 0; i < m; i++) {
    const r = m - 1 - i; // 0 = the top meadow slot
    at[i] = { x: MEADOW_XS[r % 2], y: MEADOW_TOP + r * STEP };
  }

  // stones: between every pair of neighbours (along the road on the island, straight elsewhere), then up to the temple
  // (island chests stand beside the road, so the trail runs from lesson to lesson past them)
  const stones: Pt[] = [];
  const onRoad = seq.map((_, i) => i).filter((i) => i < firstOnIsland || seq[i] === "lesson");
  for (let n = 0; n + 1 < onRoad.length; n++) {
    const i = onRoad[n];
    const j = onRoad[n + 1];
    const a = at[i];
    const b = at[j];
    const line: P[] = sOf[i] >= 0 && sOf[j] >= 0 ? roadBetween(sOf[i], sOf[j]) : [[a.x, a.y], [b.x, b.y]];
    stones.push(...stonesAlong(line, radius(i), radius(j)));
  }
  if (seq.length) {
    const top = at[seq.length - 1];
    stones.push(...stonesAlong([[top.x, top.y], TEMPLE], radius(seq.length - 1), bossRadius));
  }

  // height: the island, the lowest stop + BOTTOM, and the last meadow isle (never past the declared height)
  const islandBottom = ISLAND_ART.top + ISLAND_ART.height + 24;
  const lowest = m ? MEADOW_TOP + (m - 1) * STEP + radius(0) + BOTTOM : 0;
  const isles: number[] = [];
  if (m) {
    const need = Math.max(1, Math.ceil((lowest - ISLE_TOP - ISLE_H) / ISLE_STEP) + 1);
    for (let i = 0; i < need; i++) isles.push(ISLE_TOP + i * ISLE_STEP);
  }
  const lastIsle = isles.length ? isles[isles.length - 1] + ISLE_H : 0;
  const height = Math.max(islandBottom, lowest, lastIsle);

  return { at, onIsland: seq.map((_, i) => i >= firstOnIsland), boss: { x: TEMPLE[0], y: TEMPLE[1] }, stones, height, isles };
}

/**
 * The callout beside a stop at (x, y) of size `size`: on the side away from the nearer screen edge (left half → right
 * of the stop), its tail at the stop. `width` is the most it may take; on a narrower column CSS shrinks it further.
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
