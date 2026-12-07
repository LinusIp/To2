// Coordinate plane, points and number-line labels (board monitor, 7 Dec 2026).
import { describe, expect, it } from "vitest";
import { parseBoard, type BoardCommand, type DrawCommand } from "@/lib/ai/schema";
import { applyAll, emptyBoard, planeGeom, PLANE_MIN, type PlaneCommand } from "@/lib/board/model";
import { NL_LABEL_PX, PLANE_LABEL_PX, labelStep, planeLabels, rngFrom, strokesFor, writeText, type Stroke } from "./handwriting";

type Box = { x0: number; y0: number; x1: number; y1: number };
const boxOf = (ss: Stroke[]): Box => {
  const pts = ss.flatMap((s) => s.pts);
  return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
};
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** the stroke groups that make up each written label (one per writeText call at the label size) */
function labelGroups(cmd: DrawCommand, fs: number): { text: string; box: Box }[] {
  // labels are the strokes of width 3 written at `fs`: rebuild them by writing each candidate label and matching
  const all = strokesFor(cmd, rngFrom(5));
  const labels = all.filter((s) => s.width === 3 && s.color !== "dim" && s.pts.length > 1);
  void fs;
  // group strokes that sit close together horizontally on the same baseline
  const groups: Stroke[][] = [];
  for (const s of labels) {
    const b = boxOf([s]);
    const g = groups.find((gr) => {
      const gb = boxOf(gr);
      return Math.abs(gb.y0 - b.y0) < fs * 0.6 && b.x0 - gb.x1 < fs * 0.3 && gb.x0 - b.x1 < fs * 0.3;
    });
    if (g) g.push(s);
    else groups.push([s]);
  }
  return groups.map((g) => ({ text: "", box: boxOf(g) }));
}

const plane = (over: Partial<PlaneCommand> = {}): PlaneCommand => ({ op: "plane", id: "p", x: 60, y: 60, ...over }) as PlaneCommand;

describe("schema: plane + point", () => {
  it("parses the plane and point the prompt teaches, and the aliases the LLM is likely to use", () => {
    const out = parseBoard([
      { op: "plane", id: "p", place: { row: "next" }, xRange: [-5, 5], yRange: [-5, 5], grid: true },
      { op: "point", plane: "p", x: 2, y: 3, label: "A" },
      { op: "axes", id: "q", x: 500, y: 60 },
      { op: "dot", x: -3, y: 2, text: "B" },
      { op: "point", coords: [1, -1], name: "C", on: "q" },
    ]);
    expect(out.map((c) => c.op)).toEqual(["plane", "point", "plane", "point", "point"]);
    const [, a, , b, c] = out as Extract<BoardCommand, { op: "point" }>[];
    expect([a.x, a.y, a.label, a.plane]).toEqual([2, 3, "A", "p"]);
    expect([b.x, b.y, b.label]).toEqual([-3, 2, "B"]);
    expect([c.x, c.y, c.label, c.plane]).toEqual([1, -1, "C", "q"]);
  });
  it("a plane without a position gets a row of its own", () => {
    const [p] = parseBoard([{ op: "plane", id: "p" }]) as PlaneCommand[];
    expect((p as unknown as { place: unknown }).place).toEqual({ row: "next" });
  });
  it("the LLM can't set the resolved position", () => {
    const [p] = parseBoard([{ op: "point", id: "a", x: 1, y: 1, at: [999, 999], guide: { ox: 0, oy: 0, right: 0 } }]) as Extract<BoardCommand, { op: "point" }>[];
    expect(p.at).toBeUndefined();
    expect(p.guide).toBeUndefined();
  });
});

describe("plane geometry", () => {
  it("y grows UP, x grows right, origin inside", () => {
    const g = planeGeom(plane());
    expect(g.X(1)).toBeGreaterThan(g.X(0));
    expect(g.Y(1)).toBeLessThan(g.Y(0));
    expect(g.ox).toBeCloseTo(g.X(0));
    expect(g.oy).toBeCloseTo(g.Y(0));
  });
  it("never smaller than PLANE_MIN; a broken range falls back to −5…5", () => {
    const g = planeGeom(plane({ w: 120, h: 90, xRange: [3, 3] }));
    expect(g.w).toBe(PLANE_MIN);
    expect(g.h).toBe(PLANE_MIN);
    expect(g.xr).toEqual([-5, 5]);
  });
  it("axes sit on the edge when 0 is out of range", () => {
    const g = planeGeom(plane({ xRange: [2, 8], yRange: [1, 6] }));
    expect(g.ox).toBeCloseTo(g.X(2));
    expect(g.oy).toBeCloseTo(g.Y(1));
  });
});

