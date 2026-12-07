import { describe, expect, it } from "vitest";
import { parseBoard, type BoardCommand } from "@/lib/ai/schema";
import { NL_MAX_MARKS, NL_MIN_W, X_AXIS, Y_AXIS, boardRepairer, fixNumberline, parsePointText } from "./repair";
import { mainLayouter, measure } from "./layout";
import { applyAll, emptyBoard, isDraw, BOARD_W, BOARD_H } from "./model";
import bug from "./__fixtures__/coord-bug-7dec.json";
import live from "./__fixtures__/coord-live-7dec.json";
import { BOARD_SPEC } from "@/lib/ai/prompts/tutor.uz";

const ops = (cmds: BoardCommand[]) => cmds.map((c) => ("id" in c ? `${c.op}:${c.id}` : c.op === "erase" ? `erase:${c.target}` : c.op));

/** The 7 Dec production board (owner's phone, Ziyo, "Koordinata tekisligi"), as the LLM most likely wrote it. */
const BUG_STEPS: unknown[][] = bug.steps;

describe("axis / point text recognition", () => {
  it("knows the axis labels the LLM writes", () => {
    for (const t of ["Y o'qi", "y o‘qi", "Oy o'qi", "Y-o'q", "ordinata o'qi"]) expect(Y_AXIS.test(t), t).toBe(true);
    for (const t of ["X o'qi", "x o'qi", "Ox o'qi", "absissa o'qi", "abstsissa o'qi"]) expect(X_AXIS.test(t), t).toBe(true);
    for (const t of ["Nuqta = (absissa; ordinata)", "yoki", "x + 3 = 7", "javob"]) {
      expect(Y_AXIS.test(t), t).toBe(false);
      expect(X_AXIS.test(t), t).toBe(false);
    }
  });
  it("reads written points", () => {
    expect(parsePointText("A(2;3)")).toEqual({ name: "A", x: 2, y: 3 });
    expect(parsePointText("B (−3; 2)")).toEqual({ name: "B", x: -3, y: 2 });
    expect(parsePointText("C(0,5; -1)")).toEqual({ name: "C", x: 0.5, y: -1 });
    expect(parsePointText("EKUK(2; 3)")).toBeNull();
    expect(parsePointText("A(2;3) nuqta")).toBeNull();
  });
});

describe("number lines", () => {
  it("are never squeezed: at least NL_MIN_W wide", () => {
    const c = fixNumberline({ op: "numberline", id: "n", x: 0, y: 0, w: 180, min: -5, max: 5 });
    expect(c.w).toBe(NL_MIN_W);
    expect(fixNumberline({ ...c, w: 600 }).w).toBe(600);
  });
  it("drop 'mark everything' marks (every number written twice) but keep a few real marks", () => {
    const all = fixNumberline({ op: "numberline", id: "n", x: 0, y: 0, w: 400, min: -5, max: 5, marks: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] });
    expect(all.marks).toBeUndefined();
    const few = fixNumberline({ op: "numberline", id: "n", x: 0, y: 0, w: 400, min: -5, max: 5, marks: [-3, 2, 9] });
    expect(few.marks).toEqual([-3, 2]); // 9 is off the line
    expect(NL_MAX_MARKS).toBeGreaterThanOrEqual(3);
  });
  it("min/max in the right order", () => {
    const c = fixNumberline({ op: "numberline", id: "n", x: 0, y: 0, w: 400, min: 5, max: -5 });
    expect([c.min, c.max]).toEqual([-5, 5]);
  });
});

