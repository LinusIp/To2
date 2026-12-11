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
const VOWELS = "AEIOU";
/** English letter names, as the Uzbek voice reads them */
const LETTER_NAME: Record<string, string> = { A: "ey", C: "si", E: "i", I: "ay", L: "el", T: "ti" };
const letterOf = (name: string) => Object.keys(LETTER_NAME).find((l) => LETTER_NAME[l] === name)!;
/** spell a word the English way: letter names joined with "-" (CAT → si-ey-ti) */
const spell = (word: string) => word.toUpperCase().split("").map((l) => LETTER_NAME[l]).join("-");
/** read a spelling back: si-ey-ti → cat */
const unspell = (names: string) => names.split("-").map(letterOf).join("").toLowerCase();
const BE: Record<string, string> = { i: "am", he: "is", she: "is", it: "is", we: "are", you: "are", they: "are" };
type Who = "female" | "male" | "thing" | "speaker+others" | "others" | "things" | "listener";
const PRONOUN: Record<Who, string> = { female: "she", male: "he", thing: "it", "speaker+others": "we", others: "they", things: "they", listener: "you" };
const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
const VOWEL_SOUND = /^[aeiou]/i; // enough for the lesson words (no "hour" / "university")
/** nouns that take "the": one of a kind (sun, moon, sky) or known to everyone in the room (the classroom door) */
const UNIQUE = new Set(["sun", "moon", "sky", "door"]);
function article(noun: string, opts: { unique?: boolean } = {}): string {
  if (opts.unique ?? UNIQUE.has(noun)) return "the";
  return VOWEL_SOUND.test(noun) ? "an" : "a";
}
const plural = (noun: string) => (/(s|x|sh|ch)$/.test(noun) ? noun + "es" : noun + "s");
/** a regular plural of some noun (maps ← map, boxes ← box) */
const isPlural = (w: string) => [w.slice(0, -1), w.slice(0, -2)].some((base) => base && plural(base) === w);
/** have got: has with he / she / it (and one person by name), have with the rest */
const HAVE: Record<string, string> = { i: "have", you: "have", we: "have", they: "have", he: "has", she: "has", it: "has" };
/** age is said with be, never have: "I am twelve" */
const AGE_VERB = (who: string) => BE[who];
/** Present Simple: he / she / it adds -s, -es after s, x, sh, ch, o (watches, goes) */
const third = (v: string) => (/(s|x|sh|ch|o)$/.test(v) ? v + "es" : v + "s");
const simple = (who: string, v: string) => (["he", "she", "it"].includes(who) ? third(v) : v);
/** -ing: a silent e drops (write → writing); one short vowel + one consonant doubles it (swim → swimming, run → running) */
const ing = (v: string) => (/[^e]e$/.test(v) ? v.slice(0, -1) + "ing" : /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v) ? v + v.slice(-1) + "ing" : v + "ing");
const continuous = (who: string, v: string) => `${BE[who]} ${ing(v)}`;
/** Past Simple: -ed (-d after e), the irregular verbs the lesson teaches by heart */
const IRREGULAR: Record<string, string> = { go: "went", eat: "ate", see: "saw", have: "had" };
const past = (v: string) => IRREGULAR[v] ?? (v.endsWith("e") ? v + "d" : v + "ed");

