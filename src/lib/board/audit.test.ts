// Board monitor (7 Dec 2026): every board a learner can be shown — bundled scripts, mock lessons, canned lessons for
// every maths skill, saved real LLM lessons and answers — is played through the board model and audited: nothing off
// the board, no writing on writing, side calculations behind the divider, no squeezed or doubly-labelled number lines,
// no y axis drawn as a number line. A new lesson or a layout change that breaks a board fails here.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseBoard, type BoardCommand, type LessonSegment } from "@/lib/ai/schema";
import { DEMO_LESSONS } from "@/lib/ai/mock/lessons";
import { LESSON_SCRIPTS } from "@/data/lessons";
import { cannedLesson } from "@/lib/ai/canned";
import { segmentsToSteps } from "@/lib/ai/llmSteps";
import { SKILLS } from "@/data/skills";
import { auditLesson, type BoardIssue } from "./audit";
import { mainLayouter } from "./layout";
import bug from "./__fixtures__/coord-bug-7dec.json";
import pctBug from "./__fixtures__/pct-intro-cache-7dec.json";
import coordLive from "./__fixtures__/coord-live-7dec.json";

// the route's phone reserves (src/app/api/tutor/route.ts)
const PHONE_TOOLBAR = { x: 470, y: 0, w: 530, h: 112 };
const PHONE_BACK = { x: 0, y: 0, w: 92, h: 76 };
const chalkOf = (steps: readonly unknown[]) => steps.map((s) => ({ board: ((s as { chalk?: BoardCommand[] }).chalk ?? []) as BoardCommand[] }));
const show = (issues: BoardIssue[]) => issues.map((i) => `p${i.page} ${i.kind} ${i.ids.join("+")}: ${i.detail}`);
const coords = (s: { section: string; title_uz: string }) => /koordinat/i.test(`${s.section} ${s.title_uz}`);

describe("board audit: bundled lesson scripts (sent as written)", () => {
  for (const [id, s] of Object.entries(LESSON_SCRIPTS))
    it(id, () => expect(show(auditLesson(chalkOf(s.steps), { divider: true }).issues)).toEqual([]));
});

describe("board audit: mock lessons, laid out like the route (segments)", () => {
  for (const [id, l] of Object.entries(DEMO_LESSONS))
    it(id, () => {
      const lay = mainLayouter({ reserve: [PHONE_TOOLBAR, PHONE_BACK] });
      const lists = l.segments.map((s) => (s.layer === "note" ? s : lay(s)));
      expect(show(auditLesson(lists, { notePanel: true }).issues)).toEqual([]);
    });
});

describe("board audit: canned lessons (mock mode, LLM fallback) for every maths skill, laid out like the route (steps)", () => {
  it("all skills", () => {
    const bad: string[] = [];
    for (const sk of SKILLS) {
      const lay = mainLayouter({ repair: { coordinates: coords(sk) } });
      const lists = chalkOf(segmentsToSteps(cannedLesson(sk), sk.id)).map((l) => lay(l));
      bad.push(...show(auditLesson(lists).issues).map((x) => `${sk.id} ${x}`));
    }
    expect(bad).toEqual([]);
  });
});

