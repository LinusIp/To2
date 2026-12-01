// Tezkor hisob: questions at MENTAL-MATHS size (To2-qa #20 — the lesson bank's 29 · 24 is pencil work, not a race).
// The natural-number skills get their own race generators sized by grade; every other skill's questions pass through
// `isMental`, which drops anything too big to do in your head (the race keeps the easiest ones if too few are left).
// Pure + seedable (unit-tested in raceBank.test.ts).
import type { Rng } from "@/data/problems";
import type { Bank, GameQuestion } from "./questions";
import { questionScore } from "./race";

const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const num = (n: number) => ({ kind: "number" as const, answer: String(n) });

/** grade 5–6: the times table to 9 × 9; grade 7–9: to 12 × 12 */
export const tableMax = (grade: number) => (grade >= 7 ? 12 : 9);

/** race generators for the natural-number skills (one-step, answer ≤ 3 digits) */
export function raceBank(grade: number): Bank {
  const m = tableMax(grade);
  return {
    "nat-mul": [
      (r) => { const a = int(r, 2, m), b = int(r, 2, m); return { q: `${a} · ${b} = ?`, expect: num(a * b), hint: "Ko'paytirish jadvali." }; },
      (r) => { const a = int(r, 2, 9), b = int(r, 2, 9) * 10; return { q: `${a} · ${b} = ?`, expect: num(a * b), hint: `${a} · ${b / 10} ni hisoblab, oxiriga 0 qo'shing.` }; },
    ],
    "nat-div": [
      (r) => { const b = int(r, 2, m), q = int(r, 2, m); return { q: `${b * q} : ${b} = ?`, expect: num(q), hint: `Qaysi sonni ${b} ga ko'paytirsak ${b * q} chiqadi?` }; },
    ],
    "nat-add-sub": [
      (r) => { const a = int(r, 12, 89), b = int(r, 3, 9); return { q: `${a} + ${b} = ?`, expect: num(a + b), hint: "Birlarni qo'shing, o'nlikdan o'tishga e'tibor bering." }; },
      (r) => { const a = int(r, 21, 99), b = int(r, 3, 9); return { q: `${a} − ${b} = ?`, expect: num(a - b), hint: "Birlardan ayiring; yetmasa, o'nlikdan oling." }; },
      (r) => { const a = int(r, 11, 79), b = int(r, 1, 9) * 10; return { q: `${a} + ${b} = ?`, expect: num(a + b), hint: "O'nliklarni qo'shing." }; },
    ],
    "nat-powers": [
      (r) => { const a = int(r, 2, m); return { q: `${a}² = ?`, expect: num(a * a), hint: `${a}² = ${a} · ${a}` }; },
    ],
    "nat-order-ops": [
      (r) => { const a = int(r, 2, 20), b = int(r, 2, 9), c = int(r, 2, 5); return { q: `${a} + ${b} · ${c} = ?`, expect: num(a + b * c), hint: "Avval ko'paytirish, keyin qo'shish." }; },
    ],
  };
}

const NUMS = /\d+(?:[.,]\d+)?/g;

/**
 * Can a grade-`grade` child do this in their head, fast? No number ≥ 1000, no multiplication/division of two numbers
 * both above the times table (round tens are fine: 7 · 30), an answer of at most 4 characters.
 */
export function isMental(q: Pick<GameQuestion, "q" | "choices" | "correct">, grade: number): boolean {
  const m = tableMax(grade);
  const text = q.q;
  const nums = [...text.matchAll(NUMS)].map((x) => Number(x[0].replace(",", ".")));
  if (nums.some((n) => n >= 1000)) return false;
  const ans = (q.choices[q.correct] ?? "").replace(/\s/g, "");
  if (ans.length > 4) return false;
  // a · b, a × b, a : b, a ÷ b with both sides big (and not round tens)
  for (const mm of text.matchAll(/(\d+)\s*[·×*:÷]\s*(\d+)/g)) {
    const big = (n: number) => n > m && n % 10 !== 0;
    const a = Number(mm[1]), b = Number(mm[2]);
    const isDiv = /[:÷]/.test(mm[0]);
    if (isDiv ? b > m || a > m * m : big(a) && big(b)) return false;
    if (!isDiv && a * b > 999) return false;
  }
  return true;
}

/** keep the mental-maths questions; if fewer than `min` are left, top up with the easiest of the rest */
export function capForRace<Q extends GameQuestion>(qs: Q[], grade: number, min = 12): Q[] {
  const ok = qs.filter((q) => isMental(q, grade));
  if (ok.length >= min) return ok;
  const rest = qs.filter((q) => !ok.includes(q)).sort((a, b) => questionScore(a) - questionScore(b));
  return [...ok, ...rest.slice(0, min - ok.length)];
}
