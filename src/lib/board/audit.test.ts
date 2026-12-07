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
