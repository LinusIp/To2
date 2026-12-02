// The Fizika lesson scripts: every answer and every distractor recomputed with mathjs *units* (2 km → 2000 m,
// 5 kg · 10 N/kg → 50 N), every finished equality on the board checked with its units, the self-correction really
// wrong, and the spoken lines naming the right unit. g = 10 N/kg (the school convention, like questions.fizika.ts).
import { describe, expect, it } from "vitest";
import { create, all, type Unit } from "mathjs";
import { PHYSICS_SCRIPTS } from "./index";
import { checkAnswer } from "@/lib/learning/checker";
import type { AskStep, LessonScript } from "@/lib/lesson/script";
import type { BoardCommand } from "@/lib/ai/schema";

const math = create(all, { number: "number" });
const asks = (s: LessonScript) => s.steps.filter((x): x is AskStep => x.kind === "ask");
const chalkOf = (s: LessonScript): BoardCommand[] => s.steps.flatMap((x) => (x.kind === "say" || x.kind === "write" ? x.chalk ?? [] : []));
const allAsks = PHYSICS_SCRIPTS.flatMap(asks);

/** Uzbek unit spelling → mathjs ("km/soat" → "km/hour"); decimal comma → point; school signs → mathjs. */
function toMath(raw: string): string {
  return raw
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/km\/soat/g, "km/hour")
    .replace(/\bsoat\b/g, "hour")
    .replace(/\b(daqiqa|min)\b/g, "minute")
    .replace(/·/g, "*")
    .replace(/:/g, "/")
    .replace(/−/g, "-");
}
const evalQ = (expr: string) => math.evaluate(toMath(expr)) as number | Unit;
const isUnit = (v: unknown): v is Unit => typeof v === "object" && v !== null && "toNumber" in v;

/** "36 km" → { n: 36, unit: "km" }; "0,2 m/s" → { n: 0.2, unit: "m/s" }; "20" → { n: 20, unit: "" } */
function parseQty(s: string): { n: number; unit: string } {
  const m = /^(-?\d+(?:,\d+)?)\s*(.*)$/.exec(s.trim());
  if (!m) throw new Error(`not a quantity: ${s}`);
  return { n: Number(m[1].replace(",", ".")), unit: m[2].trim() };
}

/** Each numeric ask: the physics, in mathjs units, and the unit the answer is given in. */
const TRUTH: Record<string, [string, string]> = {
  "mv-ask-m": ["2 km", "m"],
  "mv-ask-min": ["2 hour", "minute"],
  "mv-ask-36": ["12 km/hour * 3 hour", "km"],
  "mv-ask-20": ["5 km/hour * 4 hour", "km"],
  "tz-ask-60": ["120 km / (2 hour)", "km/hour"],
  "tz-ask-5": ["50 m / (10 s)", "m/s"],
  "tz-ask-15": ["45 km / (3 hour)", "km/hour"],
  "ot-ask-s": ["50 km + 70 km", "km"],
  "ot-ask-v": ["(50 km + 70 km) / (1 hour + 1 hour)", "km/hour"],
  "ot-ask-50": ["(120 km + 30 km) / (2 hour + 1 hour)", "km/hour"],
  "ms-ask-g": ["3 kg", "g"],
  "ms-ask-2500": ["2 kg + 500 g", "g"],
  "k-ask-50": ["5 kg * 10 N/kg", "N"],
  "k-ask-120": ["12 kg * 10 N/kg", "N"],
};

