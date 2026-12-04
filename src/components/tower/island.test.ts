import { describe, expect, it } from "vitest";
import { calloutBeside, COL, ISLAND_ART, ISLE_H, layoutIsland, MEADOW_TOP, ROAD, stonesAlong, TEMPLE, type SlotKind } from "./island";

const seqOf = (lessons: number, chestEvery = 4): SlotKind[] => {
  const out: SlotKind[] = [];
  for (let i = 0; i < lessons; i++) {
    out.push("lesson");
    if ((i + 1) % chestEvery === 0 && i < lessons - 1) out.push("chest");
  }
  return out;
};
const overlaps = (a: { x: number; y: number }, ra: number, b: { x: number; y: number }, rb: number) => Math.abs(a.x - b.x) < ra + rb && Math.abs(a.y - b.y) < ra + rb;

describe("layoutIsland", () => {
  it("6 lessons (Natural sonlar): the mockup's road stops, the chest between 4 and 5 on the road, the temple tile", () => {
    const seq = seqOf(6);
    expect(seq).toEqual(["lesson", "lesson", "lesson", "lesson", "chest", "lesson", "lesson"]);
    const l = layoutIsland(seq);
    const lessons = l.at.filter((_, i) => seq[i] === "lesson");
    expect(lessons.map((p) => [p.x, p.y])).toEqual(ROAD.map(([x, y]) => [x, y]));
    expect(l.onIsland.every(Boolean)).toBe(true);
    expect(l.isles).toEqual([]);
    expect(l.boss).toEqual({ x: TEMPLE[0], y: TEMPLE[1] });
    // the chest stands beside the road at the hop 4 → 5 (outside lesson 5, the left-lane one), clear of every stop,
    // inside the column, and clear of the callout of any current stop
    const chest = l.at[4];
    expect(chest).toEqual({ x: ROAD[4][0] - (30 + 12 + 32), y: ROAD[4][1] });
    expect(chest.x - 32).toBeGreaterThanOrEqual(0);
    for (const i of [0, 1, 2, 3, 5, 6]) {
      expect(overlaps(chest, 32, l.at[i], 38)).toBe(false);
      const c = calloutBeside(l.at[i].x, 76);
      const hitX = chest.x + 32 > c.left && chest.x - 32 < c.left + c.width;
      const hitY = Math.abs(chest.y - l.at[i].y) < 28 + 34;
      expect(hitX && hitY).toBe(false);
    }
    // height: the whole island, nothing more
    expect(l.height).toBe(ISLAND_ART.top + ISLAND_ART.height + 24);
  });

  it("stones: 3 per hop between stops (the mockup's 30/50/70 %), 2 up to the temple; none under a node", () => {
    const l = layoutIsland(Array(6).fill("lesson"));
    expect(l.stones).toHaveLength(5 * 3 + 2);
    // a chest beside the road does not change the trail
    expect(layoutIsland(["lesson", "lesson", "lesson", "lesson", "chest", "lesson", "lesson"]).stones).toEqual(l.stones);
    const [a, b] = ROAD;
    expect(l.stones[0].x).toBeCloseTo(a[0] + (b[0] - a[0]) * 0.3, -1);
    for (const s of l.stones) for (const p of l.at) expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThan(30);
    expect(stonesAlong([[0, 0], [0, 10]], 30, 30)).toEqual([]);
  });

  it("fewer lessons spread along the whole road, bottom → top, never overlapping", () => {
    for (const n of [1, 3, 4, 5]) {
      const seq = seqOf(n);
      const l = layoutIsland(seq);
      const ys = l.at.filter((_, i) => seq[i] === "lesson").map((p) => p.y);
      for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeLessThan(ys[i - 1]);
      expect(l.at[0]).toEqual({ x: ROAD[0][0], y: ROAD[0][1] });
      for (let i = 0; i < l.at.length; i++) for (let j = i + 1; j < l.at.length; j++) expect(overlaps(l.at[i], 30, l.at[j], 30)).toBe(false);
    }
  });

  it("long units (Kasrlar): the last 6 lessons on the island, the rest on the meadow below, height covers the last isle", () => {
    const seq = seqOf(10);
    const l = layoutIsland(seq);
    const lessonAt = l.at.filter((_, i) => seq[i] === "lesson");
    expect(lessonAt.slice(-6).map((p) => [p.x, p.y])).toEqual(ROAD.map(([x, y]) => [x, y]));
    const meadow = l.at.filter((_, i) => !l.onIsland[i]);
    expect(meadow).toHaveLength(5); // lessons 1–4 + the chest after lesson 4 (lesson 5 is the first on the island)
    expect(meadow.at(-1)).toEqual({ x: 274, y: MEADOW_TOP });
    // bottom → top, alternating lanes, below the island's road
    for (let i = 1; i < meadow.length; i++) {
      expect(meadow[i].y).toBeLessThan(meadow[i - 1].y);
      expect(meadow[i].x).not.toBe(meadow[i - 1].x);
    }
    expect(l.isles.length).toBeGreaterThan(0);
    // P0-1: the declared height includes the lowest stop and the last isle
    expect(l.height).toBeGreaterThanOrEqual(l.isles.at(-1)! + ISLE_H);
    expect(l.height).toBeGreaterThan(l.at[0].y + 30);
    // every stop is inside the column
    for (const p of l.at) expect(p.x - 38 >= 0 && p.x + 38 <= COL).toBe(true);
  });

  it("an island chest beside the (bigger) current stop clears its ring and stays in the column", () => {
    const seq = seqOf(9); // L4 (the first on the island) is current: 76 px
    const l = layoutIsland(seq, (i) => (seq[i] === "chest" ? 32 : i === 3 ? 38 : 30));
    const chest = l.at[4];
    expect(chest.y).toBe(l.at[3].y);
    expect(l.at[3].x - 38 - 9 - (chest.x + 32)).toBeGreaterThanOrEqual(3);
    expect(chest.x - 32).toBeGreaterThanOrEqual(0);
  });

  it("chests sit on the meadow when both their lessons are there", () => {
    const seq = seqOf(14);
    const l = layoutIsland(seq);
    const firstChest = seq.indexOf("chest");
    expect(l.onIsland[firstChest]).toBe(false);
    expect(l.at[firstChest].y).toBeLessThan(l.at[firstChest - 1].y);
  });
});

describe("calloutBeside", () => {
  it("goes right of a stop on the left half and left of one on the right half, clear of the stop and the edges", () => {
    for (const [x] of ROAD) {
      const c = calloutBeside(x, 76);
      expect(c.side).toBe(x < COL / 2 ? "right" : "left");
      expect(c.left).toBeGreaterThanOrEqual(8);
      expect(c.left + c.width).toBeLessThanOrEqual(COL - 8);
      if (c.side === "right") expect(c.left).toBeGreaterThan(x + 38);
      else expect(c.left + c.width).toBeLessThan(x - 38);
      expect(c.width).toBeGreaterThanOrEqual(180);
    }
    // left of the temple tile (complete state)
    const t = calloutBeside(TEMPLE[0], 68);
    expect(t.side).toBe("left");
    expect(t.left + t.width).toBeLessThan(TEMPLE[0] - 34);
  });
});
