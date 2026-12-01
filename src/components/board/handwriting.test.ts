import { describe, expect, it } from "vitest";
import { rngFrom, strokesFor, writeText } from "./handwriting";

describe("handwriting: comparison signs", () => {
  for (const [sign, n] of [
    ["<", 1],
    [">", 1],
    ["≤", 2],
    ["≥", 2],
  ] as const) {
    it(`"${sign}" is written (${n} single stroke${n > 1 ? "s" : ""}), not skipped`, () => {
      const without = writeText("2/5 1/2", 0, 0, 44, "ink", rngFrom(1)).strokes.length;
      const withSign = writeText(`2/5 ${sign} 1/2`, 0, 0, 44, "ink", rngFrom(1)).strokes;
      expect(withSign.length).toBe(without + n);
    });
  }

  it("'<' has its tip on the left, '>' on the right", () => {
    const lt = writeText("<", 0, 0, 44, "ink", rngFrom(2)).strokes[0].pts;
    const gt = writeText(">", 0, 0, 44, "ink", rngFrom(2)).strokes[0].pts;
    expect(lt[1][0]).toBeLessThan(Math.min(lt[0][0], lt[2][0]));
    expect(gt[1][0]).toBeGreaterThan(Math.max(gt[0][0], gt[2][0]));
  });

  it("a latex comparison draws the sign between the fractions", () => {
    const withSign = strokesFor({ op: "latex", id: "c", x: 0, y: 0, tex: "\\frac{2}{5} < \\frac{1}{2}" }, rngFrom(3)).length;
    const without = strokesFor({ op: "latex", id: "c", x: 0, y: 0, tex: "\\frac{2}{5} \\frac{1}{2}" }, rngFrom(3)).length;
    expect(withSign).toBe(without + 1);
  });
});
