// The bundled lesson scripts: inventory, content rules, maths (mathjs + the real answer checker) and board layout.
import { describe, expect, it } from "vitest";
import { create, all } from "mathjs";
import { DEMO_SCRIPTS, ENGLISH_SCRIPTS, EXTRA_SCRIPTS, LESSON_SCRIPTS, PATH_SCRIPTS, PHYSICS_SCRIPTS, PRONUNCIATION_SCRIPTS, PRONUNCIATION_UNIT_IDS, SUBJECT_PATH_SCRIPTS, demoScriptFor, scriptFor } from "./index";
import { MISCONCEPTIONS, MISCONCEPTION_IDS } from "./misconceptions";
import { CHOICE_COUNT, SCRIPT_BOARD, TUTOR_NAMES, TUTOR_TOKEN, speechText, withTutor, spokenLines, answerModeOf, feedbackFor, parseLessonScript, validateLessonScript, type AskStep, type LessonScript } from "@/lib/lesson/script";
import { checkAnswer } from "@/lib/learning/checker";
import { buildPath } from "@/lib/learning/path";
import { SKILLS, SKILL_BY_ID } from "@/data/skills";
import { CURRICULA } from "@/data/curricula";
import { BOARD_H, BOARD_W, applyCommand, emptyBoard, isDraw, type BoardState } from "@/lib/board/model";
import { rngFrom, strokesFor } from "@/components/board/handwriting";
import type { BoardCommand, DrawCommand } from "@/lib/ai/schema";
import { CHARACTERS } from "@/config/characters";
import fracJson from "./frac-add-unlike.json";
import mulJson from "./nat-mul.json";

const math = create(all, { number: "number" });
/** the taught lessons (the "Talaffuz" spoken drills have their own rules, below) */
const scripts = Object.values(LESSON_SCRIPTS).filter((s) => !PRONUNCIATION_SCRIPTS.includes(s));
const asks = (s: LessonScript) => s.steps.filter((x): x is AskStep => x.kind === "ask");
const chalkOf = (s: LessonScript): BoardCommand[] => s.steps.flatMap((x) => (x.kind === "say" || x.kind === "write" ? x.chalk ?? [] : []));
/** every skill id of the three curricula (maths, Fizika, Ingliz tili) */
const SKILL_IDS = Object.values(CURRICULA).flatMap((c) => c.skills.map((s) => s.id));
/** the maths lessons (the maths section below recomputes their answers; physics.test.ts / english.test.ts do the rest) */
const MATH_SCRIPTS = [...PATH_SCRIPTS, ...Object.values(DEMO_SCRIPTS), ...EXTRA_SCRIPTS];