/** Every ask, with the key answer, the key's wrong answers and the rule that gives the answer. */
const KEY: Record<string, { answer: string; wrong: string[]; rule: () => string }> = {
  // alphabet
  "ea-ask-26": { answer: "26", wrong: ["29", "33"], rule: () => String(ALPHABET.length) }, // 29 = Uzbek Latin, 33 = Russian
  "ea-ask-a": { answer: "A", wrong: ["E", "I"], rule: () => letterOf("ey") },
  "ea-ask-i": { answer: "I", wrong: ["A", "E"], rule: () => letterOf("ay") },
  "ea-ask-e": { answer: "E", wrong: ["A", "I"], rule: () => letterOf("i") },
  "ea-ask-cat": { answer: "cat", wrong: ["kat", "set"], rule: () => unspell("si-ey-ti") },
  "ea-ask-ali": { answer: "ey-el-ay", wrong: ["a-el-i", "ey-el-i"], rule: () => spell("ali") },
  "ea-ask-tea": { answer: "tea", wrong: ["tia", "ti"], rule: () => unspell("ti-i-ey") },
  "ea-ask-spell": { answer: "si-ey-ti", wrong: ["ke-a-te", "si-i-ti"], rule: () => spell("cat") },
  "ea-ask-vowels": { answer: "5", wrong: ["6", "10"], rule: () => String(VOWELS.length) }, // 6 = Uzbek vowels, 10 = Russian
  // pronouns
  "ep-ask-you": { answer: "you", wrong: ["I", "they"], rule: () => PRONOUN.listener }, // do‘stingga
  "ep-ask-she": { answer: "she", wrong: ["he", "it"], rule: () => PRONOUN.female }, // opa (elder sister)
  "ep-ask-he": { answer: "he", wrong: ["she", "it"], rule: () => PRONOUN.male }, // aka (elder brother)
  "ep-ask-we": { answer: "we", wrong: ["they", "you"], rule: () => PRONOUN["speaker+others"] }, // men va akam
  "ep-ask-they": { answer: "they", wrong: ["we", "he"], rule: () => PRONOUN.others }, // Aziz va Malika
  "ep-ask-dlg": { answer: "He", wrong: ["She", "It"], rule: () => cap(PRONOUN.male) }, // ___ is my dad.
  "ep-ask-it": { answer: "it", wrong: ["she", "they"], rule: () => PRONOUN.thing }, // mushuk (an animal)
  "ep-ask-books": { answer: "they", wrong: ["it", "we"], rule: () => PRONOUN.things }, // uchta kitob
  "ep-ask-buvi": { answer: "she", wrong: ["he", "they"], rule: () => PRONOUN.female }, // buvi: one person, not "ular"
  // to be
  "eb-ask-am": { answer: "am", wrong: ["is", "are"], rule: () => BE.i },
  "eb-ask-are": { answer: "are", wrong: ["is", "am"], rule: () => BE.they },
  "eb-ask-is": { answer: "is", wrong: ["am", "are"], rule: () => BE.she },
  "eb-ask-dlg": { answer: "is", wrong: ["are", "am"], rule: () => BE.he },
  "eb-ask-p1": { answer: "are", wrong: ["is", "am"], rule: () => BE.you },
  "eb-ask-p2": { answer: "is", wrong: ["are", "am"], rule: () => BE.it },
  "eb-ask-p3": { answer: "are", wrong: ["is", "am"], rule: () => BE.we },
  // articles (first mention unless the thing is one of a kind)
  "er-ask-an": { answer: "an", wrong: ["a", "the"], rule: () => article("egg") },
  "er-ask-the": { answer: "the", wrong: ["a", "an"], rule: () => article("moon") },
  "er-ask-ball": { answer: "a", wrong: ["an", "the"], rule: () => article("ball") },
  "er-ask-dlg": { answer: "a", wrong: ["an", "the"], rule: () => article("pen") },
  "er-ask-p1": { answer: "an", wrong: ["a", "the"], rule: () => article("umbrella") },
  "er-ask-p2": { answer: "a", wrong: ["an", "the"], rule: () => article("dog") },
  "er-ask-p3": { answer: "the", wrong: ["a", "an"], rule: () => article("sky") },
  // plurals
  "el-ask-bags": { answer: "bags", wrong: ["bag", "bages"], rule: () => plural("bag") },
  "el-ask-buses": { answer: "buses", wrong: ["buss", "bus"], rule: () => plural("bus") },
  "el-ask-maps": { answer: "maps", wrong: ["map", "mapes"], rule: () => plural("map") }, // three ___
  "el-ask-dlg": { answer: "eggs", wrong: ["egg", "egges"], rule: () => plural("egg") }, // Three ___, please.
  "el-ask-apples": { answer: "apples", wrong: ["apple", "applees"], rule: () => plural("apple") },
  "el-ask-classes": { answer: "classes", wrong: ["classs", "class"], rule: () => plural("class") },
  "el-ask-balls": { answer: "balls", wrong: ["balles", "ball"], rule: () => plural("ball") }, // four ___
  // have got (a person by name = he / she)
  "eh-ask-they": { answer: "have", wrong: ["has", "are"], rule: () => HAVE.they },
  "eh-ask-sister": { answer: "has", wrong: ["have", "is"], rule: () => HAVE.she }, // Malika
  "eh-ask-brother": { answer: "have got", wrong: ["am", "has got"], rule: () => `${HAVE.i} got` },
  "eh-ask-dlg": { answer: "have not", wrong: ["has not", "am not"], rule: () => `${HAVE.i} not` }, // No, I ___.
  "eh-ask-p1": { answer: "has", wrong: ["have", "is"], rule: () => HAVE.he }, // my dad
  "eh-ask-p2": { answer: "Have", wrong: ["Has", "Are"], rule: () => cap(HAVE.you) }, // ___ you got a pen?
  "eh-ask-p3": { answer: "am", wrong: ["have", "have got"], rule: () => AGE_VERB("i") }, // I ___ twelve.
  // present simple
  "es-ask-they": { answer: "play", wrong: ["plays", "are play"], rule: () => simple("they", "play") },
  "es-ask-she": { answer: "plays", wrong: ["play", "is play"], rule: () => simple("she", "play") }, // Dilnoza
  "es-ask-watches": { answer: "watches", wrong: ["watchs", "watch"], rule: () => simple("he", "watch") }, // Jasur
  "es-ask-dlg": { answer: "goes", wrong: ["gos", "go"], rule: () => simple("he", "go") }, // Dad
  "es-ask-p1": { answer: "drinks", wrong: ["drink", "is drink"], rule: () => simple("she", "drink") }, // my mum
  "es-ask-p2": { answer: "go", wrong: ["goes", "am go"], rule: () => simple("i", "go") },
  "es-ask-p3": { answer: "plays", wrong: ["playes", "play"], rule: () => simple("he", "play") }, // Bekzod
  // present continuous
  "ec-ask-am": { answer: "am playing", wrong: ["playing", "am play"], rule: () => continuous("i", "play") },
  "ec-ask-is": { answer: "is", wrong: ["are", "am"], rule: () => BE.she },
  "ec-ask-are": { answer: "are", wrong: ["is", "am"], rule: () => BE.we },
  "ec-ask-write": { answer: "writing", wrong: ["writeing", "write"], rule: () => ing("write") },
  "ec-ask-now": { answer: "is running", wrong: ["runs", "running"], rule: () => continuous("he", "run") },
  "ec-ask-dlg": { answer: "am reading", wrong: ["reading", "am read"], rule: () => continuous("i", "read") },
  "ec-ask-p1": { answer: "are", wrong: ["is", "am"], rule: () => BE.they },
  "ec-ask-p2": { answer: "swimming", wrong: ["swiming", "swim"], rule: () => ing("swim") },
  "ec-ask-p3": { answer: "is sleeping", wrong: ["sleeping", "sleeps"], rule: () => continuous("he", "sleep") }, // Dad
  // past simple
  "ed-ask-watched": { answer: "watched", wrong: ["watch", "watching"], rule: () => past("watch") },
  "ed-ask-helped": { answer: "helped", wrong: ["help", "helping"], rule: () => past("help") },
  "ed-ask-went": { answer: "went", wrong: ["goed", "go"], rule: () => past("go") },
  "ed-ask-saw": { answer: "saw", wrong: ["see", "sawed"], rule: () => past("see") },
  "ed-ask-dlg": { answer: "went", wrong: ["wented", "go"], rule: () => past("go") },
  "ed-ask-p1": { answer: "cleaned", wrong: ["cleaning", "clean"], rule: () => past("clean") },
  "ed-ask-p2": { answer: "ate", wrong: ["eat", "eated"], rule: () => past("eat") },
  "ed-ask-p3": { answer: "had", wrong: ["have", "haved"], rule: () => past("have") },
};

