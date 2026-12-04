import { describe, expect, it } from "vitest";
import parts from "../../../public/ui/island/parts.json";
import { ART_LEFT, ART_TOP, ART_W, calloutAbove, calloutBeside, COL, layoutIsland, PIECE_H, SCALE, stonesAlong, tileCount, TILE_VARIANTS, type SlotKind } from "./island";

const seqOf = (lessons: number, chestEvery = 4): SlotKind[] => {
  const out: SlotKind[] = [];
  for (let i = 0; i < lessons; i++) {
    out.push("lesson");
    if ((i + 1) % chestEvery === 0 && i < lessons - 1) out.push("chest");
  }
  return out;
};
const lessonsOf = <T,>(seq: SlotKind[], xs: T[]) => xs.filter((_, i) => seq[i] === "lesson");
/** a callout's box around a current stop at p (76 px), as PathScreen draws it (≤ 2 lines ≈ 66 px tall) */
const calloutBox = (p: { x: number; y: number }) => {
  const c = calloutBeside(p.x, 76);
  return { l: c.left, r: c.left + c.width, t: p.y - 33, b: p.y + 33 };
};
/** a chest's box incl. its 8 px bottom edge */
const chestBox = (c: { x: number; y: number }) => ({ l: c.x - 32, r: c.x + 32, t: c.y - 28, b: c.y + 36 });
const hit = (a: { l: number; r: number; t: number; b: number }, b: { l: number; r: number; t: number; b: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

describe("tileCount", () => {
  it("n = max(0, ceil(lessons / 2) − 2)", () => {
    expect([1, 2, 3, 4, 5, 6, 9, 10, 11].map(tileCount)).toEqual([0, 0, 0, 0, 1, 1, 3, 3, 4]);
  });
});

describe("layoutIsland", () => {
  it("stacks top + tile × n + bottom edge to edge at SCALE, and the height is the whole stack", () => {
    for (const lessons of [3, 6, 9]) {
      const l = layoutIsland(seqOf(lessons));
      const n = tileCount(lessons);
      expect(l.pieces.map((p) => p.part)).toEqual(["top", ...Array(n).fill("tile"), "bottom"]);
      expect(l.pieces[0].y).toBe(ART_TOP);
      for (let i = 1; i < l.pieces.length; i++) expect(l.pieces[i].y).toBe(l.pieces[i - 1].y + l.pieces[i - 1].h);
      for (const p of l.pieces) expect(Number.isInteger(p.h)).toBe(true); // whole pixels: no seams
      expect(l.height).toBe(ART_TOP + PIECE_H.top + n * PIECE_H.tile + PIECE_H.bottom);
      expect(l.slots).toHaveLength(2 * (n + 2));
    }
  });

  it("tile i of unit u is variants[(u + i) % 4]; the top and bottom never change; the scale follows the rendered width", () => {
    expect(TILE_VARIANTS).toEqual(parts.pieces.tile.variants.map((f) => `/ui/island/${f}`));
    expect(TILE_VARIANTS).toHaveLength(4);
    expect(SCALE).toBe(ART_W / parts.width);
    for (const u of [0, 1, 2, 5]) {
      const l = layoutIsland(seqOf(11), undefined, -1, { unitIndex: u }); // 4 tiles
      const tiles = l.pieces.filter((p) => p.part === "tile").map((p) => p.src);
      expect(tiles).toEqual([0, 1, 2, 3].map((i) => TILE_VARIANTS[(u + i) % 4]));
      expect(l.pieces[0].src).toBe("/ui/island/top.webp");
      expect(l.pieces.at(-1)!.src).toBe("/ui/island/bottom.webp");
      // the variants share the stops: the layout does not depend on the unit
      expect(l.at).toEqual(layoutIsland(seqOf(11)).at);
    }
  });

  it("6 lessons (Natural sonlar): bottom-first on the slots from parts.json, bottom → top, the unit test at top.test", () => {
    const seq = seqOf(6);
    const l = layoutIsland(seq);
    const lessons = lessonsOf(seq, l.at);
    expect(lessons).toEqual(l.slots.slice(0, 6));
    for (let i = 1; i < lessons.length; i++) expect(lessons[i].y).toBeLessThan(lessons[i - 1].y);
    const bottom = l.pieces.at(-1)!;
    expect(lessons[0]).toEqual({ x: Math.round(ART_LEFT + parts.pieces.bottom.stops[0][0] * SCALE), y: Math.round(bottom.y + parts.pieces.bottom.stops[0][1] * SCALE) });
    expect(l.boss).toEqual({ x: Math.round(ART_LEFT + parts.pieces.top.test[0] * SCALE), y: Math.round(ART_TOP + parts.pieces.top.test[1] * SCALE) });
    expect(l.boss.y).toBeLessThan(lessons[5].y);
    // the two lanes are centred in the column, stops (incl. the 76 px current one) inside it
    for (const p of lessons) expect(p.x - 38 >= 0 && p.x + 38 <= 360).toBe(true);
  });

  it("odd units leave the top slots as plain road; the trail still runs through them to the temple", () => {
    const seq = seqOf(9);
    const l = layoutIsland(seq);
    expect(l.used).toBe(9);
    expect(l.slots).toHaveLength(10);
    expect(lessonsOf(seq, l.at)).toEqual(l.slots.slice(0, 9));
    const free = l.slots[9];
    // stones on both sides of the free slot, none on it
    const near = l.stones.filter((s) => Math.hypot(s.x - free.x, s.y - free.y) < 130);
    expect(near.length).toBeGreaterThan(1);
    for (const s of l.stones) expect(Math.hypot(s.x - free.x, s.y - free.y)).toBeGreaterThan(40);
    // and up to the temple
    expect(l.stones.some((s) => s.y < free.y && s.y > l.boss.y)).toBe(true);
  });

  it("stones: 4 per hop between two stops, none under a stop, the temple tile or a chest", () => {
    const seq = Array<SlotKind>(6).fill("lesson");
    const l = layoutIsland(seq);
    expect(l.stones).toHaveLength(5 * 4 + 2);
    for (const s of l.stones) {
      for (const p of l.at) expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThan(30);
      expect(Math.hypot(s.x - l.boss.x, s.y - l.boss.y)).toBeGreaterThan(28);
    }
    expect(stonesAlong([0, 0], [0, 10], 30, 30)).toEqual([]);
    const withChest = layoutIsland(seqOf(6));
    const chest = withChest.at[4];
    for (const s of withChest.stones) expect(Math.abs(s.x - chest.x) > 45 || Math.abs(s.y - chest.y) > 40).toBe(true);
  });

  it("a chest sits on the road between its two lessons and never under the current stop's callout", () => {
    const seq = seqOf(10); // chests after lessons 4 and 8
    const chestIdx = seq.flatMap((k, i) => (k === "chest" ? [i] : []));
    for (let cur = 0; cur < seq.length; cur++) {
      if (seq[cur] !== "lesson") continue;
      const l = layoutIsland(seq, (i) => (seq[i] === "chest" ? 32 : i === cur ? 38 : 30), cur);
      for (const ci of chestIdx) {
        const c = l.at[ci];
        const lo = l.at[ci - 1];
        const hi = l.at[ci + 1];
        expect(c.y).toBeLessThan(lo.y);
        expect(c.y).toBeGreaterThan(hi.y);
        expect(hit(chestBox(c), calloutBox(l.at[cur]))).toBe(false);
        for (const p of lessonsOf(seq, l.at)) expect(Math.abs(c.x - p.x) >= 62 || Math.abs(c.y - p.y) >= 62).toBe(true);
        expect(c.x - 32 >= 0 && c.x + 32 <= 360).toBe(true);
      }
    }
  });
});

describe("callouts", () => {
  it("beside a stop: right of a left-lane stop, left of a right-lane stop, clear of the stop and the edges", () => {
    const l = layoutIsland(seqOf(6));
    for (const { x } of l.slots) {
      const c = calloutBeside(x, 76);
      expect(c.side).toBe(x < COL / 2 ? "right" : "left");
      expect(c.left).toBeGreaterThanOrEqual(8);
      expect(c.left + c.width).toBeLessThanOrEqual(COL - 8);
      if (c.side === "right") expect(c.left).toBeGreaterThan(x + 38);
      else expect(c.left + c.width).toBeLessThan(x - 38);
      expect(c.width).toBeGreaterThanOrEqual(200);
    }
  });

  it("above the unit test: full width, inside the column, centred on the tile when it can be", () => {
    const l = layoutIsland(seqOf(6));
    const c = calloutAbove(l.boss.x);
    expect(c.left).toBeGreaterThanOrEqual(8);
    expect(c.left + c.width).toBeLessThanOrEqual(COL - 8);
    expect(c.left).toBeLessThan(l.boss.x);
    expect(c.left + c.width).toBeGreaterThan(l.boss.x);
  });
});
