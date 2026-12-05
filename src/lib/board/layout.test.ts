import { describe, expect, it } from "vitest";
import { parseBoard, type BoardCommand, type DrawCommand } from "@/lib/ai/schema";
import { DEMO_LESSONS } from "@/lib/ai/mock/lessons";
import { layoutMainSegments, measure, mainLayouter, segBoxDist } from "./layout";
import { BOARD_H, BOARD_W, NOTE_PANEL, applyCommand, emptyBoard, fitToBoard, isDraw } from "./model";
import { rngFrom, strokesFor } from "@/components/board/handwriting";

type Seg = { board: BoardCommand[]; layer?: string };
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Replay the segments and return every pair of content drawings that overlap on screen. */
function collisions(segs: Seg[]) {
  let on = new Map<string, DrawCommand>();
  const bad: string[] = [];
  for (const s of segs)
    for (const c of s.board) {
      if (c.op === "erase") {
        if (c.target === "all") on = new Map();
        else on.delete(c.target);
        continue;
      }
      if (!isDraw(c) || c.op === "strike" || c.op === "arrow" || c.op === "tick" || c.op === "divider") continue;
      const b = measure(c);
      if (["write", "latex", "numberline", "fractionbar", "plot"].includes(c.op))
        for (const [id, o] of on) if (id !== c.id && overlaps(b, measure(o)) && !["circle", "ellipse"].includes(o.op)) bad.push(`${c.id}×${id}`);
      on.set(c.id, c);
    }
  return bad;
}

// What the LLM produced in the perimeter lesson (screenshot 17 Nov): a rectangle with side labels,
// then "P = 5 + 3 + 5 + 3 sm?" written straight across it.
const PERIMETER: Seg[] = [
  { board: [{ op: "write", id: "t", x: 260, y: 40, text: "Perimetr nima?", size: "l" }] },
  {
    board: [
      { op: "rect", id: "r", x: 460, y: 150, w: 150, h: 110 },
      { op: "write", id: "a", x: 500, y: 100, text: "5 sm", size: "s", color: "red" },
      { op: "write", id: "b", x: 500, y: 280, text: "5 sm", size: "s", color: "red" },
    ],
  },
  { board: [{ op: "write", id: "eq", x: 240, y: 180, text: "P = 5 + 3 + 5 + 3 sm?", size: "m" }] },
];