/** Each numeric distractor, reproduced by doing exactly the mistake its misconception names (a number in the answer's unit). */
const MISTAKES: Record<string, string> = {
  "mv-ask-m=200 m": "2 * 100", // km-m-factor-100
  "mv-ask-m=2 m": "2", // distance-unit-not-converted
  "mv-ask-min=200 daqiqa": "2 * 100", // hour-as-100-minutes
  "mv-ask-min=62 daqiqa": "2 + 60", // add-unit-factor
  "mv-ask-36=15 km": "12 + 3", // add-speed-and-time
  "mv-ask-36=4 km": "12 / 3", // divide-instead-of-multiply-distance
  "mv-ask-20=9": "5 + 4", // add-speed-and-time
  "tz-ask-60=240 km/soat": "120 * 2", // multiply-instead-of-divide-speed
  "tz-ask-60=122 km/soat": "120 + 2", // add-distance-and-time
  "tz-ask-5=500 m/s": "50 * 10",
  "tz-ask-5=0,2 m/s": "10 / 50", // inverted-speed-formula
  "tz-ask-15=135": "45 * 3",
  "tz-ask-15=48": "45 + 3",
  "ot-ask-s=20 km": "70 - 50", // subtract-segments
  "ot-ask-s=70 km": "70", // last-segment-only
  "ot-ask-v=120 km/soat": "50 + 70", // total-distance-as-speed
  "ot-ask-v=240 km/soat": "(50 + 70) * 2",
  "ot-ask-50=45 km/soat": "(120 / 2 + 30 / 1) / 2", // average-of-speeds
  "ot-ask-50=75 km/soat": "(120 + 30) / 2", // count-segments-as-time: 2 parts, not 3 hours
  "ms-ask-g=300 g": "3 * 100", // kg-g-factor-100
  "ms-ask-g=3 g": "3", // mass-unit-not-converted
  "ms-ask-2500=502 g": "2 + 500", // add-without-converting
  "ms-ask-2500=700 g": "2 * 100 + 500", // kg-g-factor-100
  "k-ask-50=5 N": "5", // mass-equals-weight
  "k-ask-50=15 N": "5 + 10", // add-mass-and-g
  "k-ask-120=12": "12",
  "k-ask-120=22": "12 + 10",
};

/** Asks whose answers are words or symbols, checked against a key. */
const KEY: Record<string, { answer: string; wrong: string[] }> = {
  "k-ask-unit": { answer: "N", wrong: ["kg", "m/s"] }, // force in newtons; kg = mass, m/s = speed
  "ms-ask-cart": { answer: "yukli", wrong: ["bo‘sh", "bir xil"] }, // more mass → harder to move (inertia)
};

/** How the voice names each unit in a correct-answer line. */
const SPOKEN_UNIT: Record<string, RegExp> = {
  m: /metr/,
  km: /kilometr/,
  minute: /daqiqa/, // the UI's word (not "minut")
  "km/hour": /soatiga .*kilometr/,
  "m/s": /sekundiga .*metr/,
  g: /gramm/,
  N: /nyuton/,
};

describe("Fizika lessons: the numbers", () => {
  it("every ask has a truth (or a key), every distractor a recomputed mistake", () => {
    expect(allAsks.map((a) => a.id).sort()).toEqual([...Object.keys(TRUTH), ...Object.keys(KEY)].sort());
    const keys = allAsks.filter((a) => !(a.id in KEY)).flatMap((a) => (a.distractors ?? []).map((d) => `${a.id}=${d.answer}`));
    expect(keys.sort()).toEqual(Object.keys(MISTAKES).sort());
  });

  for (const a of allAsks.filter((x) => x.id in TRUTH)) {
    it(`${a.id}: the answer is the physics, in the right unit; every distractor is the named mistake and is rejected`, () => {
      const [expr, unit] = TRUTH[a.id];
      const v = evalQ(expr);
      const truth = isUnit(v) ? v.toNumber(unit) : v;
      const ans = parseQty(a.expect.answer);
      expect(ans.n, a.id).toBeCloseTo(truth, 9);
      // a choice shows its unit; a typed answer is a bare number and the prompt names the unit
      if (a.expect.choices) expect(toMath(ans.unit), `${a.id} unit`).toBe(unit);
      else expect(toMath(a.expect.prompt ?? ""), `${a.id} prompt unit`).toContain(unit);
      expect(checkAnswer(a.expect, a.expect.answer).correct).toBe(true);
      for (const d of a.distractors ?? []) {
        const q = parseQty(d.answer);
        expect(q.n, `${a.id} distractor ${d.answer}`).toBeCloseTo(math.evaluate(MISTAKES[`${a.id}=${d.answer}`]) as number, 9);
        expect(q.unit, `${a.id} distractor ${d.answer} keeps the unit`).toBe(ans.unit);
        expect(Math.abs(q.n - truth), `${a.id} distractor ${d.answer} equals the truth`).toBeGreaterThan(1e-9);
        expect(checkAnswer(a.expect, d.answer).correct, `${a.id} checker accepts ${d.answer}`).toBe(false);
      }
      for (const c of a.expect.choices ?? []) expect(checkAnswer(a.expect, c).correct, `${a.id} choice ${c}`).toBe(c === a.expect.answer);
      // the voice says the number with its unit
      if (a.expect.choices || unit) expect(a.right, `${a.id} right names the unit`).toMatch(SPOKEN_UNIT[unit]);
    });
  }

  for (const [id, k] of Object.entries(KEY)) {
    it(`${id}: the key answer is right and the distractors are the key's wrong answers`, () => {
      const a = allAsks.find((x) => x.id === id)!;
      expect(a.expect.answer).toBe(k.answer);
      expect([...(a.expect.choices ?? [])].sort()).toEqual([k.answer, ...k.wrong].sort());
      expect((a.distractors ?? []).map((d) => d.answer).sort()).toEqual([...k.wrong].sort());
      for (const c of a.expect.choices ?? []) expect(checkAnswer(a.expect, c).correct, c).toBe(c === k.answer);
    });
  }
});