describe("boardRepairer: the 7 Dec coordinates board", () => {
  const run = (coordinates: boolean) => {
    const fix = boardRepairer({ coordinates });
    return BUG_STEPS.map((s) => fix(parseBoard(s)));
  };

  it("a 'Y o'qi' label turns the axis number lines into ONE plane (erasing what was drawn)", () => {
    const out = run(false);
    // step 2: an X-labelled number line alone is a number line (kept, widened, marks dropped)
    expect(ops(out[1])).toEqual(["numberline:nx", "write:lx"]);
    // step 3: the Y label → erase the number line and its label, draw a plane; the label itself is not written
    expect(ops(out[2])).toContain("erase:nx");
    expect(ops(out[2])).toContain("erase:lx");
    expect(ops(out[2]).filter((o) => o.startsWith("plane:"))).toHaveLength(1);
    expect(ops(out[2])).not.toContain("write:ly");
    expect(ops(out[2])).not.toContain("arrow:ar1"); // the hand-drawn axis stub
    // step 4: the written point is kept AND plotted; the tiny "2 right, 3 up" arrows go
    expect(ops(out[3])).toEqual(["write:A", "point:A-pt"]);
    const p = out[3][1] as Extract<BoardCommand, { op: "point" }>;
    expect([p.x, p.y, p.label, p.plane]).toEqual([2, 3, "A", "plane1"]);
    // step 5: the stray squeezed number line next to "B(−3; 2)" is not drawn; B is plotted
    expect(ops(out[4])).toEqual(["write:B", "point:B-pt"]);
    expect(out.flat().filter((c) => c.op === "plane")).toHaveLength(1);
  });

  it("in a coordinates lesson, the first written point is enough", () => {
    const fix = boardRepairer({ coordinates: true });
    const out = fix(parseBoard([{ op: "write", id: "A", place: { row: "next" }, text: "A(2; 3)" }]));
    expect(ops(out)).toEqual(["plane:plane1", "write:A", "point:A-pt"]);
    // not in other lessons: "A(2; 3)" alone stays text
    expect(ops(boardRepairer()(parseBoard([{ op: "write", id: "A", x: 50, y: 50, text: "A(2; 3)" }])))).toEqual(["write:A"]);
  });

  it("an LLM that draws its own plane is left alone (no second plane)", () => {
    const fix = boardRepairer({ coordinates: true });
    const a = fix(parseBoard([{ op: "plane", id: "p", place: { row: "next" } }, { op: "point", plane: "p", x: 1, y: 2, label: "A" }]));
    expect(ops(a)).toEqual(["plane:p", "point:pt" + (a[1] as { id: string }).id.slice(2)]);
    const b = fix(parseBoard([{ op: "write", id: "B", x: 600, y: 100, text: "B(-1; 4)" }]));
    expect(ops(b)).toEqual(["write:B", "point:B-pt"]);
    expect((b[1] as { plane: string }).plane).toBe("p");
  });

  it("a number line named as the y axis by its id triggers the plane too", () => {
    const out = boardRepairer()(parseBoard([{ op: "numberline", id: "y-axis", x: 50, y: 200, w: 400, min: -5, max: 5 }]));
    expect(ops(out)).toEqual(["plane:plane1"]);
  });

  it("an ordinary number line lesson is untouched (apart from the width rule)", () => {
    const fix = boardRepairer();
    const out = fix(parseBoard([{ op: "numberline", id: "n", x: 50, y: 200, w: 500, min: -5, max: 5, marks: [-3, 2] }, { op: "write", id: "t", x: 50, y: 300, text: "-3 < 2" }]));
    expect(ops(out)).toEqual(["numberline:n", "write:t"]);
  });

  it("an erase all forgets the plane: a later Y-labelled line brings a new one", () => {
    const fix = boardRepairer();
    fix(parseBoard([{ op: "numberline", id: "yy", x: 50, y: 200, w: 400, min: -5, max: 5 }, { op: "write", id: "l", x: 470, y: 180, text: "Y o'qi" }]));
    const out = fix(parseBoard([{ op: "erase", target: "all" }, { op: "write", id: "A", x: 50, y: 60, text: "A(1; 1)" }]));
    expect(ops(out)).toEqual(["erase:all", "write:A"]); // no plane any more, and not a coordinates lesson
  });
});

describe("the repaired 7 Dec board, laid out and drawn", () => {
  it("one plane with A and B plotted inside it; nothing off the board; no number line left", () => {
    const lay = mainLayouter({ repair: { coordinates: true } });
    let board = emptyBoard();
    for (const s of BUG_STEPS) board = applyAll(board, lay({ board: parseBoard(s) }).board);
    const planes = board.els.filter((e) => e.cmd.op === "plane");
    expect(planes).toHaveLength(1);
    expect(board.els.filter((e) => e.cmd.op === "numberline")).toHaveLength(0);
    const pl = measure(planes[0].cmd);
    const pts = board.els.filter((e) => e.cmd.op === "point").map((e) => e.cmd as Extract<BoardCommand, { op: "point" }>);
    expect(pts.map((p) => p.label)).toEqual(["A", "B"]);
    for (const p of pts) {
      expect(p.at).toBeDefined();
      const [x, y] = p.at!;
      expect(x).toBeGreaterThan(pl.x);
      expect(x).toBeLessThan(pl.x + pl.w);
      expect(y).toBeGreaterThan(pl.y);
      expect(y).toBeLessThan(pl.y + pl.h);
    }
    // A(2;3) is right of and above B(−3;2)
    expect(pts[0].at![0]).toBeGreaterThan(pts[1].at![0]);
    expect(pts[0].at![1]).toBeLessThan(pts[1].at![1]);
    for (const e of board.els) {
      if (!isDraw(e.cmd)) continue;
      const b = measure(e.cmd);
      expect(b.x, e.id).toBeGreaterThanOrEqual(0);
      expect(b.y, e.id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w, e.id).toBeLessThanOrEqual(BOARD_W);
      expect(b.y + b.h, e.id).toBeLessThanOrEqual(BOARD_H);
    }
  });
});

