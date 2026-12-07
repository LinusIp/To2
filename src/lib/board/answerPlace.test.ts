// Live answers on the main board (board monitor, 7 Dec 2026, owner's Bug 2): placement rules, the model's
// on-board note layer, and a sweep — a typical answer asked at EVERY step of EVERY bundled lesson lands on the board,
// full size, on top of nothing.
import { describe, expect, it } from "vitest";
import { parseBoard, type BoardCommand, type LessonSegment } from "@/lib/ai/schema";
import { INTERRUPT_EXAMPLE } from "@/lib/ai/prompts/examples";
import { allPinned } from "@/lib/ai/pinned";
import { LESSON_SCRIPTS } from "@/data/lessons";
import { stateBeforeStep } from "@/lib/lesson/runner";
import { placeAnswerChalk, type AnswerWipe } from "./answerPlace";
import { measure, mainLayouter, type Box } from "./layout";
import { BOARD_H, BOARD_W, applyAll, applyCommand, emptyBoard, type BoardState } from "./model";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (b: Box) => b.x >= 0 && b.y >= 0 && b.x + b.w <= BOARD_W && b.y + b.h <= BOARD_H;
const W = (id: string, x: number, y: number, text: string, size: "s" | "m" | "l" = "m"): BoardCommand => ({ op: "write", id, x, y, text, size });

/** the route's layout of a live answer (src/app/api/tutor/route.ts: main layouter, top 122, phone toolbar kept free) */
function serverAnswer(segs: LessonSegment[]): BoardCommand[][] {
  const lay = mainLayouter({ top: 122, reserve: [{ x: 470, y: 0, w: 530, h: 112 }] });
  return segs.map((s) => lay({ ...s, board: parseBoard(s.board), layer: "main" }).board);
}

/** what the runner does with each answer step (runner.ts placeAnswer) */
function playAnswer(start: BoardState, steps: BoardCommand[][]) {
  let st: BoardState = { ...start, notesOnBoard: true };
  const wipes: AnswerWipe[] = [];
  for (const [k, chalk] of steps.entries()) {
    const r = placeAnswerChalk(chalk, st, steps.slice(k + 1)); // the runner passes the steps that have arrived
    wipes.push(r.wipe);
    if (r.wipe === "main") st = { ...st, els: st.els.filter((e) => e.layer === "note") };
    if (r.wipe === "all") st = { ...st, els: [] };
    st = applyAll(st, r.cmds, "note");
  }
  return { st, wipes };
}

/** nothing of the answer on the lesson's writing, nothing off the board */
function problems(st: BoardState): string[] {
  const out: string[] = [];
  const notes = st.els.filter((e) => e.layer === "note");
  const main = st.els.filter((e) => e.layer === "main");
  for (const n of notes) {
    const nb = measure(n.cmd);
    if (!inside(nb)) out.push(`${n.id} off the board`);
    for (const m of main) if (overlaps(nb, measure(m.cmd))) out.push(`${n.id} on ${m.id}`);
  }
  return out;
}

describe("the model: answers on the main board", () => {
  it("note text keeps its place and size (no slate row), in orange; white chalk turns orange too", () => {
    const st = applyAll({ ...emptyBoard(), notesOnBoard: true }, [W("n1", 300, 200, "6 : 2 = 3"), { ...W("n2", 300, 300, "x"), color: "ink" } as BoardCommand], "note");
    expect(st.els.map((e) => [e.row, e.cmd])).toEqual([
      [undefined, { op: "write", id: "n1", x: 300, y: 200, text: "6 : 2 = 3", size: "m", color: "orange" }],
      [undefined, { op: "write", id: "n2", x: 300, y: 300, text: "x", size: "m", color: "orange" }],
    ]);
  });
  it("drawings are kept (the slate dropped them)", () => {
    const fb: BoardCommand = { op: "fractionbar", id: "fb", x: 100, y: 100, w: 300, parts: 6, filled: 3 };
    expect(applyCommand({ ...emptyBoard(), notesOnBoard: true }, fb, "note").els).toHaveLength(1);
    expect(applyCommand(emptyBoard(), fb, "note").els).toHaveLength(0); // the v2 slate, unchanged
  });
  it("the v2 slate still works when the flag is off", () => {
    const st = applyCommand(emptyBoard(), W("n1", 0, 0, "qisqa izoh"), "note");
    expect(st.els[0].row).toBe(0);
    expect(st.els[0].cmd).toMatchObject({ size: "s", color: "yellow" });
  });
});