/** every grammar rule this file knows, applied to one English text; returns how many checks ran */
function checkGrammar(t: string): number {
  let n = 0;
  // to be after a pronoun, anywhere: "I am a pupil.", "A: He is my friend.", "They are in Tashkent."
  for (const m of t.matchAll(/\b(I|you|he|she|it|we|they) (am|is|are)\b/gi)) expect(m[2], t).toBe(BE[m[1].toLowerCase()]), n++;
  // "he / she / it is", "we / you / they are"
  const list = /^([a-z]+(?: \/ [a-z]+)+) (am|is|are)$/.exec(t);
  if (list) for (const p of list[1].split(" / ")) expect(BE[p], t).toBe(list[2]), n++;
  // the be table: "I — am", "he, she, it — is", "we, you, they — are"
  const table = /^([a-zI, ]+) — (am|is|are)$/.exec(t);
  if (table) for (const p of table[1].split(", ")) expect(BE[p.toLowerCase()], t).toBe(table[2]), n++;
  // articles, anywhere: "a book", "an egg", "the sun", "It is a pen."
  for (const m of t.matchAll(/(?<![A-Za-z])(a|an|the) ([a-z]{2,})\b/g)) expect(m[1], t).toBe(article(m[2])), n++;
  // plurals: "book — books", "box — boxes", "class — classes"
  const pl = /^([a-z]+) — ([a-z]+)$/.exec(t);
  if (pl && pl[2] !== pl[1] && pl[2].startsWith(pl[1].slice(0, 2))) expect(pl[2], t).toBe(plural(pl[1])), n++;
  // a number takes a plural: "two books", "three maps", "Three eggs, please.", "four balls"
  for (const m of t.matchAll(/\b(two|three|four) ([a-z]+)\b/gi)) expect(isPlural(m[2]), t).toBe(true), n++;
  // pronoun table: "men — I", "biz — we", "ular — they", "sen, siz — you"
  const pr = /^(men|biz|ular|sen, siz) — (I|we|they|you)$/.exec(t);
  if (pr) expect({ men: "I", biz: "we", ular: "they", "sen, siz": "you" }[pr[1]], t).toBe(pr[2]), n++;
  return n;
}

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
    let checked = 0;
    for (const a of allAsks) {
      const p = a.expect.prompt;
      if (!p) continue;
      const word = /^([a-z]+) — \?$/.exec(p); // "bus — ?": the answer is its plural
      if (word) expect(a.expect.answer, p).toBe(plural(word[1])), checked++;
      if (p.includes("___")) checked += checkGrammar(p.replace("___", a.expect.answer));
    }
    expect(checked).toBeGreaterThanOrEqual(20);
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
    for (const s of ENGLISH_SCRIPTS) for (const t of boardTexts(s)) checked += checkGrammar(t);
    expect(checked).toBeGreaterThanOrEqual(60);
  });

  it("every board English is spelled with English letters only (no Uzbek ‘ inside an English word)", () => {
    for (const s of ENGLISH_SCRIPTS)
      for (const w of s.steps.flatMap(englishOf)) expect(w.word, s.skillId).toMatch(/^[A-Za-z][A-Za-z -]*$/);
  });
});

describe("Ingliz tili lessons: English inside Uzbek lines", () => {
  // how many spoken lines carry English (the Uzbek voice reads the marked Uzbek form) — the numbers the team asked for
  const ENGLISH_LINES: Record<string, number> = { "en-alphabet": 42, "en-pronouns": 43, "en-to-be": 52, "en-articles": 52, "en-plurals": 35,
    "en-have-got": 50, "en-present-simple": 45, "en-present-continuous": 65, "en-past-simple": 58 };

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