describe("main-layer layout", () => {
  it("reproduces the bug without layout", () => {
    expect(collisions(PERIMETER).length).toBeGreaterThan(0);
  });

  it("moves the equation off the rectangle and keeps the diagram intact", () => {
    const out = layoutMainSegments(PERIMETER);
    expect(collisions(out)).toEqual([]);
    // the rectangle and its labels did not move relative to each other
    const [r, a] = out[1].board as DrawCommand[];
    expect([(a as { x: number }).x - (r as { x: number }).x]).toEqual([40]);
  });

  it("keeps everything on the board and out of the note panel", () => {
    const out = layoutMainSegments(PERIMETER);
    for (const s of out)
      for (const c of s.board) {
        if (!isDraw(c)) continue;
        const b = measure(c);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(BOARD_W);
        expect(b.y + b.h).toBeLessThanOrEqual(BOARD_H);
        expect(overlaps(b, NOTE_PANEL)).toBe(false);
      }
  });

  it("wipes the board (new page) when there is no room left", () => {
    const rows: Seg[] = Array.from({ length: 14 }, (_, k) => ({
      board: [{ op: "write", id: `l${k}`, x: 40, y: 40, text: `Qator ${k}: 12 + 30 = 42`, size: "m" }],
    }));
    const out = layoutMainSegments(rows);
    expect(collisions(out)).toEqual([]);
    expect(out.some((s) => s.board.some((c) => c.op === "erase" && c.target === "all"))).toBe(true);
  });

  it("leaves a circle drawn around an existing answer where it is", () => {
    const lay = mainLayouter();
    lay({ board: [{ op: "write", id: "ans", x: 300, y: 300, text: "16 sm", size: "m" }] });
    const s = lay({ board: [{ op: "circle", id: "c", x: 280, y: 285, w: 150, h: 80, color: "yellow" }] });
    expect(s.board[0]).toMatchObject({ x: 280, y: 285 });
  });

  it("does not move the hand-made demo lessons", () => {
    for (const [, lesson] of Object.entries(DEMO_LESSONS)) {
      const before = collisions(lesson.segments as Seg[]).length;
      const out = layoutMainSegments(lesson.segments as Seg[]);
      expect(collisions(out).length).toBeLessThanOrEqual(before);
    }
  });

  // Live geo-perimeter lesson (LLM, 17 Nov): segments p1 and p5 exactly as cached in KV.
  const GEO_P1: Seg = {
    board: [
      { op: "write", id: "title", x: 50, y: 40, text: "Ko'pburchak perimetri", size: "l", color: "ink" },
      { op: "rect", id: "shape1", x: 400, y: 100, w: 200, h: 150, color: "blue" },
      { op: "write", id: "p_def", x: 50, y: 120, text: "Perimetr (P) = hamma tomonlar yig'indisi", size: "m", color: "green" },
    ],
  };
  const GEO_P5: Seg = {
    board: [
      { op: "erase", target: "all" },
      { op: "rect", id: "sq", x: 400, y: 100, w: 150, h: 150, color: "purple" },
      { op: "write", id: "sq_side", x: 450, y: 80, text: "4 sm", size: "s", color: "ink" },
      { op: "write", id: "sq_note", x: 50, y: 100, text: "Kvadrat: barcha tomonlar teng", size: "m", color: "purple" },
    ],
  };
  /** every drawing (shapes too) against everything already on the board */
  function anyOverlap(segs: Seg[]) {
    let on = new Map<string, DrawCommand>();
    const bad: string[] = [];
    for (const s of segs)
      for (const c of s.board) {
        if (c.op === "erase") {
          if (c.target === "all") on = new Map();
          else on.delete(c.target);
          continue;
        }
        if (!isDraw(c)) continue;
        for (const [id, o] of on) if (id !== c.id && overlaps(measure(c), measure(o))) bad.push(`${c.id}×${id}`);
        on.set(c.id, c);
      }
    return bad;
  }

  it("shrinks a line that is wider than the board instead of leaving it on top of things", () => {
    expect(measure(GEO_P1.board[2] as DrawCommand).w).toBeGreaterThan(BOARD_W); // the bug
    const out = layoutMainSegments([GEO_P1]);
    expect(anyOverlap(out)).toEqual([]);
    const def = out[0].board.find((c) => isDraw(c) && c.id === "p_def") as DrawCommand;
    expect(measure(def).w).toBeLessThanOrEqual(BOARD_W - 32);
  });

  it("does not glue a full line of text to the shape it overlaps; labels stay with the shape", () => {
    expect(anyOverlap([GEO_P5]).length).toBeGreaterThan(0); // the bug
    const out = layoutMainSegments([GEO_P5]);
    expect(anyOverlap(out)).toEqual([]);
    const sq = out[0].board.find((c) => isDraw(c) && c.id === "sq") as { x: number; y: number };
    const lbl = out[0].board.find((c) => isDraw(c) && c.id === "sq_side") as { x: number; y: number };
    // "4 sm" stays with the square: same x, just above its top edge
    expect(lbl.x - sq.x).toBe(50);
    const lb = measure(out[0].board.find((c) => isDraw(c) && c.id === "sq_side") as DrawCommand);
    expect(lb.y + lb.h).toBeLessThanOrEqual(sq.y);
    expect(sq.y - (lb.y + lb.h)).toBeLessThan(12);
  });

  it("keeps triangle side labels off the (diagonal) sides — measured against the real chalk", () => {
    // geo-perimeter p5 from the second live LLM run: a triangle drawn as 3 lines + side labels
    const TRI: Seg = {
      board: [
        { op: "line", id: "l1", from: [400, 339], to: [500, 139], color: "blue" },
        { op: "line", id: "l2", from: [500, 139], to: [600, 339], color: "blue" },
        { op: "line", id: "l3", from: [600, 339], to: [400, 339], color: "blue" },
        { op: "write", id: "side1", x: 370, y: 219, text: "3 sm", size: "s", color: "red" },
        { op: "write", id: "side2", x: 530, y: 219, text: "4 sm", size: "s", color: "red" },
        { op: "write", id: "side3", x: 480, y: 349, text: "5 sm", size: "s", color: "red" },
      ],
    };
    const lines = TRI.board.filter((c) => c.op === "line") as Extract<DrawCommand, { op: "line" }>[];
    const minGap = (segs: Seg[]) => {
      const labels = segs[0].board.filter((c) => c.op === "write") as DrawCommand[];
      return Math.min(...labels.flatMap((l) => lines.map((ln) => segBoxDist(ln.from, ln.to, measure(l)))));
    };
    expect(minGap([TRI])).toBeLessThan(2); // the bug: "4 sm" sits on the diagonal
    const out = layoutMainSegments([TRI]);
    expect(minGap(out)).toBeGreaterThanOrEqual(8);
    // labels only stepped aside, they still sit next to their side. "Aside" is measured in chalk, not in fixed px: a
    // label may move as far as it takes to clear the side it crosses by 8 px (+ 12 px for the 4 px steps), which is
    // ≈ 41 px at the old chalk (s = 36) — the old fixed 40 px — and grows with the chalk (s = 44: "3 sm" is 118 px
    // wide and reaches 44 px past its side, so no layout can clear it with a 40 px move).
    const need = (id: string) => {
      const l = measure(TRI.board.find((c) => isDraw(c) && c.id === id) as DrawCommand);
      const cx = l.x + l.w / 2;
      const cy = l.y + l.h / 2;
      return Math.max(
        0,
        ...lines.map(({ from: a, to: b }) => {
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          let nx = -(b[1] - a[1]) / len;
          let ny = (b[0] - a[0]) / len;
          if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) [nx, ny] = [-nx, -ny];
          // the label's corners on the far side of this side (negative = past it), only where the side really is
          if (segBoxDist(a, b, l) > 8) return 0;
          const deepest = Math.min(...[[l.x, l.y], [l.x + l.w, l.y], [l.x, l.y + l.h], [l.x + l.w, l.y + l.h]].map(([px, py]) => (px - a[0]) * nx + (py - a[1]) * ny));
          return 8 - deepest;
        }),
      );
    };
    for (const id of ["side1", "side2", "side3"]) {
      const before = TRI.board.find((c) => isDraw(c) && c.id === id) as { x: number; y: number };
      const after = out[0].board.find((c) => isDraw(c) && c.id === id) as DrawCommand & { x: number; y: number };
      expect(Math.hypot(after.x - before.x, after.y - before.y), id).toBeLessThanOrEqual(need(id) + 12);
      // …and it ends right next to a side (8–20 px away), not thrown across the board
      expect(Math.min(...lines.map((ln) => segBoxDist(ln.from, ln.to, measure(after)))), id).toBeLessThanOrEqual(20);
    }
  });

  it("a new rectangle that only grazes earlier text is moved; a frame around text stays", () => {
    // third live geo-perimeter run: p3's rectangle landed touching the p2 definition
    const lay = mainLayouter();
    lay({ board: [{ op: "write", id: "def", x: 50, y: 340, text: "Perimetr (P) = barcha tomonlar", size: "m" }] });
    const def = measure({ op: "write", id: "def", x: 50, y: 340, text: "Perimetr (P) = barcha tomonlar", size: "m" });
    const p3 = lay({
      board: [
        { op: "rect", id: "rect2", x: 400, y: def.y + def.h - 2, w: 200, h: 100, color: "green" },
        { op: "write", id: "w1", x: 480, y: def.y + def.h - 30, text: "5 sm", size: "s" },
      ],
    });
    const r = p3.board[0] as DrawCommand;
    expect(overlaps(measure(r), def)).toBe(false);
    // …but a box drawn AROUND the answer is an annotation and stays exactly where it was put
    const lay2 = mainLayouter();
    lay2({ board: [{ op: "write", id: "ans", x: 300, y: 300, text: "P = 16 sm", size: "m" }] });
    const box = lay2({ board: [{ op: "rect", id: "fr", x: 285, y: 290, w: 240, h: 70, color: "yellow" }] });
    expect(box.board[0]).toMatchObject({ x: 285, y: 290 });
  });

  it("geo-perimeter p1 then p5 lays out cleanly as one lesson", () => {
    expect(anyOverlap(layoutMainSegments([GEO_P1, GEO_P5]))).toEqual([]);
  });

  // Three real geo-perimeter lessons from VoiceLab's LLM (17 Nov), as cached in KV (after fitToBoard).
  // Checked against the REAL chalk strokes, not bounding boxes.
  describe("real LLM lessons (geo-perimeter)", () => {
    const pts = (c: DrawCommand) => strokesFor(c, rngFrom(7)).flatMap((s) => s.pts);
    const chalkGap = (a: [number, number][], b: [number, number][]) => {
      let m = Infinity;
      for (const p of a) for (const q of b) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
      return m;
    };
    for (const name of ["geo-perimeter-llm-1", "geo-perimeter-llm-2", "geo-perimeter-llm-3"]) {
      it(`${name}: no text touches other chalk, labels stay with their shape`, async () => {
        const raw = (await import(`./__fixtures__/${name}.json`)).default as Seg[];
        const out = layoutMainSegments(raw.map((s) => ({ ...s, board: s.board.map(fitToBoard) })));
        let st = emptyBoard();
        const bad: string[] = [];
        const lost: string[] = [];
        for (const s of out) {
          const shapesHere = s.board.filter((c) => isDraw(c) && ["rect", "circle", "ellipse", "line"].includes(c.op)) as DrawCommand[];
          for (const c of s.board) {
            if (isDraw(c)) {
              const P = pts(c);
              for (const e of st.els) {
                if (e.id === c.id) continue;
                const text = c.op === "write" || c.op === "latex" || e.cmd.op === "write" || e.cmd.op === "latex";
                if (text && chalkGap(P, pts(e.cmd)) < 3) bad.push(`${c.id}×${e.id}`);
              }
              // a short label next to a shape must not be thrown across the board
              if (c.op === "write" && c.text.length <= 6 && shapesHere.length)
                if (Math.min(...shapesHere.map((sh) => chalkGap(P, pts(sh)))) > 70) lost.push(`${c.id} "${c.text}"`);
            }
            st = applyCommand(st, c);
          }
        }
        expect(bad).toEqual([]);
        expect(lost).toEqual([]);
      });
    }
  });

  it("lines tracing a rectangle's perimeter follow the rectangle when the layout moves it", async () => {
    for (const name of ["geo-perimeter-llm-2", "geo-perimeter-llm-3"]) {
      const raw = (await import(`./__fixtures__/${name}.json`)).default as Seg[];
      const out = layoutMainSegments(raw.map((s) => ({ ...s, board: s.board.map(fitToBoard) })));
      const rect = out[0].board.find((c) => isDraw(c) && c.id === "rect1") as { x: number; y: number; w: number; h: number };
      const rawRect = raw[0].board.find((c) => isDraw(c) && c.id === "rect1") as { x: number; y: number };
      expect([rect.x, rect.y]).not.toEqual([rawRect.x, rawRect.y]); // the layout did move it…
      const corners = [
        [rect.x, rect.y],
        [rect.x + rect.w, rect.y],
        [rect.x + rect.w, rect.y + rect.h],
        [rect.x, rect.y + rect.h],
      ];
      // …and every perimeter line still starts and ends on one of its corners
      for (const id of ["l1", "l2", "l3", "l4"]) {
        const ln = out[1].board.find((c) => isDraw(c) && c.id === id) as Extract<DrawCommand, { op: "line" }>;
        for (const p of [ln.from, ln.to]) expect(Math.min(...corners.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(2);
      }
    }
  });

  it("passes note-layer segments through untouched", () => {
    const n: Seg = { layer: "note", board: [{ op: "write", id: "n", x: 600, y: 520, text: "eslatma", size: "s" }] };
    expect(mainLayouter()(n)).toBe(n);
  });
});

describe("relative placement (place)", () => {
  const seg = (board: unknown[]) => ({ id: "s", type: "explain" as const, say: "x", emotion: "neutral" as const, board: parseBoard(board) });
  const boxes = (segs: { board: BoardCommand[] }[]) => {
    const all: { id: string; b: ReturnType<typeof measure> }[] = [];
    for (const s of segs) for (const c of s.board) if (isDraw(c) && c.op !== "strike") all.push({ id: c.id, b: measure(c as DrawCommand) });
    return all;
  };
  const overlap = (a: ReturnType<typeof measure>, b: ReturnType<typeof measure>) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("parses place (object, string shorthand, top-level keys) and fills x/y placeholders", () => {
    const b = parseBoard([
      { op: "write", id: "a", text: "2+3", place: { row: "next" } },
      { op: "write", id: "b", text: "=5", place: "same" },
      { op: "write", id: "c", text: "6 sm", below: "a" },
      { op: "line", id: "l", from: [0, 0], to: [10, 10], place: { row: "next" } },
    ]) as (DrawCommand & { place?: unknown })[];
    expect(b).toHaveLength(4);
    expect(b[0].place).toEqual({ row: "next" });
    expect(b[1].place).toEqual({ row: "same" });
    expect(b[2].place).toEqual({ below: "a" });
    expect(b[3].place).toBeUndefined();
  });

  it("row:next stacks lines top-down and nothing overlaps", () => {
    const segs = layoutMainSegments([
      seg([{ op: "write", id: "t", text: "P = 2(a + b)", place: { row: "next" } }]),
      seg([{ op: "write", id: "s1", text: "a = 6, b = 4", place: { row: "next" } }]),
      seg([{ op: "write", id: "s2", text: "P = 2(6 + 4) = 20", place: { row: "next" } }]),
    ]);
    const all = boxes(segs);
    expect(all.map((x) => x.id)).toEqual(["t", "s1", "s2"]);
    for (let i = 1; i < all.length; i++) expect(all[i].b.y).toBeGreaterThan(all[i - 1].b.y + all[i - 1].b.h - 1);
    for (const c of segs.flatMap((s) => s.board)) expect((c as { place?: unknown }).place).toBeUndefined();
  });

  it("labels go beside/below their shape, without touching it", () => {
    const [s] = layoutMainSegments([
      seg([
        { op: "rect", id: "r", place: { row: "next" }, w: 240, h: 140 },
        { op: "write", id: "w", place: { below: "r" }, text: "6 sm", size: "s" },
        { op: "write", id: "h", place: { rightOf: "r" }, text: "4 sm", size: "s" },
      ]),
    ]);
    const [r, w, h] = boxes([s]).map((x) => x.b);
    expect(overlap(r, w)).toBe(false);
    expect(overlap(r, h)).toBe(false);
    expect(w.y).toBeGreaterThanOrEqual(r.y + r.h);
    expect(h.x).toBeGreaterThanOrEqual(r.x + r.w);
    // centred under / beside it
    expect(Math.abs(w.x + w.w / 2 - (r.x + r.w / 2))).toBeLessThan(12);
    expect(Math.abs(h.y + h.h / 2 - (r.y + r.h / 2))).toBeLessThan(12);
  });

  it("a full board starts a new page instead of writing over old lines", () => {
    const segs = layoutMainSegments(
      Array.from({ length: 12 }, (_, i) => seg([{ op: "write", id: `l${i}`, text: `${i} + ${i} = ${2 * i}`, place: { row: "next" } }])),
    );
    // replay on a model board and check no two visible main drawings overlap
    let board = emptyBoard();
    for (const s of segs) for (const c of s.board) board = applyCommand(board, c, "main");
    const vis = board.els.map((e) => measure(e.cmd));
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) expect(overlap(vis[i], vis[j])).toBe(false);
  });

  it("unknown target falls back to the next row", () => {
    const [s] = layoutMainSegments([
      seg([
        { op: "write", id: "a", text: "x + 2 = 5", place: { row: "next" } },
        { op: "write", id: "b", text: "x = 3", place: { below: "nope" } },
      ]),
    ]);
    const [a, b] = boxes([s]).map((x) => x.b);
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.h);
  });
});
