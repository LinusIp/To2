// The 4 demo lesson scripts: shape, content rules, maths (mathjs + the real answer checker) and board layout.
import { describe, expect, it } from "vitest";
import { create, all } from "mathjs";
import { DEMO_SCRIPTS, demoScriptFor } from "./index";
import { parseLessonScript, validateLessonScript, type AskStep, type LessonScript } from "@/lib/lesson/script";
import { checkAnswer } from "@/lib/learning/checker";
import { applyCommand, emptyBoard, isDraw, SIDE_BOARD, type BoardState } from "@/lib/board/model";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import type { BoardCommand, DrawCommand } from "@/lib/ai/schema";
import fracJson from "./frac-add-unlike.json";

const math = create(all, { number: "number" });
const scripts = Object.values(DEMO_SCRIPTS);
const asks = (s: LessonScript) => s.steps.filter((x): x is AskStep => x.kind === "ask");
const chalkOf = (s: LessonScript): BoardCommand[] => s.steps.flatMap((x) => (x.kind === "say" || x.kind === "write" ? x.chalk ?? [] : []));

describe("demo lesson scripts", () => {
  it("has the 4 demo lessons", () => {
    expect(Object.keys(DEMO_SCRIPTS).sort()).toEqual(["eq-two-step", "frac-add-unlike", "geo-area-rect", "pct-of-number"]);
    expect(demoScriptFor("frac-add-unlike")?.id).toBe("demo-frac-add-unlike");
    expect(demoScriptFor("nope")).toBeUndefined();
  });

  it("the raw JSON parses (strict chalk)", () => {
    const r = parseLessonScript(fracJson);
    expect(r.ok ? [] : r.errors).toEqual([]);
  });

  for (const s of scripts) {
    describe(s.skillId, () => {
      it("validates with no errors and no warnings", () => {
        const v = validateLessonScript(s);
        expect(v.issues.map((i) => `${i.level} ${i.stepId ?? ""} ${i.rule}: ${i.message}`)).toEqual([]);
        expect(v.ok).toBe(true);
      });

      it("is 8–14 steps, at least 2 asks, at most 1 self-correction", () => {
        expect(s.steps.length).toBeGreaterThanOrEqual(8);
        expect(s.steps.length).toBeLessThanOrEqual(14);
        expect(asks(s).length).toBeGreaterThanOrEqual(2);
        expect(chalkOf(s).filter((c) => c.op === "strike").length).toBeLessThanOrEqual(1);
      });

      it("every ask has hints, a right and a wrong line", () => {
        for (const a of asks(s)) {
          expect(a.hints.length, a.id).toBeGreaterThanOrEqual(1);
          expect(a.right.length).toBeGreaterThan(0);
          expect(a.wrong.length).toBeGreaterThan(0);
        }
      });

      it("the answer is written in yellow, circled, with a green tick", () => {
        const chalk = chalkOf(s);
        const ans = chalk.find((c) => (c.op === "write" || c.op === "latex") && c.id === "ans");
        expect(ans && "color" in ans ? ans.color : undefined).toBe("yellow");
        const ring = chalk.find((c) => (c.op === "ellipse" || c.op === "circle") && c.color === "yellow");
        expect(ring).toBeTruthy();
        expect(chalk.some((c) => c.op === "tick")).toBe(true);
        // the ring really surrounds the answer
        const b = boxOf([ans as DrawCommand]);
        const r = ring as unknown as { x: number; y: number; w: number; h: number };
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        for (const [px, py] of [[b.x1, b.y1], [b.x2, b.y1], [b.x1, b.y2], [b.x2, b.y2]]) {
          expect(((px - cx) / (r.w / 2)) ** 2 + ((py - cy) / (r.h / 2)) ** 2, `${s.skillId} ring`).toBeLessThan(1.35);
        }
      });

      it("side calculations sit in the right column, behind a divider", () => {
        const chalk = chalkOf(s);
        const div = chalk.find((c) => c.op === "divider");
        expect(div).toBeTruthy();
        const dx = (div as { x: number }).x;
        const side = chalk.filter((c) => (c.op === "write" || c.op === "latex") && c.size === "s" && c.color === "yellow");
        expect(side.length).toBeGreaterThan(0);
        for (const c of side) expect((c as { x: number }).x, (c as { id: string }).id).toBeGreaterThan(dx);
      });

      it("every chalk character has a handwriting glyph", () => {
        for (const c of chalkOf(s)) {
          if (c.op !== "write" && c.op !== "latex") continue;
          const raw = c.op === "write" ? c.text : c.tex.replace(/\\frac|\\%|[{}]/g, "");
          for (const ch of raw) {
            if (ch === " " || ch === "\n") continue;
            expect(strokesFor({ op: "write", id: "g", x: 0, y: 0, text: ch }, rngFrom(1)).length, `${c.id}: no glyph for "${ch}"`).toBeGreaterThan(0);
          }
        }
      });

      it("spoken lines are Uzbek Latin (no Cyrillic, no typographic apostrophes mixed in)", () => {
        const text = JSON.stringify(s.steps.map((x) => ("text" in x ? x.text : "")).concat(asks(s).flatMap((a) => [...a.hints, a.right, a.wrong])));
        expect(text).not.toMatch(/[Ѐ-ӿ]/);
        expect(text).not.toMatch(/[ʻʼ‘’`]/);
      });
    });
  }
});

// ── maths ───────────────────────────────────────────────────────────────────

/** Each ask, recomputed independently with mathjs. */
const TRUTH: Record<string, string> = {
  "f-ask-lcm": "lcm(2, 3)",
  "f-ask-third": "1 * (6 / 3)", // 1/3 = ?/6
  "f-ask-sum": "3/6 + 2/6",
  "e-ask-8": "11 - 3",
  "e-ask-x": "(11 - 3) / 2",
  "p-ask-quarter": "25 / 100",
  "p-ask-30": "120 * 25 / 100",
  "p-ask-40": "80 * 50 / 100",
  "a-ask-row": "5",
  "a-ask-area": "5 * 3",
  "a-ask-32": "8 * 4",
};

describe("demo lesson maths", () => {
  const all = scripts.flatMap(asks);

  it("every numeric ask has an independent truth value", () => {
    const numeric = all.filter((a) => a.expect.kind !== "choice").map((a) => a.id);
    expect(numeric.sort()).toEqual(Object.keys(TRUTH).sort());
  });

  for (const a of all) {
    it(`${a.id}: the answer is correct and accepted by the checker`, () => {
      expect(checkAnswer(a.expect, a.expect.answer).correct).toBe(true);
      if (a.expect.kind !== "choice") {
        const v = math.evaluate(TRUTH[a.id]) as number;
        expect(checkAnswer(a.expect, String(v)).correct).toBe(true);
        expect(Math.abs((math.evaluate(a.expect.answer.replace(/:/g, "/")) as number) - v)).toBeLessThan(1e-9);
      }
      // every distractor is really wrong, and no two choices are equal
      for (const c of a.expect.choices ?? []) {
        if (c === a.expect.answer) continue;
        expect(checkAnswer(a.expect, c).correct, `${a.id} choice ${c}`).toBe(false);
      }
      const ch = a.expect.choices ?? [];
      expect(new Set(ch).size).toBe(ch.length);
    });
  }

  it("the equation's choice answer is the step that keeps the balance", () => {
    // 2x + 3 = 11 → subtract 3 on BOTH sides → 2x = 8 → x = 4; check by substitution
    const x = (11 - 3) / 2;
    expect(2 * x + 3).toBe(11);
  });

  it("the deliberate self-corrections are real mistakes", () => {
    expect(math.evaluate("1/2 + 1/3")).not.toBeCloseTo(math.evaluate("2/5") as number); // fractions: 2/5 is wrong
    expect(math.evaluate("2/5") as number).toBeLessThan(math.evaluate("1/2") as number); // …and smaller than 1/2
    expect(2 * 6 + 3).not.toBe(11); // equation: x = 6 does not satisfy 2x + 3 = 11
    expect(120 - 25).not.toBe((120 * 25) / 100); // percentages: 95 is not 25 % of 120
  });

  /** Turn board chalk text into mathjs, or null when it is not pure arithmetic (has variables, "?" …). */
  function arith(raw: string): string | null {
    let s = raw
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "(($1)/($2))")
      .replace(/\\%/g, "%")
      .replace(/EKUK\((\d+); (\d+)\)/g, "lcm($1,$2)")
      .replace(/(\d+) ning (\d+)% i/g, "($1*$2/100)")
      .replace(/(\d+)%/g, "($1/100)")
      .replace(/\s*m²|\s+m\b/g, "")
      .replace(/·/g, "*")
      .replace(/:/g, "/")
      .replace(/−/g, "-");
    if (s.includes("?")) return null;
    s = s.replace(/^\s*[a-zA-Z]\s*=/, ""); // "S = …", "x = …"
    if (/[a-zA-Z](?!cm\()/.test(s.replace(/lcm\(/g, ""))) return null;
    return s;
  }

  it("every finished equality written on the board is true (except the struck mistakes)", () => {
    let checked = 0;
    for (const s of scripts) {
      for (const c of chalkOf(s)) {
        if ((c.op !== "write" && c.op !== "latex") || c.id === "wrong") continue;
        const raw = c.op === "write" ? c.text : c.tex;
        const [eqPart, notEq] = raw.split("≠");
        const ltParts = eqPart.split("<");
        const e = arith(ltParts[0]);
        if (e === null) continue;
        const sides = e.split("=").map((x) => x.trim()).filter(Boolean);
        const vals = sides.map((x) => math.evaluate(x) as number);
        for (const v of vals) expect(v, `${s.skillId} ${c.id}: ${raw}`).toBeCloseTo(vals[0], 9);
        if (notEq !== undefined) expect(math.evaluate(arith(notEq)!) as number).not.toBeCloseTo(vals[0]);
        if (ltParts[1] !== undefined) expect(vals[0]).toBeLessThan(math.evaluate(arith(ltParts[1])!) as number);
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(15);
  });

  it("fraction bars match their labels", () => {
    for (const s of scripts) {
      for (const c of chalkOf(s)) {
        if (c.op !== "fractionbar" || !c.label || !c.label.includes("/")) continue;
        const [n, d] = c.label.split("/").map(Number);
        expect(c.filled / c.parts, `${s.skillId} ${c.id}`).toBeCloseTo(n / d, 9);
        expect(c.parts, `${c.id} drawn in its own denominator`).toBe(d);
      }
    }
  });
});

// ── board layout (real handwriting strokes) ─────────────────────────────────

interface Box { x1: number; y1: number; x2: number; y2: number }

function boxOf(cmds: DrawCommand[], seed = 7): Box {
  const pts = cmds.flatMap((c) => strokesFor(c, rngFrom(seed)).flatMap((st) => st.pts));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}
const overlaps = (a: Box, b: Box, pad = 2) => a.x1 + pad < b.x2 && b.x1 + pad < a.x2 && a.y1 + pad < b.y2 && b.y1 + pad < a.y2;
/** Elements that carry content and must not touch each other (lines/rings/ticks/arrows/strikes are drawn over things on purpose). */
const SOLID = new Set(["write", "latex", "fractionbar", "rect", "numberline", "plot"]);

describe("demo lesson board layout", () => {
  for (const s of scripts) {
    it(`${s.skillId}: every stroke stays on the board, nothing overlaps, the interruption slate stays free`, () => {
      let board: BoardState = emptyBoard();
      for (const step of s.steps) {
        if (step.kind !== "say" && step.kind !== "write") continue;
        for (const c of step.chalk ?? []) board = applyCommand(board, c);
        const els = board.els.filter((e) => isDraw(e.cmd));
        for (const seed of [1, 7, 42]) {
          const boxes = els.map((e) => ({ id: e.id, op: e.cmd.op, b: boxOf([e.cmd], seed) }));
          for (const { id, b } of boxes) {
            expect(b.x1, `${step.id}/${id} left`).toBeGreaterThanOrEqual(4);
            expect(b.y1, `${step.id}/${id} top`).toBeGreaterThanOrEqual(4);
            expect(b.x2, `${step.id}/${id} right`).toBeLessThanOrEqual(996);
            expect(b.y2, `${step.id}/${id} bottom`).toBeLessThanOrEqual(621);
          }
          const solid = boxes.filter((x) => SOLID.has(x.op));
          for (let i = 0; i < solid.length; i++)
            for (let j = i + 1; j < solid.length; j++)
              expect(overlaps(solid[i].b, solid[j].b), `${step.id}: ${solid[i].id} overlaps ${solid[j].id}`).toBe(false);
          const slate: Box = { x1: SIDE_BOARD.x, y1: SIDE_BOARD.y, x2: SIDE_BOARD.x + SIDE_BOARD.w, y2: SIDE_BOARD.y + SIDE_BOARD.h };
          for (const { id, op, b } of boxes) if (op !== "divider") expect(overlaps(b, slate, 0), `${step.id}/${id} is on the side slate`).toBe(false);
        }
      }
    });
  }
});
