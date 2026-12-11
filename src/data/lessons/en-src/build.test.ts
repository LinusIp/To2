// Checks every English lesson source (./lessons) and keeps src/data/lessons/<skillId>.json in sync with it.
//   pnpm vitest run --maxWorkers=1 src/data/lessons/en-src/build.test.ts                 check + compare
//   WRITE=1 pnpm vitest run --maxWorkers=1 src/data/lessons/en-src/build.test.ts         (re)write the JSON files
//   ONLY=en-have-got WRITE=1 pnpm vitest run --maxWorkers=1 src/data/lessons/en-src/build.test.ts   one lesson
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fmt } from "./dsl";
import { loadLessonScript, validateLessonScript } from "@/lib/lesson/script";
import { MISCONCEPTION_IDS } from "@/data/lessons/misconceptions";
import { CURRICULA } from "@/data/curricula";
import { applyCommand, emptyBoard, isDraw, type BoardState } from "@/lib/board/model";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import type { DrawCommand } from "@/lib/ai/schema";
import { EN_LESSON_SOURCES } from "./index";

const SKILL_IDS = Object.values(CURRICULA).flatMap((c) => c.skills.map((s) => s.id));
const SOLID = new Set(["write", "latex", "fractionbar", "rect", "numberline", "plot"]);
function boxOf(c: DrawCommand, seed: number) {
  const pts = strokesFor(c, rngFrom(seed)).flatMap((st) => st.pts);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}
const overlaps = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>, pad = 2) => a.x1 + pad < b.x2 && b.x1 + pad < a.x2 && a.y1 + pad < b.y2 && b.y1 + pad < a.y2;

describe("English lesson sources", () => {
  for (const make of EN_LESSON_SOURCES) {
    // a builder that throws (a row too wide…) fails only its own test, never the others
    let raw: ReturnType<typeof make> = null;
    let err: unknown = null;
    try {
      raw = make();
    } catch (e) {
      err = e;
    }
    if (!raw && !err) continue;
    const skillId = raw ? raw.id.replace(/^path-/, "") : make.name;
    if (process.env.ONLY && process.env.ONLY !== skillId) continue;
    it(`${skillId}: valid, laid out, and equal to its JSON`, () => {
      if (err || !raw) throw err;
      const s = loadLessonScript(raw, raw.skillId);
      const v = validateLessonScript(s, { skillIds: SKILL_IDS, misconceptionIds: MISCONCEPTION_IDS });
      const problems = v.issues.filter((i) => i.level === "error").map((i) => `${i.level} ${i.stepId ?? ""} ${i.rule}: ${i.message}`);
      let board: BoardState = emptyBoard();
      for (const step of s.steps) {
        if (step.kind !== "say" && step.kind !== "write") continue;
        for (const c of step.chalk ?? []) board = applyCommand(board, c);
        const els = board.els.filter((e) => isDraw(e.cmd));
        for (const seed of [1, 7, 42]) {
          const boxes = els.map((e) => ({ id: e.id, op: e.cmd.op, b: boxOf(e.cmd as DrawCommand, seed) }));
          for (const { id, b } of boxes) if (b.x1 < 4 || b.y1 < 4 || b.x2 > 996 || b.y2 > 620) problems.push(`bounds ${step.id}/${id} ${JSON.stringify(b)}`);
          const solid = boxes.filter((x) => SOLID.has(x.op));
          for (let i = 0; i < solid.length; i++)
            for (let j = i + 1; j < solid.length; j++) if (overlaps(solid[i].b, solid[j].b)) problems.push(`overlap ${step.id}: ${solid[i].id} × ${solid[j].id}`);
        }
      }
      for (const st of s.steps)
        for (const c of st.kind === "say" || st.kind === "write" ? (st.chalk ?? []) : [])
          if (c.op === "write")
            for (const ch of c.text)
              if (ch !== " " && !strokesFor({ op: "write", id: "g", x: 0, y: 0, text: ch } as DrawCommand, rngFrom(1)).length) problems.push(`no glyph "${ch}" in ${c.id}`);
      expect([...new Set(problems)]).toEqual([]);
      const file = path.resolve("src/data/lessons", `${s.id.replace(/^path-/, "")}.json`);
      const text = fmt(raw) + "\n";
      if (process.env.WRITE) fs.writeFileSync(file, text);
      expect(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"), `${path.basename(file)} is out of date: run with WRITE=1`).toBe(text);
    });
  }
});