describe("placeAnswerChalk", () => {
  const lesson = applyAll(emptyBoard(), [W("a", 40, 40, "1/2 + 1/3"), W("b", 40, 140, "= 3/6 + 2/6"), W("c", 40, 240, "= 5/6")]);

  it("room beside the lesson: written there, the lesson stays, size unchanged", () => {
    const r = placeAnswerChalk([W("n1", 50, 130, "6 : 2 = 3")], lesson);
    expect(r.wipe).toBe("none");
    const { st } = playAnswer(lesson, [r.cmds]);
    expect(problems(st)).toEqual([]);
    expect(st.els.find((e) => e.id === "n1")!.cmd).toMatchObject({ size: "m", color: "orange" });
  });

  it("the next step of the answer goes straight under the one before, same left edge", () => {
    const { st, wipes } = playAnswer(lesson, [[W("n1", 50, 130, "6 : 2 = 3")], [W("n2", 50, 230, "6 : 3 = 2")]]);
    expect(wipes).toEqual(["none", "none"]);
    const [a, b] = ["n1", "n2"].map((id) => measure(st.els.find((e) => e.id === id)!.cmd));
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.h);
    expect(Math.abs(b.x - a.x)).toBeLessThan(1);
    expect(problems(st)).toEqual([]);
  });

  it("a diagram and its label move together", () => {
    const fb: BoardCommand = { op: "fractionbar", id: "fb", x: 60, y: 140, w: 300, parts: 6, filled: 3 };
    const r = placeAnswerChalk([fb, W("lb", 60, 220, "3/6")], lesson);
    const [f, l] = r.cmds as Extract<BoardCommand, { x: number; y: number }>[];
    expect(l.x - f.x).toBe(0);
    expect(l.y - f.y).toBe(80);
  });

  it("a plane moves and its points follow it (math coordinates)", () => {
    const r = placeAnswerChalk([{ op: "plane", id: "p", x: 40, y: 130 } as BoardCommand, { op: "point", id: "A", plane: "p", x: 2, y: 3, label: "A" } as BoardCommand], lesson);
    const { st } = playAnswer(lesson, [r.cmds]);
    expect(problems(st)).toEqual([]);
    expect(st.els.find((e) => e.id === "A")!.cmd).toMatchObject({ op: "point", x: 2, y: 3 });
  });

  it("no room: the lesson's work is wiped, the answer is written full size at the top", () => {
    const full = applyAll(emptyBoard(), [{ op: "rect", id: "full", x: 20, y: 20, w: 960, h: 585 }]);
    const r = placeAnswerChalk([W("n1", 50, 130, "bir xil bo'lak = oson")], full);
    expect(r.wipe).toBe("main");
    const box = measure(r.cmds[0] as Extract<BoardCommand, { op: "write" }>);
    expect(box.y).toBeLessThan(40);
    expect(inside(box)).toBe(true);
  });

  it("a long answer that no longer fits under itself wipes the whole board", () => {
    const steps = Array.from({ length: 8 }, (_, k) => [W(`n${k}`, 50, 130, `qator ${k + 1}: 1/2 = 3/6`, "l")]);
    const { st, wipes } = playAnswer(emptyBoard(), steps);
    expect(wipes).toContain("all");
    expect(problems(st)).toEqual([]);
    expect(st.els.every((e) => inside(measure(e.cmd)))).toBe(true);
  });

  it("highlights and strikes point at the lesson by id and are not moved", () => {
    const r = placeAnswerChalk([{ op: "highlight", target: "c" }, W("n1", 50, 130, "6")], lesson);
    expect(r.cmds[0]).toEqual({ op: "highlight", target: "c" });
  });
});