describe("lesson inventory", () => {
  it("has the 5 path lessons in path order and the 4 demo lessons", () => {
    expect(PATH_SCRIPTS.map((s) => s.skillId)).toEqual(["nat-place-value", "nat-add-sub", "nat-mul", "nat-div", "nat-order-ops"]);
    expect(Object.keys(DEMO_SCRIPTS).sort()).toEqual(["eq-two-step", "frac-add-unlike", "geo-area-rect", "pct-of-number"]);
    expect(Object.keys(LESSON_SCRIPTS)).toHaveLength(24 + PRONUNCIATION_SCRIPTS.length);
    expect(PHYSICS_SCRIPTS.map((s) => s.skillId)).toEqual(["fiz-masofa-vaqt", "fiz-tezlik", "fiz-ortacha-tezlik", "fiz-massa", "fiz-kuch"]);
    expect(ENGLISH_SCRIPTS.map((s) => s.skillId)).toEqual([
      "en-alphabet",
      "en-pronouns",
      "en-to-be",
      "en-articles",
      "en-plurals",
      "en-have-got",
      "en-present-simple",
      "en-present-continuous",
      "en-past-simple",
    ]);
    // the pronunciation units are found by their own id (their skill is en-alphabet, which keeps its own lesson)
    expect(PRONUNCIATION_UNIT_IDS).toEqual(["en-say-letters-1", "en-say-letters-2", "en-say-letters-3", "en-say-sounds", "en-say-words", "en-say-phrases"]);
    for (const [i, id] of PRONUNCIATION_UNIT_IDS.entries()) expect(scriptFor(id)).toBe(PRONUNCIATION_SCRIPTS[i]);
    expect(scriptFor("en-alphabet")?.id).toBe("path-en-alphabet");
    expect(Object.keys(SUBJECT_PATH_SCRIPTS).sort()).toEqual(Object.keys(CURRICULA).sort());
    for (const s of [...PHYSICS_SCRIPTS, ...ENGLISH_SCRIPTS]) expect(scriptFor(s.skillId)).toBe(s);
    expect(scriptFor("nat-mul")?.id).toBe("path-nat-mul");
    expect(demoScriptFor("frac-add-unlike")?.id).toBe("demo-frac-add-unlike");
    expect(scriptFor("nope")).toBeUndefined();
  });

  it("the path lessons are what a fresh grade-5 learner meets first", () => {
    const path = buildPath({ id: "matematika", title: "Matematika", skills: SKILLS }, {}, 5);
    const ids = PATH_SCRIPTS.map((s) => s.skillId);
    // the path engine seeds 4 targets for a fresh learner; the 5th lesson is the next grade-5 skill whose prereqs they cover
    expect(path.order.slice(0, 4)).toEqual(ids.slice(0, 4));
    const grade5 = SKILLS.filter((s) => s.grade === 5).map((s) => s.id);
    expect(grade5.slice(0, 5)).toEqual(ids);
    for (const p of SKILL_BY_ID["nat-order-ops"].prereqs) expect(ids.slice(0, 4)).toContain(p);
  });

  it("the Fizika and Ingliz tili lessons are what a fresh learner meets first (4 seeded targets, then the next skill)", () => {
    for (const [cur, grade] of [["fizika", 7], ["ingliz", 5]] as const) {
      const ids = SUBJECT_PATH_SCRIPTS[cur].map((s) => s.skillId);
      expect(buildPath(CURRICULA[cur], {}, grade).order.slice(0, 4), cur).toEqual(ids.slice(0, 4));
      // with the first 4 mastered, the 5th lesson is the current step
      const mastered = Object.fromEntries(ids.slice(0, 4).map((id) => [id, 0.95]));
      expect(buildPath(CURRICULA[cur], mastered, grade).currentId, cur).toBe(ids[4]);
    }
  });

  it("the raw JSON parses (strict chalk)", () => {
    for (const json of [fracJson, mulJson]) {
      const r = parseLessonScript(json);
      expect(r.ok ? [] : r.errors).toEqual([]);
    }
  });

  it("the board authoring box fits the board engine (agreed 1000×620 inside 1000×625)", () => {
    expect(SCRIPT_BOARD.w).toBeLessThanOrEqual(BOARD_W);
    expect(SCRIPT_BOARD.h).toBeLessThanOrEqual(BOARD_H);
    expect(SCRIPT_BOARD).toEqual({ w: 1000, h: 620 });
  });

  it("every misconception has a known skill and is used by some distractor", () => {
    const used = new Set(Object.values(LESSON_SCRIPTS).flatMap(asks).flatMap((a) => (a.distractors ?? []).map((d) => d.misconception)));
    for (const id of MISCONCEPTION_IDS) {
      expect(SKILL_IDS, id).toContain(MISCONCEPTIONS[id].skill);
      expect(used.has(id), `${id} is never used`).toBe(true);
    }
  });
});