describe("board audit: saved real LLM output", () => {
  for (const f of ["geo-perimeter-llm-1", "geo-perimeter-llm-2", "geo-perimeter-llm-3"])
    it(`${f}: laid out with the phone reserves, nothing collides (the note panel may be given up on a full page)`, () => {
      const raw = JSON.parse(fs.readFileSync(path.join(__dirname, "__fixtures__", `${f}.json`), "utf8")) as LessonSegment[];
      const lay = mainLayouter({ reserve: [PHONE_TOOLBAR, PHONE_BACK] });
      const lists = raw.map((s) => ({ ...s, board: parseBoard(s.board) })).map((s) => (s.layer === "note" ? s : lay(s)));
      expect(show(auditLesson(lists, { notePanel: true }).issues.filter((i) => i.kind !== "note-panel"))).toEqual([]);
    });

  it("live answers from the answer-speed bench (as the client shows them: note → slate, main → board)", () => {
    const bad: string[] = [];
    for (const f of ["bench-baseline.json", "bench-after-warm.json"]) {
      const p = path.resolve(__dirname, "../../../docs/plan/answer-speed", f);
      const d = JSON.parse(fs.readFileSync(p, "utf8")) as { interrupt: { question: string; steps: unknown[]; meta?: { display?: string } }[] };
      for (const a of d.interrupt) {
        const layer = a.meta?.display === "main" ? ("main" as const) : ("note" as const);
        const lists = chalkOf(a.steps).map((l) => ({ board: parseBoard(l.board), layer }));
        bad.push(...show(auditLesson(lists).issues).map((x) => `${f} "${a.question}": ${x}`));
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("board audit: the 7 Dec coordinates board", () => {
  const play = (repair: boolean) => {
    const lay = mainLayouter({ repair: repair ? { coordinates: true } : false });
    return auditLesson((bug.steps as unknown[][]).map((s) => lay({ board: parseBoard(s) })));
  };
  it("before (no repair): the audit sees what the owner saw", () => {
    const kinds = new Set(play(false).issues.map((i) => i.kind));
    expect(kinds.has("y-axis-numberline")).toBe(true);
    expect(kinds.has("numberline-narrow")).toBe(true);
    expect(kinds.has("numberline-marks")).toBe(true);
  });
  it("after (repaired): a clean board with one plane", () => {
    const r = play(true);
    expect(show(r.issues)).toEqual([]);
    expect(r.pages.at(-1)!.els.filter((e) => e.cmd.op === "plane")).toHaveLength(1);
  });
});

// Skills with no authored lesson are drawn live by the LLM (board monitor recheck, 7 Dec 2026). No VoiceLab calls: a
// typical board for each kind of drawing, written the way the prompt asks ("place") and the way a careless model writes
// it (raw x/y, everything on top of each other at the top-left), laid out like the route, must come out clean.
describe("board audit: what the LLM draws live for skills with no authored lesson", () => {
  const W = (id: string, text: string, place: Record<string, string>, size: "s" | "m" = "m") => ({ op: "write", id, text, size, place });
  const row = { row: "next" };
  const KINDS: [string, string, Record<string, unknown>[][]][] = [
    ["coordinates", "coord-plane", [[W("t", "Koordinata tekisligi", row)], [{ op: "plane", id: "tek", place: row, xRange: [-5, 5], yRange: [-5, 5] }, { op: "point", id: "pA", plane: "tek", x: 2, y: 3, label: "A" }], [W("a", "A(2; 3)", { rightOf: "tek" })]]],
    ["a function graph", "lin-graph", [[W("f", "y = 2x + 1", row)], [{ op: "plot", id: "g", place: row, w: 360, h: 260, fn: "2*x+1", xRange: [-3, 3], yRange: [-5, 7] }], [W("v", "x = 1 bo'lsa, y = 3", { rightOf: "g" }, "s")]]],
    ["geometry shapes", "geo-area-triangle", [[{ op: "rect", id: "r", place: row, w: 260, h: 150 }, W("w", "6 sm", { below: "r" }, "s"), W("h", "4 sm", { rightOf: "r" }, "s")], [W("s", "S = 6 · 4 = 24", row)], [{ op: "circle", id: "c", place: row, w: 160, h: 160 }, W("rr", "r = 3 sm", { rightOf: "c" }, "s")]]],
    ["a number line", "int-add-sub", [[W("q", "−3 + 5 = ?", row)], [{ op: "numberline", id: "nl", place: row, w: 200, min: -5, max: 5, marks: [-3, -2, -1, 0, 1, 2] }], [W("a", "−3 + 5 = 2", row)]]],
    ["fractions", "frac-compare", [[W("q", "3/4 va 2/3", row)], [{ op: "fractionbar", id: "b1", place: row, w: 320, parts: 4, filled: 3, color: "blue", label: "3/4" }, { op: "fractionbar", id: "b2", place: row, w: 320, parts: 3, filled: 2, color: "red", label: "2/3" }], [W("a", "9/12 > 8/12, demak 3/4 > 2/3", row)]]],
  ];
  /** the same boards with raw coordinates instead of "place": every step starts at the same top-left spot, a step's
   *  drawings side by side (two of a step's own labels on the very same spot stay there: a step moves as one block) */
  const raw = (steps: Record<string, unknown>[][]) => steps.map((s) => s.map(({ place: _p, ...c }, j) => (c.op === "point" ? c : { ...c, x: 40 + j * 420, y: 130 })));
  for (const [kind, skillId, steps] of KINDS)
    for (const [how, list] of [["place", steps], ["raw x/y", raw(steps)]] as const)
      it(`${kind} (${skillId}), ${how}`, () => {
        const sk = SKILLS.find((s) => s.id === skillId)!;
        const lay = mainLayouter({ reserve: [PHONE_TOOLBAR, PHONE_BACK], repair: { coordinates: coords(sk) } });
        const r = auditLesson(list.map((b) => lay({ board: parseBoard(b) })));
        expect(show(r.issues)).toEqual([]);
        // nothing the model drew was dropped (a fixed number line is still there, a plane still has its point)
        const ids = new Set(r.pages.flatMap((p) => p.els.map((e) => e.id)));
        for (const c of list.flat()) if (typeof c.id === "string") expect(ids.has(c.id), `${c.id} kept`).toBe(true);
      });
});

// The owner's 7 Dec percentages screenshot (Ziyo, pct-intro, a live LLM lesson served from the step cache): on main the
// route sent cached steps as they were stored — raw LLM coordinates, no layout. Rebuilt from the screenshot in
// __fixtures__/pct-intro-cache-7dec.json; the route's cached path is tested end to end in route.steps.test.ts.
describe("board audit: the 7 Dec percentages board (cached LLM steps)", () => {
  const chalk = (pctBug.steps as { chalk?: unknown[] }[]).map((s) => ({ board: parseBoard(s.chalk ?? []) }));
  it("before (as main sent it, no layout): what the owner saw", () => {
    const kinds = show(auditLesson(chalk).issues);
    expect(kinds.some((k) => k.includes("off-board def"))).toBe(true); // "= Yuzdan b…" past the right edge
    expect(kinds.some((k) => k.includes("overlap def+one"))).toBe(true); // "1 bo'lak = 1%" on the definition
    expect(kinds.some((k) => k.includes("overlap def+eq"))).toBe(true); // "1% = 1/100" on the definition
    expect(kinds.some((k) => k.includes("divider def+div"))).toBe(true); // the side column cut through it
  });
  it("after (the route's layout for steps): clean, the shaded cell stays inside its square", () => {
    const lay = mainLayouter({ repair: { coordinates: false } });
    const r = auditLesson(chalk.map((l) => lay(l)));
    expect(show(r.issues)).toEqual([]);
    const els = r.pages.at(-1)!.els;
    for (const id of ["def", "one", "eq", "sq", "cell"]) expect(els.some((e) => e.id === id), id).toBe(true);
    const [sq, cell] = ["sq", "cell"].map((id) => els.find((e) => e.id === id)!.cmd as { x: number; y: number });
    expect([cell.x - sq.x, cell.y - sq.y]).toEqual([0, 0]);
  });
});

// The real VoiceLab LLM's coord-plane lesson (owner-approved LLM-only check, 7 Dec): step 2 erases the board, plane
// included, then A, B, C are plotted on the erased "main-plane" — without the repair nothing is plotted at all.
describe("board audit: the real LLM's coordinates lesson (points on an erased plane)", () => {
  const chalk = (coordLive.steps as { chalk?: unknown[] }[]).filter((s) => s.chalk?.length).map((s) => ({ board: parseBoard(s.chalk!) }));
  const final = (repair: boolean) => {
    const lay = mainLayouter({ repair: repair ? { coordinates: true } : false });
    const r = auditLesson(chalk.map((l) => lay(l)));
    return { r, els: r.pages.at(-1)!.els };
  };
  it("before (no repair): the last page has no plane and no plotted point — only the texts", () => {
    const { els } = final(false);
    expect(els.filter((e) => e.cmd.op === "plane" || e.cmd.op === "point")).toEqual([]);
    expect(els.map((e) => e.id)).toEqual(expect.arrayContaining(["labelA", "labelB", "labelC"]));
  });
  it("after: the plane comes back (same id, size, ranges) and A, B, C are plotted on it; the audit is clean", () => {
    const { r, els } = final(true);
    expect(show(r.issues)).toEqual([]);
    const planes = els.filter((e) => e.cmd.op === "plane");
    expect(planes.map((p) => p.id)).toEqual(["main-plane"]);
    expect(planes[0].cmd).toMatchObject({ xRange: [-5, 5], yRange: [-5, 5] });
    const pts = els.filter((e) => e.cmd.op === "point").map((e) => e.cmd as { x: number; y: number; label?: string });
    expect(pts.map((p) => [p.label, p.x, p.y])).toEqual([["A", 2, 3], ["B", -3, 2], ["C", 4, 0]]);
    expect(els.find((e) => e.id === "coord-rule")).toBeTruthy(); // the definition stays, beside the plane
  });
});
