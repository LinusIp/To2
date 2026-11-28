// Qizil avtobus (English: am / is / are). Passengers say a sentence with a gap; the learner picks the
// right form of "to be" and the passenger boards the red bus. 10 passengers per round.
// Questions are the English course's skill `en-to-be`: its own generator (EN_GENERATORS["en-to-be"],
// src/config/courses/english/practice.ts) plus a bus bank below that adds the Uzbek meaning of each
// sentence (the mockup shows it under the sentence). Pure + seedable → unit-tested. Answers go through
// /api/games/answer (game "bus", skill en-to-be), so they count toward en-to-be mastery like the others.
import type { Rng } from "@/data/problems";
import { EN_GENERATORS } from "@/config/courses/english/practice";
import { uzText } from "./scenes";
import type { GameQuestion } from "./questions";

export const BUS_SKILL = "en-to-be";
export const BUS_PASSENGERS = 10;
export const BE_FORMS = ["am", "is", "are"] as const;
export type BeForm = (typeof BE_FORMS)[number];

/** the rule for pronouns: I → am; he / she / it → is; we / you / they → are (null for other subjects) */
export function beFor(subject: string): BeForm | null {
  const s = subject.trim().toLowerCase();
  if (s === "i") return "am";
  if (["he", "she", "it"].includes(s)) return "is";
  if (["we", "you", "they"].includes(s)) return "are";
  return null;
}

/** [subject, the right form, rest of the sentence, Uzbek meaning] */
export const BUS_BANK: [string, BeForm, string, string][] = [
  ["She", "is", "happy.", "U xursand."],
  ["I", "am", "a student.", "Men o'quvchiman."],
  ["They", "are", "at school.", "Ular maktabda."],
  ["He", "is", "my brother.", "U mening akam."],
  ["We", "are", "friends.", "Biz do'stmiz."],
  ["It", "is", "a red bus.", "Bu qizil avtobus."],
  ["You", "are", "late!", "Siz kechikdingiz!"],
  ["I", "am", "ten years old.", "Men o'n yoshdaman."],
  ["The bus", "is", "full.", "Avtobus to'la."],
  ["My friends", "are", "on the bus.", "Do'stlarim avtobusda."],
  ["She", "is", "a doctor.", "U shifokor."],
  ["The tickets", "are", "cheap.", "Chiptalar arzon."],
  ["He", "is", "tired.", "U charchagan."],
  ["We", "are", "from Samarkand.", "Biz Samarqanddanmiz."],
  ["I", "am", "hungry.", "Men ochman."],
  ["London", "is", "big.", "London katta."],
  ["They", "are", "tourists.", "Ular sayyohlar."],
  ["You", "are", "my best friend.", "Sen mening eng yaqin do'stimsan."],
  ["The driver", "is", "kind.", "Haydovchi mehribon."],
  ["Tom and Ann", "are", "at the bus stop.", "Tom va Ann bekatda."],
];

export interface BusQuestion extends GameQuestion {
  /** the sentence split at the gap, for the big display */
  before: string;
  after: string;
  /** Uzbek meaning (empty for sentences from the course generator) */
  uz: string;
}

const sentence = (subject: string, rest: string) => `${subject} ___ ${rest}`;

function fromBank([subject, answer, rest, uz]: [string, BeForm, string, string], id: string): BusQuestion {
  const choices = [...BE_FORMS];
  return { id, skillId: BUS_SKILL, q: sentence(subject, rest), before: subject, after: rest, uz, hint: "I — am; he, she, it — is; we, you, they — are.", choices, correct: choices.indexOf(answer), expect: { kind: "choice", answer, choices } };
}

/** the course generator's sentences ("She ___ a teacher.") in the same am / is / are form */
function fromCourse(r: Rng, id: string): BusQuestion | null {
  const gen = EN_GENERATORS[BUS_SKILL]?.[0];
  if (!gen) return null;
  const p = gen(r);
  const [before, after] = p.q.split("___").map((x) => x.trim());
  if (!before || after == null || !BE_FORMS.includes(p.expect.answer as BeForm)) return null;
  const choices = [...BE_FORMS];
  return { id, skillId: BUS_SKILL, q: p.q, before, after, uz: "", hint: uzText(p.hint), choices, correct: choices.indexOf(p.expect.answer as BeForm), expect: { kind: "choice", answer: p.expect.answer, choices } };
}

/** 10 different passengers: mostly the bus bank (with meanings), a few from the course generator. */
export function pickBus(opts: { n?: number; rng?: Rng } = {}): BusQuestion[] {
  const n = opts.n ?? BUS_PASSENGERS;
  const r = opts.rng ?? Math.random;
  const out: BusQuestion[] = [];
  const seen = new Set<string>();
  const bank = BUS_BANK.map((b) => [r(), b] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // up to 3 course sentences, then the bank
  for (let tries = 0; tries < 12 && out.length < Math.min(3, n); tries++) {
    const q = fromCourse(r, `bus#${out.length}`);
    if (q && !seen.has(q.q.toLowerCase())) {
      seen.add(q.q.toLowerCase());
      out.push(q);
    }
  }
  for (const b of bank) {
    if (out.length >= n) break;
    const q = fromBank(b, `bus#${out.length}`);
    if (seen.has(q.q.toLowerCase())) continue;
    seen.add(q.q.toLowerCase());
    out.push(q);
  }
  // mix the course sentences in rather than always first
  return out.map((q) => [r(), q] as const).sort((a, b) => a[0] - b[0]).map((x, i) => ({ ...x[1], id: `bus#${i}` }));
}