describe("a question at EVERY step of EVERY bundled lesson (one typical answer each)", () => {
  const answers: [string, BoardCommand[][]][] = [
    ["two text lines (the prompt's example)", serverAnswer(JSON.parse(INTERRUPT_EXAMPLE) as LessonSegment[])],
    [
      "a fraction bar with a line under it",
      serverAnswer([
        { id: "d1", type: "explain", emotion: "neutral", say: "Mana.", board: [{ op: "fractionbar", id: "fb", place: { row: "next" }, w: 360, parts: 6, filled: 3 } as BoardCommand] },
        { id: "d2", type: "explain", emotion: "neutral", say: "Demak.", board: [{ op: "write", id: "fw", place: { row: "next" }, text: "3/6 = 1/2" } as BoardCommand] },
      ]),
    ],
  ];
  for (const [name, steps] of answers)
    it(name, () => {
      const bad: string[] = [];
      for (const [id, s] of Object.entries(LESSON_SCRIPTS))
        for (let i = 0; i <= s.steps.length; i++) {
          const { st } = playAnswer(stateBeforeStep(s, i), steps);
          bad.push(...problems(st).map((p) => `${id} step ${i}: ${p}`));
          // full size: what the server laid out is what is written (the slate made everything size "s")
          for (const e of st.els.filter((x) => x.layer === "note" && x.cmd.op === "write")) if ((e.cmd as { size?: string }).size === "s") bad.push(`${id} step ${i}: ${e.id} small`);
        }
      expect(bad).toEqual([]);
    });
});

describe("the pinned demo answers (CLAUDE.md §15 step 5) at every step of the fractions lesson", () => {
  // as the route sends them to the v4 lesson: full size (the slate's size "s" dropped), main layouter, top 122
  const full = (b: BoardCommand[]) => b.map((c) => (c.op === "write" && c.size === "s" ? (({ size: _s, ...w }) => w)(c) : c) as BoardCommand);
  const frac = LESSON_SCRIPTS["frac-add-unlike"];
  it("on the board, nothing on the lesson; the demo tutor's answers beside the lesson while it leaves room", () => {
    const bad: string[] = [];
    const wipes: Record<AnswerWipe, number> = { none: 0, main: 0, all: 0 };
    for (const p of allPinned()) {
      const steps = serverAnswer(p.segments.map((s) => ({ ...s, board: full(parseBoard(s.board)) })));
      for (let i = 0; i <= frac.steps.length; i++) {
        const start = stateBeforeStep(frac, i);
        const { st, wipes: w } = playAnswer(start, steps);
        for (const x of w) wipes[x]++;
        bad.push(...problems(st).map((x) => `${p.characterId} "${p.question}" step ${i}: ${x}`));
        // the demo tutor (Blokbek, §15): the first boards (task + fraction bars) leave the lower-left free, so his
        // answers are never wiped there. (Lola's / Ziyo's "bir xil bo'laklar kerak" needs 3 lines + 2 lines = 397 px
        // there, 382 px are free: their lesson is wiped and comes back on "Davom et".)
        if (p.characterId === "blokbek" && i <= 3 && w.includes("main")) bad.push(`${p.characterId} "${p.question}" step ${i}: lesson wiped on a half-empty board`);
      }
    }
    expect(bad).toEqual([]);
    expect(wipes.all).toBe(0);
    if (process.env.BOARD_CHECK) console.log("pinned answers in the fractions lesson:", JSON.stringify(wipes));
  });
});
