// The 4-choice fraction templates: for 500 seeds each, 4 options, the answer among them, all distinct by value, and
// exactly one option equal to the true result — computed here independently from the numbers in the question.
import { describe, expect, it } from "vitest";
import { checkAnswer } from "@/lib/learning/checker";
import { COMPARE_SETS, FRACTION_CHOICES } from "./fractionChoices";
import { generateProblem, seeded } from "./index";

/** Exact rational [n, d] with d > 0, reduced. */
type Q = [number, number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const red = ([n, d]: Q): Q => {
  const g = gcd(n, d) || 1;
  return [n / g, d / g];
};
const parse = (s: string): Q => {
  const m = /^(\d+)(?:\/(\d+))?$/.exec(s.trim());
  if (!m) throw new Error(`not a fraction: ${s}`);
  return red([Number(m[1]), m[2] ? Number(m[2]) : 1]);
};
const eq = (a: Q, b: Q) => a[0] * b[1] === b[0] * a[1];
const add = (a: Q, b: Q): Q => red([a[0] * b[1] + b[0] * a[1], a[1] * b[1]]);
const sub = (a: Q, b: Q): Q => red([a[0] * b[1] - b[0] * a[1], a[1] * b[1]]);
/** All "n/d" fractions written in the question, in order. */
const fracsIn = (q: string): Q[] => [...q.matchAll(/(\d+)\/(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])] as Q);

/** The true result of each template, from the question text alone (null = no truth in the text, see compare). */
const TRUTH: Record<string, (q: string, choices: string[]) => Q> = {
  "frac-add-like/sum": (q) => add(...(fracsIn(q) as [Q, Q])),
  "frac-add-like/word": (q) => add(...(fracsIn(q) as [Q, Q])),
  "frac-add-like/sub": (q) => sub(...(fracsIn(q) as [Q, Q])),
  "frac-add-unlike/sum": (q) => add(...(fracsIn(q) as [Q, Q])),
  "frac-add-unlike/word": (q) => add(...(fracsIn(q) as [Q, Q])),
  "frac-sub-unlike/sub": (q) => sub(...(fracsIn(q) as [Q, Q])),
  "frac-equivalent/reduce": (q) => red(fracsIn(q)[0]),
  "frac-equivalent/missing": (q) => {
    const m = /^(\d+)\/(\d+) = \?\/(\d+)$/.exec(q)!;
    return red([Number(m[1]) * Number(m[3]), Number(m[2])]); // n/d = x/D → x = n·D/d
  },
  "frac-compare/biggest": (_q, choices) => choices.map(parse).reduce((m, x) => (x[0] * m[1] > m[0] * x[1] ? x : m)),
};

const TEMPLATES = Object.entries(FRACTION_CHOICES).flatMap(([skill, gens]) =>
  Object.entries(gens).map(([name, gen]) => ({ id: `${skill}/${name}`, skill, gen })),
);

// 500 seeds × every template is CPU-heavy: under full-suite load the default 5 s limit flaked (To2-ui-ux/home run)
describe("fraction choice templates", { timeout: 30_000 }, () => {
  it("every template has an independent truth function", () => {
    expect(TEMPLATES.map((t) => t.id).sort()).toEqual(Object.keys(TRUTH).sort());
  });

  for (const t of TEMPLATES) {
    it(`${t.id}: 500 seeds → 4 distinct options, exactly one right`, () => {
      for (let seed = 1; seed <= 500; seed++) {
        const p = t.gen(seeded(seed));
        const ctx = `${t.id} seed ${seed}: ${p.q} → ${p.expect.answer} [${p.expect.choices?.join(", ")}]`;
        expect(p.expect.kind, ctx).toBe("choice");
        const choices = p.expect.choices ?? [];
        expect(choices, ctx).toHaveLength(4);
        expect(choices, ctx).toContain(p.expect.answer);

        const vals = choices.map(parse);
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(eq(vals[i], vals[j]), `${ctx} (${i},${j} equal)`).toBe(false);

        const truth = TRUTH[t.id](p.q, choices);
        expect(truth[0], ctx).toBeGreaterThan(0);
        expect(vals.filter((v) => eq(v, truth)), ctx).toHaveLength(1);
        expect(eq(parse(p.expect.answer), truth), ctx).toBe(true);

        // every option (the answer too) is written in lowest terms or as a whole number, so form gives nothing away
        for (const c of choices) {
          const [n, d] = c.split("/").map(Number);
          if (d !== undefined) expect(gcd(n, d) === 1 && d > 1, `${ctx} (${c} not in lowest terms)`).toBe(true);
        }

        // the server's mathjs checker: the answer passes, no distractor does
        for (const c of choices) expect(checkAnswer(p.expect, c).correct, `${ctx} pick ${c}`).toBe(c === p.expect.answer);

        // a sum's tiles never repeat one of its addends (no one picks "1/2" for 1/2 + 2/5)
        if (p.q.includes("+") || t.id.endsWith("/word")) {
          for (const addend of fracsIn(p.q)) expect(vals.some((v) => eq(v, red(addend))), `${ctx} (addend tile)`).toBe(false);
        }

        // the hint does not hand over a fraction answer
        if (p.expect.answer.includes("/")) expect(p.hint.includes(p.expect.answer), ctx).toBe(false);
        expect(p.hint.length, ctx).toBeGreaterThan(10);
      }
    });
  }

  it("compare sets: the misconception picks really are traps", () => {
    for (const [ans, bigDen, bigNum, sameNum] of COMPARE_SETS) {
      const all = [ans, bigDen, bigNum, sameNum];
      const v = (x: { n: number; d: number }) => x.n / x.d;
      expect(all.every((x) => x === ans || v(x) < v(ans))).toBe(true); // the answer is the unique biggest
      expect(Math.max(...all.map((x) => x.d))).toBe(bigDen.d); // biggest denominator…
      expect(all.filter((x) => x.d === bigDen.d)).toHaveLength(1); // …unique, and not the answer
      expect(Math.max(...all.map((x) => x.n))).toBe(bigNum.n); // biggest numerator…
      expect(all.filter((x) => x.n === bigNum.n)).toHaveLength(1);
      expect(sameNum.n).toBe(ans.n); // same numerator, bigger denominator
      expect(sameNum.d).toBeGreaterThan(ans.d);
      for (const x of all) expect(gcd(x.n, x.d)).toBe(1);
    }
  });

  it("practice mixes tiles and the keypad for the fraction skills", () => {
    // frac-compare was choice-only already (2-way "which is bigger?"), so it only has to keep showing choices
    for (const skill of Object.keys(FRACTION_CHOICES)) {
      const r = seeded(7);
      const kinds = new Set(Array.from({ length: 200 }, () => generateProblem(skill, r).expect.kind));
      expect(kinds.has("choice"), skill).toBe(true);
      if (skill !== "frac-compare") expect(kinds.size, skill).toBeGreaterThan(1);
    }
  });
});
