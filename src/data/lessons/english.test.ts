// The Ingliz tili lesson scripts: every answer checked against a key AND against small grammar rules written here
// independently (to be by subject, a/an/the by sound and uniqueness, -s/-es plurals, pronoun by who is meant, letter
// names); every English example on the board obeys the same rules; English words are marked (`english`), stand on the
// board in real spelling, and the Uzbek voice never gets English spelling to read.
import { describe, expect, it } from "vitest";
import { ENGLISH_SCRIPTS } from "./index";
import { checkAnswer } from "@/lib/learning/checker";
import { englishLines, englishOf, spokenLines, MAX_ENGLISH_PER_LINE, englishCount, type AskStep, type LessonScript } from "@/lib/lesson/script";
import type { BoardCommand } from "@/lib/ai/schema";

const asks = (s: LessonScript) => s.steps.filter((x): x is AskStep => x.kind === "ask");
const chalkOf = (s: LessonScript): BoardCommand[] => s.steps.flatMap((x) => (x.kind === "say" || x.kind === "write" ? x.chalk ?? [] : []));
const boardTexts = (s: LessonScript) => chalkOf(s).flatMap((c) => (c.op === "write" ? [c.text] : []));
const allAsks = ENGLISH_SCRIPTS.flatMap(asks);
const lesson = (id: string) => ENGLISH_SCRIPTS.find((s) => s.skillId === id)!;

// ── the grammar, written independently of the lessons ──────────────────────
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
/** English letter names, as the Uzbek voice reads them */
const LETTER_NAME: Record<string, string> = { A: "ey", C: "si", E: "i", I: "ay", T: "ti" };
const BE: Record<string, string> = { i: "am", he: "is", she: "is", it: "is", we: "are", you: "are", they: "are" };
type Who = "female" | "male" | "thing" | "speaker+others" | "others" | "listener";
const PRONOUN: Record<Who, string> = { female: "she", male: "he", thing: "it", "speaker+others": "we", others: "they", listener: "you" };
const VOWEL_SOUND = /^[aeiou]/i; // enough for the lesson words (no "hour" / "university")
function article(noun: string, opts: { unique?: boolean } = {}): string {
  if (opts.unique) return "the";
  return VOWEL_SOUND.test(noun) ? "an" : "a";
}
const plural = (noun: string) => (/(s|x|sh|ch)$/.test(noun) ? noun + "es" : noun + "s");
const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3 };
const SINGULAR: Record<string, string> = { books: "book", maps: "map", apples: "apple" };

/** Every ask, with the key answer, the key's wrong answers and the rule that gives the answer. */
const KEY: Record<string, { answer: string; wrong: string[]; rule: () => string }> = {
  "ea-ask-26": { answer: "26", wrong: ["29", "33"], rule: () => String(ALPHABET.length) }, // 29 = Uzbek Latin, 33 = Russian
  "ea-ask-a": { answer: "A", wrong: ["E", "I"], rule: () => Object.keys(LETTER_NAME).find((l) => LETTER_NAME[l] === "ey")! },
  "ea-ask-i": { answer: "I", wrong: ["A", "E"], rule: () => Object.keys(LETTER_NAME).find((l) => LETTER_NAME[l] === "ay")! },
  "ea-ask-cat": { answer: "cat", wrong: ["kat", "set"], rule: () => ["si", "ey", "ti"].map((n) => Object.keys(LETTER_NAME).find((l) => LETTER_NAME[l] === n)!).join("").toLowerCase() },
  "ep-ask-she": { answer: "she", wrong: ["he", "it"], rule: () => PRONOUN.female }, // opa (elder sister)
  "ep-ask-we": { answer: "we", wrong: ["they", "you"], rule: () => PRONOUN["speaker+others"] }, // men va akam
  "ep-ask-it": { answer: "it", wrong: ["she", "they"], rule: () => PRONOUN.thing }, // mushuk (an animal)
  "eb-ask-is": { answer: "is", wrong: ["am", "are"], rule: () => BE.she },
  "eb-ask-am": { answer: "am", wrong: ["is", "are"], rule: () => BE.i },
  "eb-ask-are": { answer: "are", wrong: ["is", "am"], rule: () => BE.they },
  "er-ask-an": { answer: "an", wrong: ["a", "the"], rule: () => article("egg") }, // first mention
  "er-ask-the": { answer: "the", wrong: ["a", "an"], rule: () => article("moon", { unique: true }) },
  "er-ask-a": { answer: "a", wrong: ["an", "the"], rule: () => article("pen") }, // first mention
  "el-ask-maps": { answer: "maps", wrong: ["map", "mapes"], rule: () => plural("map") }, // three ___
  "el-ask-buses": { answer: "buses", wrong: ["buss", "bus"], rule: () => plural("bus") },
  "el-ask-apples": { answer: "apples", wrong: ["apple", "applees"], rule: () => plural("apple") },
};

