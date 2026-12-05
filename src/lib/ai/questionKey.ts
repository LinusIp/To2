// The canonical form of a learner's question, for the live-answer cache (src/lib/ai/interruptKey.ts) and the pinned
// demo answers (src/lib/ai/pinned.ts). Realistic phrasings of the SAME question should meet in one key:
//   "Kasr nima o'zi?" · "kasr degani nima" · "Ustoz, kasr nima?"                → "nima kasr"
//   "Nega maxrajlarni ko'paytirdik?" · "Maxrajlarni nega ko'paytiramiz?"         → "nega maxraj ko'paytir"
// while questions that MEAN something else stay apart (tested in questionKey.test.ts):
//   negation  "ko'paytirmadik" → "ko'paytirma" ≠ "ko'paytir";  numbers keep their case: "oltiga" ≠ "oltidan";
//   other words, other numbers, "emas", "yoki" … all stay.
// Steps: normalizeQuestion (lowercase, apostrophes unified, punctuation out) → drop polite / filler words → synonyms
// (nimaga → nega) → a light Uzbek suffix strip (plural, case, possessive, verb tense/person; never on number words, and a
// stem keeps ≥ 3 letters) → question words first, the rest in order.
import { normalizeQuestion } from "./pinned";

/** words that never change what is asked */
const DROP = new Set([
  "ustoz", "iltimos", "menga", "bizga", "ayting", "aytingchi", "aytib", "ayt", "aytchi", "bering", "ber", "berchi", "beringchi",
  "qani", "xo'sh", "xosh", "endi", "unda", "ha", "yana", "bir", "marta", "o'zi", "ozi", "degani", "deganda", "deganimiz", "degan",
  "aslida", "shunchaki", "aynan", "axir", "hm", "hmm", "ee", "a", "ya", "uka", "opa", "aka", "domla", "mumkinmi",
]);
/** "bir" is dropped only as filler ("yana bir marta"); next to a number word it stays (see canonicalQuestion) */
const SYNONYM: Record<string, string> = { nimaga: "nega", nimauchun: "nega", nechchi: "necha", nechi: "necha", qanaqa: "qanday", qanaqasiga: "qanday", x: "iks", y: "igrek" };
export const QUESTION_WORDS = new Set(["nega", "nima", "qanday", "qancha", "necha", "nechta", "nechanchi", "qaysi", "qayerda", "qayerdan", "qachon", "kim", "nimani", "nimaga", "nimada"]);
/** words that point at the board / the moment ("bu", "shu"…): the answer depends on WHERE in the lesson it was asked */
export const DEICTIC = new Set(["bu", "shu", "u", "buni", "shuni", "uni", "bunda", "shunda", "mana", "bunday", "shunday", "bular", "shular", "ular", "buning", "shuning", "bundan", "shundan", "manavi", "anavi", "qanday qilib"]);

const NUMBER_WORDS = ["nol", "bir", "ikki", "uch", "to'rt", "besh", "olti", "yetti", "sakkiz", "to'qqiz", "o'n", "yigirma", "o'ttiz", "qirq", "ellik", "oltmish", "yetmish", "sakson", "to'qson", "yuz", "ming", "chorak", "yarim"];
const DIGIT_WORD: Record<string, string> = {
  "0": "nol", "1": "bir", "2": "ikki", "3": "uch", "4": "to'rt", "5": "besh", "6": "olti", "7": "yetti", "8": "sakkiz", "9": "to'qqiz", "10": "o'n",
  "12": "o'n ikki", "20": "yigirma", "25": "yigirma besh", "50": "ellik", "100": "yuz",
};

/** longest first; stripped from the end, at most twice, the stem keeps ≥ 3 letters */
const SUFFIXES = [
  "laringiz", "larimiz", "larining", "larning", "lardagi", "lardan", "larida", "larini", "larga", "larda", "larni", "lari", "lar",
  "yapmiz", "yapsiz", "yapman", "yapsan", "yapti", "yapmiz",
  "dingiz", "ingiz", "imiz", "amiz", "aymiz", "ymiz", "asiz", "aysiz", "aman", "ayman", "adi", "aydi", "ydi", "ilar",
  "ganmiz", "ganman", "gan", "dik", "dim", "ding", "di", "sak", "sam", "sa",
  "ning", "dagi", "dan", "ga", "ka", "qa", "da", "ni", "ta", "si", "im", "ing",
];

const isNumberWord = (w: string) => /^\d/.test(w) || NUMBER_WORDS.some((n) => w === n || (w.startsWith(n) && w.length - n.length <= 4));

export function stem(word: string): string {
  if (isNumberWord(word) || QUESTION_WORDS.has(word) || DEICTIC.has(word)) return word;
  let w = word;
  for (let round = 0; round < 2; round++) {
    const s = SUFFIXES.find((x) => w.endsWith(x) && w.length - x.length >= 3);
    if (!s) break;
    w = w.slice(0, -s.length);
  }
  return w;
}

/** the question's words after normalising, dropping filler and mapping synonyms (no stemming) */
export function questionWords(q: string): string[] {
  const raw = normalizeQuestion(q)
    .split(" ")
    .filter(Boolean)
    .flatMap((w) => (DIGIT_WORD[w] ?? SYNONYM[w] ?? w).split(" "));
  // "bir" next to a number word or a fraction ("uchdan bir", "bir butun") is maths, not filler
  return raw.filter((w, i) => {
    if (w !== "bir") return !DROP.has(w);
    const near = [raw[i - 1], raw[i + 1]].filter(Boolean) as string[];
    return near.some((n) => isNumberWord(n) || /dan$/.test(n) || n === "butun" || n === "qism");
  });
}

/** canonical question text: question words first, the other (stemmed) words in their order */
export function canonicalQuestion(q: string): string {
  const words = questionWords(q).map(stem);
  const qw = words.filter((w) => QUESTION_WORDS.has(w));
  const rest = words.filter((w) => !QUESTION_WORDS.has(w));
  return [...qw, ...rest].join(" ");
}

/**
 * A question that means the same anywhere in the lesson ("Kasr nima?", "Nega uchni ayiramiz?"): it names what it asks
 * about and points at nothing on the board ("bu", "shu"…). Its answer may be shared by every step of the lesson.
 * "Nega?", "Bu qanday chiqdi?", "Tushunmadim" are not.
 */
export function isSelfContained(q: string): boolean {
  const words = questionWords(q);
  if (words.some((w) => DEICTIC.has(w))) return false;
  const content = words.filter((w) => !QUESTION_WORDS.has(w) && w.length >= 3 && !/^tushun/.test(w));
  return content.length >= 1;
}
