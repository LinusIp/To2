// 4-choice templates for the core fraction skills (practice screen v2: 2×2 answer tiles, mockup 6-mashq.png).
// They sit NEXT TO the keypad templates in GENERATORS, so practice mixes tiles and the number keypad.
//
// Rules every template follows (checked for 500 seeds each in choices.test.ts):
// - the answer is the exact result in lowest terms (or a whole number), so the server's mathjs checker accepts it;
// - 3 distractors, each the result of a NAMED misconception (comment next to each candidate). Every option is shown in
//   lowest terms, like the answer (1/2 + 1/3 → "2/5", and "2/6" shows as "1/3"), so the form never gives the answer away
//   (otherwise the answer would often be the only simplified tile);
// - options are distinct BY VALUE (2/4 = 1/2), and no distractor equals the answer in value — an unsimplified
//   equivalent of the answer is not wrong, so it can never be a distractor (the checker would accept it anyway);
// - candidates are tried in priority order; the last group (counting slips) only fills in when the named mistakes
//   collapse onto the same value, so there are always exactly 4 options.
import type { Expect } from "@/lib/ai/schema";

type Rng = () => number;
type Gen = (r: Rng) => { q: string; expect: Expect; hint: string };

/** A fraction as the mistake produces it (not reduced yet). d = 1 → whole number. */
interface F {
  n: number;
  d: number;
}