describe("Ingliz tili lessons: the answers", () => {
  it("every ask has a key", () => {
    expect(allAsks.map((a) => a.id).sort()).toEqual(Object.keys(KEY).sort());
  });

  for (const a of allAsks) {
    it(`${a.id}: the answer is the key and the rule; the distractors are the key's wrong answers, all rejected`, () => {
      const k = KEY[a.id];
      expect(a.expect.answer).toBe(k.answer);
      expect(k.rule()).toBe(k.answer);
      expect([...(a.expect.choices ?? [])].sort()).toEqual([k.answer, ...k.wrong].sort());
      expect((a.distractors ?? []).map((d) => d.answer).sort()).toEqual([...k.wrong].sort());
      for (const wrong of k.wrong) expect(wrong, `${a.id}: a wrong answer the rule gives`).not.toBe(k.rule());
      for (const c of a.expect.choices ?? []) expect(checkAnswer(a.expect, c).correct, `${a.id} ${c}`).toBe(c === k.answer);
    });
  }

  it("the fill-in prompts agree with the rules", () => {
    for (const a of allAsks) {
      const p = a.expect.prompt;
      if (!p || !p.includes("___")) continue;
      const filled = p.replace("___", a.expect.answer);
      const words = filled.replace(/[.?]/g, "").split(" ");
      if (words[0].toLowerCase() in BE) expect(words[1], filled).toBe(BE[words[0].toLowerCase()]);
      else if (["a", "an", "the"].includes(words[0])) expect(words[0], filled).toBe(article(words[1], { unique: words[1] === "moon" || words[1] === "sun" }));
      else if (words[0] in NUMBERS) expect(words[1], filled).toBe(plural(a.id === "el-ask-maps" ? "map" : "apple"));
    }
  });
});

describe("Ingliz tili lessons: the board", () => {
  it("the alphabet rows hold the 26 letters once, in order; the letter names on the board are right", () => {
    const rows = boardTexts(lesson("en-alphabet")).filter((t) => /^([A-Z] )+[A-Z]$/.test(t) && t.length > 9);
    expect(rows.join(" ").split(" ").join("")).toBe(ALPHABET);
    for (const t of boardTexts(lesson("en-alphabet"))) {
      const m = /^([A-Z]) — ([a-z]+)$/.exec(t);
      if (m) expect(LETTER_NAME[m[1]], t).toBe(m[2]);
    }
    expect(boardTexts(lesson("en-alphabet"))).toContain("A E I O U");
  });

  it("every English example on the board obeys the rules", () => {
    let checked = 0;
    for (const s of ENGLISH_SCRIPTS)
      for (const t of boardTexts(s)) {
        // to be: "I am a pupil.", "They are friends.", "he / she / it is", "we / you / they are"
        const be = /^(I|You|He|She|It|We|They) (am|is|are)\b/i.exec(t);
        if (be) expect(be[2], t).toBe(BE[be[1].toLowerCase()]), checked++;
        const list = /^([a-z]+(?: \/ [a-z]+)+) (am|is|are)$/.exec(t);
        if (list) for (const p of list[1].split(" / ")) expect(BE[p], t).toBe(list[2]), checked++;
        const table = /^([a-zI, ]+) — (am|is|are)$/.exec(t);
        if (table) for (const p of table[1].split(", ")) expect(BE[p.toLowerCase()], t).toBe(table[2]), checked++;
        // articles: "a book", "an apple", "the sun", "an egg", "a pen"
        const art = /^(a|an|the) ([a-z]+)$/.exec(t);
        if (art) expect(art[1], t).toBe(article(art[2], { unique: art[2] === "sun" || art[2] === "moon" })), checked++;
        // plurals: "book — books", "box — boxes", "two books", "three maps", "two apples"
        const pl = /^([a-z]+) — ([a-z]+)$/.exec(t);
        if (pl && pl[2] !== pl[1] && pl[2].startsWith(pl[1].slice(0, 2))) expect(pl[2], t).toBe(plural(pl[1])), checked++;
        const num = /^(two|three) ([a-z]+)$/.exec(t);
        if (num) expect(num[2], t).toBe(plural(SINGULAR[num[2]])), checked++;
        // pronoun table: "men — I", "biz — we", "ular — they", "sen, siz — you"
        const pr = /^(men|biz|ular|sen, siz) — (I|we|they|you)$/.exec(t);
        if (pr) expect({ men: "I", biz: "we", ular: "they", "sen, siz": "you" }[pr[1]], t).toBe(pr[2]), checked++;
      }
    expect(checked).toBeGreaterThanOrEqual(25);
  });

  it("every board English is spelled with English letters only (no Uzbek ‘ inside an English word)", () => {
    for (const s of ENGLISH_SCRIPTS)
      for (const w of s.steps.flatMap(englishOf)) expect(w.word, s.skillId).toMatch(/^[A-Za-z][A-Za-z -]*$/);
  });
});

describe("Ingliz tili lessons: English inside Uzbek lines", () => {
  // how many spoken lines carry English (the Uzbek voice reads the marked Uzbek form) — the numbers the team asked for
  const ENGLISH_LINES: Record<string, number> = { "en-alphabet": 19, "en-pronouns": 20, "en-to-be": 27, "en-articles": 22, "en-plurals": 16 };

  it("every lesson marks its English; the line counts are known", () => {
    const counts = Object.fromEntries(ENGLISH_SCRIPTS.map((s) => [s.skillId, englishLines(s).length]));
    expect(counts).toEqual(ENGLISH_LINES);
  });

  for (const s of ENGLISH_SCRIPTS) {
    it(`${s.skillId}: at most ${MAX_ENGLISH_PER_LINE} English items a line; the voice never gets an English spelling`, () => {
      // the English spellings this lesson teaches (single letters excluded: "A harfi" names a letter)
      const spellings = new Set(s.steps.flatMap(englishOf).filter((w) => w.word.length > 1 && w.word.toLowerCase() !== w.say.toLowerCase()).map((w) => w.word.toLowerCase()));
      for (const step of s.steps) {
        const words = englishOf(step);
        for (const l of spokenLines(step)) {
          expect(englishCount(l.text, words), `${"id" in step ? step.id : ""} ${l.label}`).toBeLessThanOrEqual(MAX_ENGLISH_PER_LINE);
          for (const token of l.text.toLowerCase().split(/[^a-z‘']+/)) expect(spellings.has(token), `${"id" in step ? step.id : ""} says the English spelling "${token}"`).toBe(false);
        }
      }
    });
  }
});