describe("lesson scripts", () => {
  for (const s of scripts) {
    describe(s.skillId, () => {
      it("validates with no errors and no warnings (known skills and misconceptions)", () => {
        const v = validateLessonScript(s, { skillIds: SKILL_IDS, misconceptionIds: MISCONCEPTION_IDS });
        expect(v.issues.map((i) => `${i.level} ${i.stepId ?? ""} ${i.rule}: ${i.message}`)).toEqual([]);
        expect(v.ok).toBe(true);
      });

      // Ingliz tili lessons are longer on purpose (docs/english/teacher-voice.md §3, learners' feedback 11 Dec 2026):
      // hook → tiny steps → 3+ examples → guided asks → a mini dialogue → recap → 3–5 practice asks.
      const english = ENGLISH_SCRIPTS.includes(s);
      it(english ? "is 20–36 steps, at least 6 asks, at most 1 self-correction" : "is 8–14 steps, at least 2 asks, at most 1 self-correction", () => {
        expect(s.steps.length).toBeGreaterThanOrEqual(english ? 20 : 8);
        expect(s.steps.length).toBeLessThanOrEqual(english ? 36 : 14);
        expect(asks(s).length).toBeGreaterThanOrEqual(english ? 6 : 2);
        expect(chalkOf(s).filter((c) => c.op === "strike").length).toBeLessThanOrEqual(1);
      });

      it("skill tags: the lesson lists its own skill first, and every ask's skills are lesson skills", () => {
        expect(s.skills?.[0]).toBe(s.skillId);
        for (const a of asks(s)) for (const t of a.skills ?? []) expect(s.skills, `${a.id} ${t}`).toContain(t);
      });

      it("every ask: hints, right/wrong, 3 answers when shown as choices, a named misconception per distractor", () => {
        for (const a of asks(s)) {
          expect(a.hints.length, a.id).toBeGreaterThanOrEqual(1);
          expect(a.right.length).toBeGreaterThan(0);
          expect(a.wrong.length).toBeGreaterThan(0);
          expect(a.distractors?.length ?? 0, `${a.id} has no distractor`).toBeGreaterThanOrEqual(1);
          if (answerModeOf(a) === "choice") {
            expect(a.expect.choices, a.id).toHaveLength(CHOICE_COUNT);
            expect(a.distractors, a.id).toHaveLength(CHOICE_COUNT - 1);
          } else {
            expect(["type", "voice"]).toContain(answerModeOf(a));
          }
          for (const d of a.distractors ?? []) expect(feedbackFor(a, d.answer)).toBe(d.feedback);
          expect(feedbackFor(a, "nimadir")).toBe(a.wrong);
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
        // (a circled answer, id "ans" / "…-ans", is yellow too but belongs on its own line in the main work)
        const side = chalk.filter((c) => (c.op === "write" || c.op === "latex") && c.size === "s" && c.color === "yellow" && !/(^|-)ans$/.test(c.id));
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

      it("visible/spoken text is Uzbek Latin with o‘/g‘ written as ‘ (like the UI); TTS gets the ASCII form", () => {
        const lines = [
          s.title,
          ...s.steps.map((x) => ("text" in x && x.text ? x.text : "")),
          ...chalkOf(s).map((c) => (c.op === "write" ? c.text : "")),
          ...asks(s).flatMap((a) => [
            ...a.hints, a.right, a.wrong, a.expect.answer, ...(a.expect.choices ?? []),
            ...(a.distractors ?? []).flatMap((d) => [d.feedback, d.answer]),
          ]),
        ].filter(Boolean);
        for (const l of lines) {
          expect(l).not.toMatch(/[Ѐ-ӿ]/);
          expect(l, "no control bytes").not.toMatch(/[\u0000-\u001f]/);
          expect(l, "o'/g' with an ASCII or look-alike apostrophe").not.toMatch(/[oOgG]['’ʻʼ`]/);
          expect(l, "only ‘ (o‘/g‘) and ’ (tutuq: ya’ni) are used").not.toMatch(/[ʻʼ`]/);
          expect(l, "the tutuq is ’, not ASCII '").not.toMatch(/\p{L}'\p{L}/u);
          expect(l, "’ only as a tutuq, between letters").not.toMatch(/(^|[^\p{L}])’|’(?!\p{L})/u);
          // what the voice gets: the same ASCII text as before the switch to ‘ and ’ (same pronunciation, same cached audio)
          expect(speechText(l)).toBe(l.replace(/[‘’]/g, "'"));
          expect(speechText(l)).not.toMatch(/‘/);
        }
        expect(lines.join(" ")).toMatch(/[oOgG]‘/);
      });
    });
  }
});

// ── maths ───────────────────────────────────────────────────────────────────

/** Each numeric ask, recomputed independently with mathjs. */
const TRUTH: Record<string, string> = {
  // nat-place-value
  "pv-ask-3046": "3*1000 + 0*100 + 4*10 + 6",
  // nat-add-sub
  "as-ask-ones": "mod(7 + 5, 10)",
  "as-ask-sum": "347 + 285",
  "as-ask-sub": "632 - 285",
  // nat-mul
  "m-ask-20": "4 * 5",
  "m-ask-92": "23 * 4",
  "m-ask-42": "14 * 3",
  // nat-div
  "d-ask-4": "12 / 3",
  "d-ask-16": "16 / 4",
  "d-ask-24": "96 / 4",
  // nat-order-ops
  "o-ask-br": "(2 + 3) * 4",
  "o-ask-lr": "(10 - 3) + 2",
  "o-ask-div": "18 - (6 / 2)",
  // demo lessons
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
  // expr-eval
  "x-ask-10": "2 * 5",
  "x-ask-13": "2 * 5 + 3",
  "x-ask-14": "3 * 4 + 2",
};

/** Each numeric distractor, reproduced by doing exactly the mistake its misconception names. */
const MISTAKES: Record<string, string> = {
  "pv-ask-3046=346": "3*100 + 4*10 + 6", // drop-zero-placeholder
  "pv-ask-3046=300046": "3000*100 + 46", // concat-place-names: "3000" then "46"
  "as-ask-ones=12": "7 + 5", // write-whole-column-sum
  "as-ask-ones=1": "floor((7 + 5) / 10)", // write-tens-digit
  "as-ask-sum=522": "mod(3+2, 10)*100 + mod(4+8, 10)*10 + mod(7+5, 10)", // forget-carry
  "as-ask-sum=51212": "(3+2)*10000 + (4+8)*100 + (7+5)", // write-whole-column-sum: 5 | 12 | 12
  "as-ask-sub=453": "abs(6-2)*100 + abs(3-8)*10 + abs(2-5)", // smaller-from-larger
  "as-ask-sub=457": "(6-2)*100 + (13-8)*10 + (12-5)", // borrow-not-subtracted
  "m-ask-20=15": "3 * 5", // miscount-groups
  "m-ask-20=25": "5 * 5", // extra-group
  "m-ask-92=812": "(2*4)*100 + 3*4", // concat-partial-products: 8 | 12
  "m-ask-92=83": "20*4 + 3", // multiply-one-part-only
  "m-ask-42=17": "14 + 3", // add-instead-of-multiply
  "m-ask-42=312": "(1*3)*100 + 4*3", // concat-partial-products: 3 | 12
  "d-ask-4=9": "12 - 3",
  "d-ask-4=36": "12 * 3",
  "d-ask-16=12": "16 - 4",
  "d-ask-16=64": "16 * 4",
  "d-ask-24=21": "floor(9/4)*10 + floor(6/4)", // divide-digits-separately, remainders dropped
  "d-ask-24=92": "96 - 4",
  "o-ask-br=14": "2 + 3*4", // ignore-brackets
  "o-ask-br=11": "2*4 + 3", // bracket-distribute-one-term
  "o-ask-lr=5": "10 - (3 + 2)", // add-before-subtract
  "o-ask-lr=15": "10 + 3 + 2", // ignore-minus-sign
  "o-ask-div=6": "(18 - 6) / 2", // left-to-right-precedence
  "f-ask-lcm=5": "2 + 3",
  "f-ask-lcm=12": "lcm(2, 3) * 2", // a common multiple, not the least
  "f-ask-third=1": "1", // numerator left as it was
  "f-ask-sum=5/12": "(3 + 2) / (6 + 6)",
  "e-ask-8=14": "11 + 3",
  "e-ask-x=6": "8 - 2",
  "e-ask-x=16": "8 * 2",
  "p-ask-quarter=1/25": "(25/25) / (100/4)", // numerator ÷ 25, denominator ÷ 4
  "p-ask-quarter=1/5": "1 / (100/20)", // as if 25 fit into 100 five times, like 20
  "p-ask-30=95": "120 - 25",
  "p-ask-30=480": "120 * 4",
  "p-ask-40=30": "80 - 50",
  "a-ask-row=4": "5 - 1", // the inner grid lines
  "a-ask-row=6": "5 + 1", // all grid lines incl. both edges
  "a-ask-area=8": "5 + 3",
  "a-ask-area=16": "2 * (5 + 3)", // perimeter
  "a-ask-32=12": "8 + 4",
  "a-ask-32=24": "2 * (8 + 4)", // perimeter
  "x-ask-10=7": "2 + 5",
  "x-ask-10=25": "2*10 + 5", // concat-coefficient: 2 | 5
  "x-ask-13=10": "2 * 5", // forget-constant-term
  "x-ask-14=12": "3 * 4", // forget-constant-term
  "x-ask-14=36": "3*10 + 4 + 2", // concat-coefficient: 34 + 2
};

/** Asks whose answers are words, checked by their own tests below. */
const WORD_ASKS = ["pv-ask-5", "e-ask-step"];

const num = (s: string) => math.evaluate(s.replace(/:/g, "/").replace(/−/g, "-")) as number;

describe("lesson maths", () => {
  const allAsks = MATH_SCRIPTS.flatMap(asks);

  it("every ask has an independent truth value (or is a word ask)", () => {
    expect(allAsks.map((a) => a.id).sort()).toEqual([...Object.keys(TRUTH), ...WORD_ASKS].sort());
  });

  it("every distractor has a recomputed mistake (or belongs to a word ask)", () => {
    const keys = allAsks.filter((a) => !WORD_ASKS.includes(a.id)).flatMap((a) => (a.distractors ?? []).map((d) => `${a.id}=${d.answer}`));
    expect(keys.sort()).toEqual(Object.keys(MISTAKES).sort());
  });

  for (const a of allAsks.filter((x) => !WORD_ASKS.includes(x.id))) {
    it(`${a.id}: the answer is correct, every distractor is the named mistake and is rejected`, () => {
      const truth = math.evaluate(TRUTH[a.id]) as number;
      expect(checkAnswer(a.expect, a.expect.answer).correct).toBe(true);
      expect(checkAnswer(a.expect, String(truth)).correct).toBe(true);
      expect(Math.abs(num(a.expect.answer) - truth)).toBeLessThan(1e-9);
      for (const d of a.distractors ?? []) {
        const v = math.evaluate(MISTAKES[`${a.id}=${d.answer}`]) as number;
        expect(Math.abs(num(d.answer) - v), `${a.id} distractor ${d.answer}`).toBeLessThan(1e-9);
        expect(Math.abs(v - truth), `${a.id} distractor ${d.answer} equals the truth`).toBeGreaterThan(1e-9);
        expect(checkAnswer(a.expect, d.answer).correct, `${a.id} checker accepts ${d.answer}`).toBe(false);
      }
      for (const c of a.expect.choices ?? []) {
        const right = checkAnswer(a.expect, c).correct;
        expect(right, `${a.id} choice ${c}`).toBe(c === a.expect.answer);
      }
    });
  }

  it("place value: the digit 5 of 2507 is in the hundreds (o‘ngdan 3-xona), and the side table matches the digits", () => {
    const pv = LESSON_SCRIPTS["nat-place-value"];
    const ask5 = asks(pv).find((a) => a.id === "pv-ask-5")!;
    const PLACES = ["birlar", "o‘nlar", "yuzlar", "minglar"];
    const digits = "2507".split("").reverse();
    expect(ask5.expect.answer).toBe(PLACES[digits.indexOf("5")]);
    // the distractors: face value (5 read as five ones) and counting places from the left
    expect(ask5.distractors!.map((d) => d.answer).sort()).toEqual(["birlar", PLACES["2507".indexOf("5")]].sort());
    for (const c of chalkOf(pv)) {
      if (c.op !== "write" || !/^[a-z‘]+: \d$/.test(c.text)) continue;
      const [place, d] = c.text.split(": ");
      expect(digits[PLACES.indexOf(place)], c.text).toBe(d);
    }
  });

  it("equation: the right step keeps the balance, the distractor steps do not isolate x", () => {
    // 2x + 3 = 11
    const solve = (left: (x: number) => number, right: number) => (right - left(0)) / (left(1) - left(0));
    expect(solve((x) => 2 * x + 3 - 3, 11 - 3)).toBe(4); // both sides − 3 → x = 4
    expect(2 * 4 + 3).toBe(11);
    expect(solve((x) => 2 * x + 3 - 3, 11)).not.toBe(4); // only the left side − 3 → wrong x
    expect(solve((x) => 2 * x + 3 + 3, 11 + 3)).toBe(4); // + 3 keeps the balance but leaves 2x + 6: x is not alone
    expect(2 * 0 + 3 + 3).not.toBe(0);
  });

  /** Board chalk text → mathjs, or null when it is not pure arithmetic (variables, "?", words…). */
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
    if (/[a-zA-Z]/.test(s.replace(/lcm\(/g, ""))) return null;
    return s;
  }
  /** Evaluate each side of "a = b = c" (and ≠ / <); null when not arithmetic. */
  function sides(raw: string): { vals: number[]; notEq?: number; lt?: number } | null {
    if (!raw.includes("=") && !raw.includes("≠")) return null;
    const [eqPart, notEq] = raw.split("≠");
    const [main, lt] = eqPart.split("<");
    const e = arith(main);
    if (e === null) return null;
    const vals = e.split("=").map((x) => x.trim()).filter(Boolean).map((x) => math.evaluate(x) as number);
    return {
      vals,
      notEq: notEq !== undefined ? (math.evaluate(arith(notEq)!) as number) : undefined,
      lt: lt !== undefined ? (math.evaluate(arith(lt)!) as number) : undefined,
    };
  }
  const isStruck = (s: LessonScript, id: string) => chalkOf(s).some((c) => c.op === "strike" && c.target === id);
  /**
   * Struck lines whose arithmetic holds but which answer the wrong question: what the line should have been.
   * Every other struck line must be arithmetically false.
   */
  const STRUCK_CLAIMS: Record<string, string> = {
    "eq-two-step/wrong": "(11 - 3) / 2", // "x = 8 − 2 = 6": x is really 4
    "pct-of-number/wrong": "120 * 25 / 100", // "120 − 25 = 95": 25 % of 120 is really 30
  };

  it("every finished equality on the board is true; every struck one is really false", () => {
    let checked = 0;
    let struck = 0;
    for (const s of MATH_SCRIPTS) {
      for (const c of chalkOf(s)) {
        if (c.op !== "write" && c.op !== "latex") continue;
        const raw = c.op === "write" ? c.text : c.tex;
        const r = sides(raw);
        if (!r) continue;
        if (isStruck(s, c.id)) {
          // the deliberate self-correction: a real, typical mistake
          const claim = STRUCK_CLAIMS[`${s.skillId}/${c.id}`];
          if (claim) expect(Math.abs(r.vals[r.vals.length - 1] - (math.evaluate(claim) as number)), `${s.skillId} ${c.id}: ${raw}`).toBeGreaterThan(1e-9);
          else expect(r.vals.some((x) => Math.abs(x - r.vals[0]) > 1e-9), `${s.skillId} ${c.id} is struck but true: ${raw}`).toBe(true);
          struck++;
          continue;
        }
        for (const v of r.vals) expect(v, `${s.skillId} ${c.id}: ${raw}`).toBeCloseTo(r.vals[0], 9);
        if (r.notEq !== undefined) expect(r.notEq).not.toBeCloseTo(r.vals[0]);
        if (r.lt !== undefined) expect(r.vals[0]).toBeLessThan(r.lt);
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(40);
    expect(struck).toBeGreaterThanOrEqual(3);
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

  it("the block pictures show the multiplication and the sharing", () => {
    const bars = (s: LessonScript) => chalkOf(s).filter((c): c is Extract<BoardCommand, { op: "fractionbar" }> => c.op === "fractionbar");
    const mul = bars(LESSON_SCRIPTS["nat-mul"]);
    expect(mul.length).toBe(4); // 4 rows …
    for (const b of mul) expect([b.parts, b.filled]).toEqual([5, 5]); // … of 5 cubes = 4 · 5
    expect(mul.reduce((n, b) => n + b.filled, 0)).toBe(4 * 5);
    const div = bars(LESSON_SCRIPTS["nat-div"]);
    const pile = div.find((b) => b.id === "pile")!;
    const shares = div.filter((b) => b.id !== "pile");
    expect(pile.filled).toBe(12);
    expect(shares.length).toBe(3); // 3 friends …
    expect(shares.reduce((n, b) => n + b.filled, 0)).toBe(pile.filled); // … share all 12
    for (const b of shares) expect(b.filled).toBe(12 / 3);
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

describe("lesson board layout", () => {
  for (const s of scripts) {
    it(`${s.skillId}: every stroke stays in the ${SCRIPT_BOARD.w}×${SCRIPT_BOARD.h} box, nothing overlaps`, () => {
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
            expect(b.x2, `${step.id}/${id} right`).toBeLessThanOrEqual(SCRIPT_BOARD.w - 4);
            expect(b.y2, `${step.id}/${id} bottom`).toBeLessThanOrEqual(SCRIPT_BOARD.h);
          }
          const solid = boxes.filter((x) => SOLID.has(x.op));
          for (let i = 0; i < solid.length; i++)
            for (let j = i + 1; j < solid.length; j++)
              expect(overlaps(solid[i].b, solid[j].b), `${step.id}: ${solid[i].id} overlaps ${solid[j].id}`).toBe(false);
          // (no "Savolingiz" slate to keep free any more: since 7 Dec 2026 a live answer is written on the lesson board
          // itself, in its free space, or the lesson's work makes room — lib/board/answerPlace.ts, lessonCheck.test.ts)
        }
      }
    });
  }
});

describe("lesson text never names a tutor (the stage plays the learner's tutor)", () => {
  // every line a learner hears or reads: spoken/caption lines plus chalk writing and the title
  const textOf = (s: LessonScript) => [s.title, ...s.steps.flatMap((x) => spokenLines(x).map((l) => l.text)), ...chalkOf(s).map((c) => (c.op === "write" ? c.text : ""))];
  const nameRe = new RegExp(String.raw`(?<![\p{L}‘'])(${[...TUTOR_NAMES, "Shox"].join("|")})(?![\p{L}‘'])`, "iu");

  it("TUTOR_NAMES is the roster in src/config/characters.ts", () => {
    expect([...TUTOR_NAMES].sort()).toEqual(CHARACTERS.map((c) => c.name).sort());
    expect(TUTOR_TOKEN).toBe("{tutor}");
  });

  for (const s of scripts) {
    it(`${s.id}: no tutor name anywhere, only the {tutor} placeholder`, () => {
      for (const l of textOf(s)) {
        expect(l, l).not.toMatch(nameRe);
        for (const ph of l.match(/\{[^}]*\}/g) ?? []) expect(ph).toBe(TUTOR_TOKEN);
      }
      expect(validateLessonScript(s).issues.filter((i) => i.rule === "tutor-name")).toEqual([]);
      // tutorId is only a hint (fallback): text must read right for every tutor
      for (const c of CHARACTERS)
        for (const l of textOf(s)) {
          const said = withTutor(l, c.name);
          expect(said).not.toContain(TUTOR_TOKEN);
          expect(speechText(said)).toBe(said.replace(/[‘’]/g, "'"));
        }
    });
  }

  it("the path greetings introduce the learner's tutor", () => {
    for (const id of ["nat-place-value", "nat-mul", "nat-div"]) {
      const first = scriptFor(id)!.steps[0];
      expect(first.kind === "say" && first.text).toMatch(/^Salom, men \{tutor\}! Bugun /);
      expect(withTutor(first.kind === "say" ? first.text : "", "Lola")).toMatch(/^Salom, men Lola! /);
    }
    const all = scripts.flatMap(textOf).join(" ");
    // the 3 maths path greetings that introduce the tutor + every Fizika / Ingliz tili greeting (+ the to-be talk's
    // "I am {tutor}. Who are you?", an English line: not in spokenLines, so not counted here)
    expect(all.split(TUTOR_TOKEN).length - 1).toBe(3 + PHYSICS_SCRIPTS.length + ENGLISH_SCRIPTS.length);
    for (const s of [...PHYSICS_SCRIPTS, ...ENGLISH_SCRIPTS]) {
      const first = s.steps[0];
      expect(first.kind === "say" && first.text, s.skillId).toMatch(/^Salom, men \{tutor\}! Bugun /);
    }
  });
});

describe("misconception catalogue text", () => {
  it("uz descriptions are clean Uzbek: no control bytes, every ‘ follows o/g", () => {
    for (const [id, m] of Object.entries(MISCONCEPTIONS)) {
      expect(m.uz, id).not.toMatch(/[\u0000-\u001f]/);
      expect(m.uz, id).not.toMatch(/(^|[^oOgG])‘/);
    }
    expect(MISCONCEPTIONS["area-perimeter-confusion"].uz).toBe("Yuz o‘rniga perimetrni hisoblaydi");
  });
});

describe("Talaffuz (pronunciation units)", () => {
  for (const s of PRONUNCIATION_SCRIPTS) {
    it(`${s.id}: valid, greets with the tutor, every ask is a spoken pronunciation ask`, () => {
      const v = validateLessonScript(s, { skillIds: SKILL_IDS, misconceptionIds: MISCONCEPTION_IDS });
      expect(v.issues.filter((i) => i.level === "error").map((i) => `${i.stepId} ${i.rule}: ${i.message}`)).toEqual([]);
      const first = s.steps[0];
      expect(first.kind === "say" && first.text).toMatch(/^Salom, men \{tutor\}! /);
      expect(asks(s).length).toBeGreaterThanOrEqual(4);
      for (const a of asks(s)) {
        expect(a.answerMode, a.id).toBe("voice");
        expect(a.pronounce, a.id).toBeTruthy();
        expect(a.expect.kind, a.id).toBe("phrase");
      }
    });
  }
});
