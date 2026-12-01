import { describe, expect, it } from "vitest";
import { seeded } from "@/data/problems";
import { pickQuestions } from "./questions";
import { GENERATORS } from "@/data/problems";
import { capForRace, isMental, raceBank, tableMax } from "./raceBank";

const q = (text: string, ans: string) => ({ q: text, choices: [ans, "1", "2"], correct: 0 });

describe("race questions are mental maths (To2-qa #20)", () => {
  it("isMental: times table yes, 2-digit × 2-digit no, round tens yes, big numbers no", () => {
    expect(isMental(q("7 · 8 = ?", "56"), 5)).toBe(true);
    expect(isMental(q("29 · 24 = ?", "696"), 5)).toBe(false);
    expect(isMental(q("7 · 30 = ?", "210"), 5)).toBe(true);
    expect(isMental(q("12 · 11 = ?", "132"), 5)).toBe(false);
    expect(isMental(q("12 · 11 = ?", "132"), 7)).toBe(true);
    expect(isMental(q("456 + 389 = ?", "845"), 5)).toBe(true);
    expect(isMental(q("1250 − 30 = ?", "1220"), 5)).toBe(false);
    expect(isMental(q("72 : 8 = ?", "9"), 5)).toBe(true);
    expect(isMental(q("552 : 6 = ?", "92"), 5)).toBe(false);
    expect(isMental(q("1/2 + 1/3 = ?", "5/6"), 5)).toBe(true);
  });

  it("every grade-5 nat-mul / nat-div / nat-add-sub race question is mental, and so is the race bank at every grade", () => {
    for (const grade of [5, 6, 7, 9]) {
      const qs = pickQuestions({ skillIds: ["nat-mul", "nat-div", "nat-add-sub", "nat-powers"], n: 40, rng: seeded(grade), bank: { ...GENERATORS, ...raceBank(grade) } });
      expect(qs.length).toBeGreaterThanOrEqual(30);
      for (const x of qs) expect(isMental(x, grade), `${x.q} (grade ${grade})`).toBe(true);
    }
    expect(tableMax(5)).toBe(9);
    expect(tableMax(8)).toBe(12);
  });

  it("the lesson bank's nat-mul has 2-digit × 2-digit items that are NOT mental — the race replaces it", () => {
    const lesson = pickQuestions({ skillIds: ["nat-mul"], n: 20, rng: seeded(3) });
    expect(lesson.filter((x) => !isMental(x, 5)).length).toBeGreaterThan(0);
  });

  it("capForRace keeps mental questions and tops up with the easiest when too few are left", () => {
    const qs = pickQuestions({ skillIds: ["nat-mul"], n: 20, rng: seeded(9) });
    const capped = capForRace(qs, 5, 12);
    expect(capped.length).toBeGreaterThanOrEqual(Math.min(12, qs.length));
    const mental = qs.filter((x) => isMental(x, 5));
    for (const m of mental) expect(capped).toContain(m);
  });
});
