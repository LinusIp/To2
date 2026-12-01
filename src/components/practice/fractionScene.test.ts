// QA #8: a fractions question shows exactly its own fractions, or no picture — never a different fraction.
import { describe, expect, it } from "vitest";
import { fractionScene, hasPicture } from "./picture";

describe("fractionScene", () => {
  it("a sum of two fractions → both circles, the sign", () => {
    expect(fractionScene("2/7 + 3/7 = ?")).toEqual({ kind: "sum", a: [2, 7], op: "+", b: [3, 7] });
    expect(fractionScene("5/6 - 1/3 = ?")).toEqual({ kind: "sum", a: [5, 6], op: "−", b: [1, 3] });
    expect(fractionScene("1/2 × 3/4 = ?")).toEqual({ kind: "sum", a: [1, 2], op: "×", b: [3, 4] });
  });
  it("one proper fraction / a word problem → that pizza", () => {
    expect(fractionScene("Pitsaning 3/4 qismi bo‘yalgan. Qancha?")).toEqual({ kind: "one", f: [3, 4] });
    expect(fractionScene("Pitsa 8 ta teng bo'lakka bo'lingan, 3 tasi yeyildi.")).toEqual({ kind: "one", f: [3, 8] });
    expect(fractionScene("1/2 = ?/6")).toEqual({ kind: "one", f: [1, 2] }); // the given fraction, not the asked one
  });
  it("anything it can't draw exactly → no picture", () => {
    for (const q of ["4/3 + 1/3 = ?", "1/2 + 1/3 + 1/6 = ?", "2 1/2 ni kasrga aylantiring", "15/20 ni qisqartiring", "0,5 ni kasrda yozing", "3/13 + 1/13 = ?"]) {
      expect(fractionScene(q), q).toBeNull();
    }
    expect(hasPicture("frac-add-like", "Kasrlar", "0,5 ni kasrda yozing")).toBe(false);
    expect(hasPicture("pct-of-number", "Foizlar", "80 ning 25% i")).toBe(true); // other topics keep their art
  });
});