describe("Fizika lessons: the board", () => {
  /** "s = 12 km · 3 = 36 km" → the values of every side (null when a side is a formula with letters). */
  function sides(raw: string): (number | Unit)[] | null {
    if (!raw.includes("=") || raw.includes("?")) return null;
    const parts = raw.split("=").map((x) => x.trim()).filter(Boolean);
    // a leading single letter is the quantity's name ("v = 120 : 2 =", "F = 5 kg · 10 N/kg =")
    if (parts.length > 1 && /^[a-zA-Z]$/.test(parts[0])) parts.shift();
    try {
      return parts.map(evalQ);
    } catch {
      return null;
    }
  }
  const same = (a: number | Unit, b: number | Unit) => {
    if (isUnit(a) && isUnit(b)) return a.equalBase(b) && Math.abs(a.toNumber(b.formatUnits()) - b.toNumber(b.formatUnits())) < 1e-9;
    // a bare number next to a quantity: the number is that quantity's value in its own unit ("120 : 2 = 60 km/soat")
    const num = (x: number | Unit, ref: number | Unit) => (isUnit(x) ? x.toNumber(isUnit(ref) ? ref.formatUnits() : x.formatUnits()) : x);
    return Math.abs(num(a, b) - num(b, a)) < 1e-9;
  };
  const struckIds = (s: LessonScript) => new Set(chalkOf(s).flatMap((c) => (c.op === "strike" ? [c.target] : [])));
  /** the deliberate self-correction: its arithmetic holds, but it answers the wrong question */
  const STRUCK_CLAIMS: Record<string, string> = { "fiz-ortacha-tezlik/wrong": "(120 km + 30 km) / (3 hour)" };

  it("every finished equality is true with its units; the struck one is really wrong", () => {
    let checked = 0;
    let struck = 0;
    for (const s of PHYSICS_SCRIPTS) {
      const isStruck = struckIds(s);
      for (const c of chalkOf(s)) {
        if (c.op !== "write") continue;
        const v = sides(c.text);
        if (!v) continue;
        if (isStruck.has(c.id)) {
          const claim = evalQ(STRUCK_CLAIMS[`${s.skillId}/${c.id}`]) as Unit;
          expect(Math.abs((v[v.length - 1] as number) - claim.toNumber("km/hour")), `${s.skillId} ${c.text}`).toBeGreaterThan(1e-9);
          struck++;
          continue;
        }
        for (const x of v) expect(same(x, v[0]), `${s.skillId} ${c.id}: ${c.text}`).toBe(true);
        if (v.length > 1) checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(18);
    expect(struck).toBe(1);
  });

  it("formulas on the board are the school ones", () => {
    const FORMULAS = ["v = s : t", "F = m · g"];
    for (const s of PHYSICS_SCRIPTS)
      for (const c of chalkOf(s))
        if (c.op === "write" && /^[a-zA-Z] = [a-zA-Z]( [:·] [a-zA-Z])+$/.test(c.text)) expect(FORMULAS, `${s.skillId} ${c.text}`).toContain(c.text);
  });

  it("unit facts on the board are right (1 km = 1000 m, 1 soat = 60 min, 1 kg = 1000 g, 1 t = 1000 kg, g ≈ 10 N/kg)", () => {
    const texts = PHYSICS_SCRIPTS.flatMap(chalkOf).flatMap((c) => (c.op === "write" ? [c.text] : []));
    for (const t of ["1 km = 1000 m", "1 soat = 60 min", "1 kg = 1000 g", "1 t = 1000 kg", "g ≈ 10 N/kg"]) expect(texts).toContain(t);
    // g is about 9.8 N/kg: the board never claims it equals 10
    expect(texts).not.toContain("g = 10 N/kg");
    expect(same(evalQ("1 t"), evalQ("1000 kg"))).toBe(true);
    expect(same(evalQ("1 soat"), evalQ("60 min"))).toBe(true);
  });
});