describe("plane strokes", () => {
  const ss = strokesFor(plane(), rngFrom(1));
  const g = planeGeom(plane());
  it("has a horizontal x axis AND a vertical y axis", () => {
    const axes = ss.filter((s) => s.width === 4 && s.pts.length > 5);
    const horiz = axes.find((s) => boxOf([s]).x1 - boxOf([s]).x0 > 300 && boxOf([s]).y1 - boxOf([s]).y0 < 12);
    const vert = axes.find((s) => boxOf([s]).y1 - boxOf([s]).y0 > 300 && boxOf([s]).x1 - boxOf([s]).x0 < 12);
    expect(horiz).toBeDefined();
    expect(vert).toBeDefined();
    expect(Math.abs(boxOf([vert!]).x0 - g.ox)).toBeLessThan(8);
    expect(Math.abs(boxOf([horiz!]).y0 - g.oy)).toBeLessThan(8);
  });
  it("stays inside its box", () => {
    const b = boxOf(ss);
    expect(b.x0).toBeGreaterThanOrEqual(g.x - 2);
    expect(b.y0).toBeGreaterThanOrEqual(g.y - 2);
    expect(b.x1).toBeLessThanOrEqual(g.x + g.w + 2);
    expect(b.y1).toBeLessThanOrEqual(g.y + g.h + 2);
  });
  /** the real chalk box of every number the plane writes */
  const labelBoxes = (c: PlaneCommand) => planeLabels(c).map((l) => ({ ...l, box: boxOf(writeText(l.t, l.x, l.top, l.fs, "ink", rngFrom(9)).strokes) }));
  it("its numbers never overlap each other, an axis or the frame — at every size", () => {
    for (const c of [plane(), plane({ w: 260, h: 260 }), plane({ w: 360, h: 360 }), plane({ w: 560, h: 420 }), plane({ xRange: [-10, 10], yRange: [-10, 10] }), plane({ xRange: [0, 8], yRange: [0, 6] }), plane({ xRange: [-6, 6], yRange: [-4, 4] })]) {
      const ls = labelBoxes(c);
      const gg = planeGeom(c);
      for (let i = 0; i < ls.length; i++) {
        for (let j = i + 1; j < ls.length; j++) expect(overlap(ls[i].box, ls[j].box), `${JSON.stringify(c)}: ${ls[i].t}/${ls[j].t}`).toBe(false);
        const b = ls[i].box;
        expect(b.x0 < gg.ox + 2 && b.x1 > gg.ox - 2, `${ls[i].t} on the y axis`).toBe(false);
        expect(b.y0 < gg.oy + 2 && b.y1 > gg.oy - 2, `${ls[i].t} on the x axis`).toBe(false);
        expect(b.x0 >= gg.x && b.x1 <= gg.x + gg.w && b.y0 >= gg.y && b.y1 <= gg.y + gg.h, `${JSON.stringify(c)} ${ls[i].axis} ${ls[i].t} inside ${JSON.stringify(b)}`).toBe(true);
      }
    }
  });
  it("labels every unit on the default plane, each number once, and one 0 at the origin", () => {
    const ls = planeLabels(plane());
    expect(ls.filter((l) => l.axis === "x").map((l) => l.v)).toEqual([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
    expect(ls.filter((l) => l.axis === "y").map((l) => l.v)).toEqual([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
    expect(ls.filter((l) => l.axis === "name").map((l) => l.t)).toEqual(["x", "y"]);
    expect(ls.filter((l) => l.t === "0")).toHaveLength(1);
  });
  it("a grid is faint chalk, drawn first", () => {
    const withGrid = strokesFor(plane({ grid: true }), rngFrom(1));
    expect(withGrid[0].color).toBe("dim");
    expect(withGrid.filter((s) => s.color === "dim").length).toBeGreaterThanOrEqual(16);
  });
});

describe("points", () => {
  const board = applyAll(emptyBoard(), parseBoard([
    { op: "plane", id: "p", x: 60, y: 60, w: 400, h: 400 },
    { op: "point", id: "a", plane: "p", x: 2, y: 3, label: "A" },
    { op: "point", id: "b", x: -3, y: 2, label: "B" },
    { op: "point", id: "far", x: 40, y: 0, label: "C" },
  ]));
  const g = planeGeom(board.els[0].cmd as PlaneCommand);
  const pt = (id: string) => board.els.find((e) => e.id === id)!.cmd as Extract<BoardCommand, { op: "point" }>;
  it("land at their math coordinates on the plane (the last plane when none is named)", () => {
    expect(pt("a").at![0]).toBeCloseTo(g.X(2));
    expect(pt("a").at![1]).toBeCloseTo(g.Y(3));
    expect(pt("b").at![0]).toBeCloseTo(g.X(-3));
    expect(pt("b").plane).toBe("p");
  });
  it("off the plane's range → on its edge, not off the plane", () => {
    expect(pt("far").at![0]).toBeCloseTo(g.X(5));
  });
  it("draws dashed guides to both axes, the dot and its name", () => {
    const ss = strokesFor(pt("a"), rngFrom(2));
    const dashes = ss.filter((s) => s.color === "dim");
    expect(dashes.length).toBeGreaterThan(6);
    // the vertical guide reaches the x axis, the horizontal one the y axis
    expect(Math.max(...dashes.flatMap((s) => s.pts.map((p) => p[1])))).toBeGreaterThan(g.oy - 12);
    expect(Math.min(...dashes.flatMap((s) => s.pts.map((p) => p[0])))).toBeLessThan(g.ox + 12);
    expect(ss.some((s) => s.color === "yellow")).toBe(true);
  });
  it("without a plane on the board a point is not drawn", () => {
    const b = applyAll(emptyBoard(), parseBoard([{ op: "point", id: "a", x: 1, y: 1 }]));
    expect(b.els).toHaveLength(0);
  });
});

describe("number line labels", () => {
  const nl = (w: number, marks?: number[]): DrawCommand => ({ op: "numberline", id: "n", x: 40, y: 200, w, min: -5, max: 5, marks });
  it("the step grows until labels fit (a squeezed line gets fewer numbers, never overlapping ones)", () => {
    expect(labelStep(-5, 5, 600, NL_LABEL_PX)).toBe(1);
    expect(labelStep(-5, 5, 180, NL_LABEL_PX)).toBeGreaterThan(1);
    for (const w of [180, 260, 340, 600]) {
      const groups = labelGroups(nl(w), NL_LABEL_PX);
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) expect(overlap(groups[i].box, groups[j].box), `w ${w}: ${i}/${j}`).toBe(false);
    }
  });
  it("labels once: a mark on a labelled tick gets a ring but no second number above the line", () => {
    const plain = strokesFor(nl(600), rngFrom(3));
    const marked = strokesFor(nl(600, [-3, 2]), rngFrom(3));
    const above = (ss: Stroke[]) => ss.filter((s) => Math.max(...s.pts.map((p) => p[1])) < 200 - 20);
    expect(above(plain)).toHaveLength(0);
    expect(above(marked)).toHaveLength(0); // -3 and 2 are already written below
    // a mark between labels (2.5) is written above
    expect(above(strokesFor(nl(600, [2.5]), rngFrom(3))).length).toBeGreaterThan(0);
  });
  it("negative numbers use the real minus sign (not a short hyphen)", () => {
    const minus = writeText("−5", 0, 0, 24, "ink", rngFrom(1)).width;
    const hyphen = writeText("-5", 0, 0, 24, "ink", rngFrom(1)).width;
    expect(minus).toBeGreaterThan(hyphen);
  });
});

describe("plane writing time (the owner's top priority is lesson speed)", () => {
  // hand speed and pen-lift gap of the board (boardSurface.ts HAND_PX_PER_S / PEN_GAP)
  const ms = (ss: Stroke[]) => (ss.reduce((a, s) => a + s.len + 18, 0) / 500) * 1000;
  it("a default plane (no grid) takes about as long as one written sentence (< 9 s)", () => {
    expect(ms(strokesFor(plane(), rngFrom(1)))).toBeLessThan(9000);
  });
  it("a point with its guides and name is quick (< 2.5 s)", () => {
    const b = applyAll(emptyBoard(), parseBoard([{ op: "plane", id: "p", x: 60, y: 60 }, { op: "point", id: "a", x: 2, y: 3, label: "A" }]));
    expect(ms(strokesFor(b.els[1].cmd, rngFrom(1)))).toBeLessThan(2500);
  });
});