const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const pick = <T,>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
const shuffle = <T,>(r: Rng, xs: readonly T[]) => xs.map((x) => [r(), x] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const lcm = (a: number, b: number) => (a * b) / gcd(a, b);
const coprimeTo = (d: number) => Array.from({ length: d - 1 }, (_, i) => i + 1).filter((n) => gcd(n, d) === 1);

const f = (n: number, d = 1): F => ({ n, d });
const sameValue = (a: F, b: F) => a.n * b.d === b.n * a.d;
/** "n/d" as is; d = 1 → "3". */
const raw = (x: F) => (x.d === 1 ? `${x.n}` : `${x.n}/${x.d}`);
/** Lowest terms; a whole number when the denominator cancels. */
const lowest = (x: F) => {
  const g = gcd(x.n, x.d);
  return raw({ n: x.n / g, d: x.d / g });
};

/**
 * Pick 3 distractors from groups in priority order, each group shuffled (variety). First pass: at most one per group, so
 * the three tiles show three DIFFERENT mistakes; second pass fills up from what is left. Skips anything that is not a
 * positive fraction, equals the answer in value, or equals an already picked distractor in value. `avoid`: values that
 * are no tempting answer (for a sum, the addends themselves — "1/2 + 2/5 = 1/2" tempts nobody).
 */
function distractors(r: Rng, answer: F, groups: F[][], avoid: F[] = []): string[] {
  const out: F[] = [];
  const fits = (c: F) =>
    Number.isInteger(c.n) && Number.isInteger(c.d) && c.n > 0 && c.d > 0 && !sameValue(c, answer) &&
    !out.some((o) => sameValue(o, c)) && !avoid.some((o) => sameValue(o, c));
  const shuffled = groups.map((g) => shuffle(r, g));
  for (const g of shuffled) {
    const c = g.find(fits);
    if (c && out.length < 3) out.push(c);
  }
  for (const c of shuffled.flat()) if (out.length < 3 && fits(c)) out.push(c);
  return out.map(lowest);
}

/** Counting slips around the answer's numerator over a given denominator: always 3+ new values, the safety net. */
const slips = (num: number, den: number): F[][] => [
  [f(num + 1, den), f(num - 1, den)], // off by one when adding/subtracting the numerators
  [f(num + 2, den), f(num + 3, den)], // safety net only: bigger slip, used when the named mistakes coincide
];

function choiceOf(r: Rng, answer: string, wrong: string[], prompt?: string): Expect {
  return { kind: "choice", answer, choices: shuffle(r, [answer, ...wrong]), ...(prompt ? { prompt } : {}) };
}

const NAMES = [["Aziz", "Madina"], ["Jasur", "Nilufar"], ["Bobur", "Zarina"], ["Sardor", "Lola"]] as const;

// ---------- frac-add-like: a/d + b/d, a/d − b/d ----------

function addLike(r: Rng, a: number, b: number, d: number) {
  const ans = f(a + b, d);
  const wrong = distractors(r, ans, [
    [f(a + b, d + d)], // added the denominators too: 2/7 + 3/7 → 5/14
    [
      f(a + b, d * d), // multiplied the denominators: 2/7 + 3/7 → 5/49
      f(a * b, d), // multiplied the numerators instead of adding: 2/7 + 3/7 → 6/7
    ],
    [
      f(a * b, d * d), // multiplied everything (× rule used for +): 2/7 + 3/7 → 6/49
      f(d, a + b), // swapped numerator and denominator: → 7/5
    ],
    ...slips(a + b, d),
  ], [f(a, d), f(b, d)]);
  return { answer: lowest(ans), wrong };
}

const fracAddLikeSum: Gen = (r) => {
  const d = int(r, 5, 12), a = int(r, 1, d - 2), b = int(r, 1, d - 1 - a);
  const { answer, wrong } = addLike(r, a, b, d);
  return { q: `${a}/${d} + ${b}/${d} = ?`, expect: choiceOf(r, answer, wrong), hint: "Maxrajlar bir xil. Bo'lakning o'lchami o'zgaradimi yoki faqat bo'laklar soni?" };
};

const fracAddLikeWord: Gen = (r) => {
  const d = pick(r, [6, 8, 10, 12] as const), a = int(r, 1, d - 2), b = int(r, 1, d - 1 - a);
  const [x, y] = pick(r, NAMES);
  const { answer, wrong } = addLike(r, a, b, d);
  return {
    q: `Tort ${d} ta teng bo'lakka bo'lindi. ${x} tortning ${a}/${d} qismini, ${y} ${b}/${d} qismini yedi. Ikkalasi birga tortning qancha qismini yedi?`,
    expect: choiceOf(r, answer, wrong),
    hint: `Har bir bo'lak tortning 1/${d} qismi. Jami nechta bo'lak yeyildi?`,
  };
};

const fracSubLike: Gen = (r) => {
  const d = int(r, 5, 12), a = int(r, 3, d - 1), b = int(r, 1, a - 1);
  const ans = f(a - b, d);
  const wrong = distractors(r, ans, [
    [f(a + b, d)], // added instead of subtracting: 5/8 − 2/8 → 7/8
    [f(a - b, d + d)], // added the denominators ("do the same to the bottom"): 5/8 − 2/8 → 3/16
    [f(a - b)], // subtracted the denominators too (8 − 8 = 0) and dropped them: → 3 (a whole number)
    ...slips(a - b, d),
  ]);
  return { q: `${a}/${d} − ${b}/${d} = ?`, expect: choiceOf(r, lowest(ans), wrong), hint: `Maxraj o'zgarmaydi. ${a} ta bo'lakdan ${b} tasi olinsa, nechta bo'lak qoladi?` };
};

// ---------- frac-add-unlike: a/b + c/d, b ≠ d ----------

/** Candidates for a/b + c/d (L = LCD, P = b·d). */
function addUnlike(r: Rng, a: number, b: number, c: number, d: number) {
  const L = lcm(b, d), P = b * d;
  const ans = f(a * (L / b) + c * (L / d), L);
  const wrong = distractors(r, ans, [
    [f(a + c, b + d)], // added numerators and denominators: 1/2 + 1/3 → 2/5
    [
      f(a + c, P), // multiplied the denominators, numerators not scaled: 1/2 + 1/3 → 2/6
      f(a + c, L), // found the LCD but did not scale the numerators (= the one above when b, d are coprime)
    ],
    [
      f(a * (L / b) + c, L), // LCD slip: scaled only the first numerator: 1/2 + 1/3 → (3 + 1)/6 = 4/6
      f(a + c * (L / d), L), // LCD slip: scaled only the second numerator: 1/2 + 1/3 → (1 + 2)/6 = 3/6
      f(a + c, Math.max(b, d)), // kept the bigger denominator, added the numerators: 1/2 + 1/3 → 2/3
    ],
    [f(a * c, P)], // multiplied instead of adding: 1/2 + 1/3 → 1/6
    ...slips(ans.n, L),
  ], [f(a, b), f(c, d)]);
  return { answer: lowest(ans), wrong };
}

const UNLIKE_PAIRS = [[2, 3], [2, 5], [3, 4], [2, 4], [3, 6], [4, 6], [2, 6], [3, 5], [4, 8], [2, 7], [6, 4], [5, 10]] as const;

/** a/b + c/d with both fractions in lowest terms and the sum ≤ 1 (no improper / mixed-number answers on a tile). */
function unlikeTerms(r: Rng): [number, number, number, number] {
  for (let i = 0; i < 30; i++) {
    const [b, d] = pick(r, UNLIKE_PAIRS);
    const a = pick(r, coprimeTo(b)), c = pick(r, coprimeTo(d));
    if (a * d + c * b <= b * d) return [a, b, c, d];
  }
  return [1, 2, 1, 3];
}

const fracAddUnlikeSum: Gen = (r) => {
  const [a, b, c, d] = unlikeTerms(r);
  const { answer, wrong } = addUnlike(r, a, b, c, d);
  return { q: `${a}/${b} + ${c}/${d} = ?`, expect: choiceOf(r, answer, wrong), hint: `Maxrajlar har xil: ${b} va ${d}. Qaysi son ikkalasiga ham bo'linadi?` };
};

const fracAddUnlikeWord: Gen = (r) => {
  const [a, b, c, d] = unlikeTerms(r); // the two parts fit in one whole
  const [x, y] = pick(r, NAMES);
  const thing = pick(r, ["tarvuzning", "tortning", "pitsaning"] as const);
  const { answer, wrong } = addUnlike(r, a, b, c, d);
  return {
    q: `${x} ${thing} ${a}/${b} qismini, ${y} esa ${c}/${d} qismini yedi. Ikkalasi birga qancha qismini yedi?`,
    expect: choiceOf(r, answer, wrong),
    hint: "Bo'laklar bir xil kattalikdami? Avval ikkala kasrni umumiy maxrajga keltiring.",
  };
};

// ---------- frac-sub-unlike: x/y − u/v, x/y > u/v ----------

const SUB_PAIRS = [[2, 3], [2, 5], [3, 4], [2, 6], [4, 3], [2, 4], [4, 6], [3, 5], [5, 2]] as const;

const fracSubUnlike: Gen = (r) => {
  let [x, y, u, v] = [1, 2, 1, 3];
  for (let i = 0; i < 20; i++) {
    const [py, pv] = pick(r, SUB_PAIRS);
    const px = pick(r, coprimeTo(py)), pu = pick(r, coprimeTo(pv));
    if (px * pv > pu * py) {
      [x, y, u, v] = [px, py, pu, pv];
      break;
    }
  }
  const L = lcm(y, v), P = y * v;
  const ans = f(x * (L / y) - u * (L / v), L);
  const wrong = distractors(r, ans, [
    [f(x - u, Math.abs(y - v))], // subtracted numerators and denominators: 3/4 − 1/2 → 2/2 (skipped when ≤ 0)
    [
      f(x - u, P), // multiplied the denominators, numerators not scaled: 3/4 − 1/2 → 2/8
      f(x - u, L), // found the LCD but did not scale the numerators: 3/4 − 1/2 → 2/4
    ],
    [
      f(x * (L / y) - u, L), // LCD slip: scaled only the first numerator: 2/3 − 1/2 → (4 − 1)/6 = 3/6
      f(x * (L / y) + u * (L / v), L), // right common denominator, but added instead of subtracting: 3/4 − 1/2 → 5/4
    ],
    ...slips(ans.n, L),
  ]);
  return { q: `${x}/${y} − ${u}/${v} = ?`, expect: choiceOf(r, lowest(ans), wrong), hint: `Maxrajlar har xil: ${y} va ${v}. Avval qaysi umumiy maxrajga keltirasiz?` };
};

// ---------- frac-equivalent ----------

/** "(n·k)/(d·k) kasrini qisqartiring" → n/d. */
const fracReduce: Gen = (r) => {
  const d = int(r, 3, 9), n = pick(r, coprimeTo(d)), k = int(r, 2, 5);
  const N = n * k, D = d * k;
  const ans = f(n, d);
  const wrong = distractors(r, ans, [
    [f(N - n * (k - 1), D - n * (k - 1))], // "simplified" by subtracting the same number from top and bottom: 6/9 → 2/5
    [
      f(n, D), // divided only the numerator: 6/9 → 2/9
      f(N, d), // divided only the denominator: 6/9 → 6/3
    ],
    [f(d, n)], // swapped numerator and denominator: → 3/2
    ...slips(n, d),
  ]);
  return { q: `${N}/${D} kasrini qisqartiring.`, expect: choiceOf(r, lowest(ans), wrong), hint: "Surat ham, maxraj ham qaysi songa bo'linadi? Eng kattasini toping." };
};

/** "n/d = ?/D" (D = d·k) → n·k, a whole number. */
const fracMissingNumerator: Gen = (r) => {
  const d = int(r, 2, 6), n = pick(r, coprimeTo(d)), k = int(r, 2, 4), D = d * k;
  const ans = f(n * k);
  const wrong = distractors(r, ans, [
    [f(n + (D - d))], // additive thinking: the denominator grew by D − d, so add the same to the top: 2/3 = ?/12 → 11
    [f(n)], // left the numerator unchanged: → 2
    [
      f(k), // wrote the multiplier itself: → 4
      f(n + k), // added the multiplier instead of multiplying: → 6
    ],
    [f(n * (k + 1))], // multiplied by one too many: → 10
    [f(n * k + 1), f(n * k + 2), f(n * k + 3)], // safety net only: counting slips
  ]);
  const prompt = `${n}/${d} = ?/${D}`;
  return { q: prompt, expect: choiceOf(r, lowest(ans), wrong, prompt), hint: "Maxraj necha marta oshdi? Surat ham shuncha marta oshishi kerak." };
};

// ---------- frac-compare: which fraction is the biggest? ----------

/**
 * Hand-picked sets (checked in choices.test.ts): [answer = the biggest, biggestDenominator, biggestNumerator, sameNumerator].
 * - biggestDenominator: "a bigger denominator means a bigger fraction" (whole-number bias): 1/10 > 2/3.
 * - biggestNumerator: compares only the numerators: 5/9 > 2/3 because 5 > 2.
 * - sameNumerator: same numerator as the answer but a bigger denominator, "2/7 > 2/3 because 7 > 3".
 */
const COMPARE_SETS: readonly (readonly [F, F, F, F])[] = [
  [f(2, 3), f(1, 10), f(5, 9), f(2, 7)],
  [f(3, 4), f(1, 12), f(7, 11), f(3, 8)],
  [f(4, 5), f(2, 11), f(7, 10), f(4, 9)],
  [f(5, 6), f(1, 12), f(7, 9), f(5, 11)],
  [f(1, 2), f(1, 9), f(3, 8), f(1, 5)],
  [f(3, 5), f(1, 8), f(4, 7), f(3, 7)],
  [f(2, 5), f(1, 10), f(3, 8), f(2, 9)],
  [f(7, 8), f(1, 12), f(9, 11), f(7, 10)],
];

const fracCompareBiggest: Gen = (r) => {
  const [ans, bigDen, bigNum, sameNum] = pick(r, COMPARE_SETS);
  return {
    q: "Qaysi kasr eng katta?",
    expect: choiceOf(r, raw(ans), [raw(bigDen), raw(bigNum), raw(sameNum)]),
    hint: "Maxraj katta bo'lsa, bo'lak kichik bo'ladi. Qaysi kasr bir butunga eng yaqin?",
  };
};

/** Named templates per skill — GENERATORS appends them; the tests reach each one by name. */
export const FRACTION_CHOICES = {
  "frac-add-like": { sum: fracAddLikeSum, word: fracAddLikeWord, sub: fracSubLike },
  "frac-add-unlike": { sum: fracAddUnlikeSum, word: fracAddUnlikeWord },
  "frac-sub-unlike": { sub: fracSubUnlike },
  "frac-equivalent": { reduce: fracReduce, missing: fracMissingNumerator },
  "frac-compare": { biggest: fracCompareBiggest },
} as const satisfies Record<string, Record<string, Gen>>;

export { COMPARE_SETS };

export const fractionChoiceGens = (skillId: keyof typeof FRACTION_CHOICES): Gen[] => Object.values(FRACTION_CHOICES[skillId]);