describe("the canned coordinates lesson (mock mode / LLM fallback)", () => {
  it("draws one plane with A(2; 3) and B(−3; 2) plotted, and nothing written on top of the plane", async () => {
    const { cannedLesson } = await import("@/lib/ai/canned");
    const { getSkill } = await import("@/data/skills");
    const lay = mainLayouter({ repair: { coordinates: true } });
    let board = emptyBoard();
    for (const s of cannedLesson(getSkill("coord-plane")!)) board = applyAll(board, lay(s).board);
    const plane = board.els.find((e) => e.cmd.op === "plane")!;
    expect(plane).toBeDefined();
    const pb = measure(plane.cmd);
    const pts = board.els.filter((e) => e.cmd.op === "point").map((e) => e.cmd as Extract<BoardCommand, { op: "point" }>);
    expect(pts.map((p) => [p.label, p.x, p.y])).toEqual([["A", 2, 3], ["B", -3, 2]]);
    const texts = board.els.filter((e) => e.cmd.op === "write").map((e) => ({ id: e.id, b: measure(e.cmd) }));
    for (const t of texts) {
      const hit = t.b.x < pb.x + pb.w && pb.x < t.b.x + t.b.w && t.b.y < pb.y + pb.h && pb.y < t.b.y + t.b.h;
      expect(hit, t.id).toBe(false);
      expect(t.b.x + t.b.w, t.id).toBeLessThanOrEqual(BOARD_W);
      expect(t.b.y + t.b.h, t.id).toBeLessThanOrEqual(BOARD_H);
    }
  });
});

describe("boardRepairer: points on a plane that is not on the page (real LLM, 7 Dec)", () => {
  it("the live lesson: 'erase all' removed main-plane; A's step brings it back (same id, ranges), B and C use it", () => {
    const fix = boardRepairer({ coordinates: true });
    const out = (live.steps as { chalk?: unknown[] }[]).filter((s) => s.chalk?.length).map((s) => fix(parseBoard(s.chalk!)));
    expect(ops(out[1])).toEqual(["erase:all", "write:coord-rule"]);
    expect(ops(out[2])).toEqual(["plane:main-plane", "point:pA", "write:labelA"]);
    expect(out[2][0]).toMatchObject({ xRange: [-5, 5], yRange: [-5, 5], place: { row: "next" } });
    expect(ops(out[3])).toEqual(["point:pB", "write:labelB"]); // on the page now: not drawn twice
    expect(ops(out[4])).toEqual(["point:pC", "write:labelC"]);
    expect(out.flat().filter((c) => c.op === "point" && c.id.endsWith("-pt"))).toEqual([]); // texts not plotted twice
  });
  it("a point on a plane that was never drawn gets one with that id", () => {
    const out = boardRepairer()(parseBoard([{ op: "point", id: "p1", plane: "tek", x: 1, y: 1, label: "A" }]));
    expect(ops(out)).toEqual(["plane:tek", "point:p1"]);
  });
  it("a point naming another plane while one is on the page goes on that one (no second plane)", () => {
    const fix = boardRepairer();
    fix(parseBoard([{ op: "plane", id: "p", x: 40, y: 40 }]));
    const out = fix(parseBoard([{ op: "point", id: "q", plane: "old", x: 1, y: 1 }]));
    expect(out).toEqual([expect.objectContaining({ op: "point", id: "q", plane: "p" })]);
  });
  it("graphs: a new page after 'erase all' with a new plot is left alone; an old plot does not keep a plane alive", () => {
    const fix = boardRepairer({ coordinates: true });
    fix(parseBoard([{ op: "plot", id: "g", x: 40, y: 40, w: 400, h: 300, fn: "2*x+1", xRange: [-3, 3], yRange: [-5, 7] }]));
    const page2 = fix(parseBoard([{ op: "erase", target: "all" }, { op: "plot", id: "g2", x: 40, y: 40, w: 400, h: 300, fn: "x^2", xRange: [-3, 3], yRange: [0, 9] }]));
    expect(ops(page2)).toEqual(["erase:all", "plot:g2"]);
    // a point on an unknown plane next to a graph: no second set of axes is drawn
    expect(ops(fix(parseBoard([{ op: "point", id: "p", plane: "nope", x: 1, y: 1 }])))).toEqual(["point:p"]);
    // after the graph is erased, a written point in this coordinates lesson brings a plane again
    const page3 = fix(parseBoard([{ op: "erase", target: "all" }, { op: "write", id: "A", x: 40, y: 40, text: "A(1; 3)" }]));
    expect(ops(page3)).toEqual(["erase:all", "plane:plane1", "write:A", "point:A-pt"]);
  });
});

it("the prompt tells the model not to wipe the plane while it still plots on it", () => {
  expect(BOARD_SPEC).toContain("TOZALAMA");
  expect(BOARD_SPEC).toContain('"rightOf":"<plane id>"');
});
