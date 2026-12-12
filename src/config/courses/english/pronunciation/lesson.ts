// The pronunciation units as ordinary lesson scripts (src/lib/lesson/script.ts), so they can run on the existing
// stage: per item the tutor writes it, says it with an example word, then asks the child to SAY it
// (`answerMode: "voice"`, a "phrase" Expect whose accepted forms are the item's `accept`). Near-misses are listed as
// `distractors`, so today's runner already says the right "fix this one sound" line when the transcript is exactly a
// near-miss; the full right/close/miss logic (check.ts) needs the small runner hook described in
// docs/english/pronunciation.md. NOT registered as lessons yet (owner gate).
import type { BoardCommand } from "@/lib/ai/schema";
import type { AskStep, LessonScript, Step } from "@/lib/lesson/script";
import { PRON_UNITS, type PronItem } from "./items";
import { praiseLine } from "./check";
import { Board } from "@/data/lessons/en-src/dsl";

const PER_BOARD = 2; // a big letter + its example take ~280 px: two items per board

const english = (it: PronItem) => [{ word: it.en.replace(/[!?.]$/, ""), say: it.say }];

/**
 * The item on the board, laid out with the measured handwriting (the lesson-source Board: nothing overlaps or runs
 * off the board): the letter / word big, its example under it in yellow. Two items per board, then a wipe.
 */
function boardFor(it: PronItem, b: Board, slot: number, first: boolean): BoardCommand[] {
  const out: BoardCommand[] = [];
  // a new board every PER_BOARD items; the first one is already clean (nothing to wipe, nothing to announce)
  if (slot === 0 && !first) out.push({ op: "erase", target: "all" } as BoardCommand);
  const big = it.kind === "letter" ? `${it.en} ${it.en.toLowerCase()}` : it.en;
  out.push(b.row(big, { id: `${it.id}-big`, size: it.kind === "letter" ? "l" : "m" }));
  const ex = it.example ? (it.example.en !== it.en ? `${it.example.en} — ${it.example.uz}` : it.example.uz) : null;
  if (ex) out.push(b.row(ex, { id: `${it.id}-ex`, color: "yellow" }));
  return out;
}

const NOUN: Record<PronItem["kind"], string> = { letter: "harf", sound: "tovush", word: "so‘z", phrase: "gap" };
/** "Til uchi…" → "til uchi…" (a word only: "w — …" stays) */
const lowerFirst = (t: string) => (/^[A-Z][a-z‘’]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/**
 * The item's line, said as it is written. It links to what came before like a teacher would: "Birinchi harf…",
 * "Keyingi…", "Oxirgi…", and a new board is announced as it is wiped ("Doskani tozalab, …").
 */
function introLine(it: PronItem, i: number, n: number, slot: number): string {
  const ex = it.example;
  const noun = NOUN[it.kind];
  const which = i === 0 ? "Birinchi" : i === n - 1 ? "Oxirgi" : "Keyingi";
  const lead = i > 0 && slot === 0 ? `Doskani tozalab, ${which.toLowerCase()} ${noun}ga o‘tamiz` : `${which} ${noun}`;
  if (it.kind === "letter") {
    const name = i > 0 && slot === 0 ? `${lead}: uning nomi ${it.say}.` : `${lead}ning nomi ${it.say}.`;
    return ex ? `${name} Masalan, ${ex.say}, ya’ni ${ex.uz}.` : name;
  }
  const hear = i > 0 && slot === 0 ? `${lead}, eshit: ${it.say}` : `${lead}ni eshit: ${it.say}`;
  if (it.kind === "sound" && ex) return `${hear}, ya’ni ${ex.uz}. ${it.tip_uz ? `Uni aytish siri: ${lowerFirst(it.tip_uz)}` : "Uni diqqat bilan eshit."}`;
  if (ex) return `${hear}. Bu ${ex.uz} degani.`;
  return `${hear}.`;
}

function askFor(it: PronItem, i: number): AskStep {
  const say = it.say;
  const distractors = it.close
    .flatMap((c) => c.heard.slice(0, 2).map((h) => ({ answer: h, misconception: "near-miss-sound", feedback: `Juda yaqin! ${c.focus_uz}`.trim() })))
    .filter((d) => d.feedback.split(/[.!?]+\s/).length <= 3)
    .slice(0, 6);
  return {
    kind: "ask",
    id: `${it.id}-say`,
    // "shu …ni": the turn points back at the item the tutor has just said (owner, 12 Dec: lines must follow on)
    text: i % 2 ? `Navbat senda, shu ${NOUN[it.kind]}ni baland ayt: ${say}!` : `Endi sen ham shu ${NOUN[it.kind]}ni ayt: ${say}!`,
    // letters: "A (ey)", so the bare Uzbek vowel "a" (a near-miss) never passes as the letter's name
    expect: { kind: "phrase", answer: it.kind === "letter" ? `${it.en} (${say})` : it.en.replace(/[!?.]$/, ""), accept: it.accept.slice(0, 24), prompt: "Ovoz chiqarib ayt…" },
    hints: [`Qani, birga aytamiz: ${say}.`, `Sekin eshit: ${say}. Yaxshi urinding, davom etamiz!`],
    right: praiseLine(say, i),
    wrong: "Yaxshi urinish! Yana bir bor ayt.",
    answerMode: "voice",
    pronounce: it.id,
    ...(distractors.length ? { distractors } : {}),
    english: english(it),
  };
}

const OPENERS: Record<string, string[]> = {
  "en-say-letters-1": [
    "Salom, men {tutor}! Ingliz tilini ovoz chiqarib gapirishdan boshlaymiz.",
    "Buning uchun men harfni aytaman, sen esa takrorlaysan. Men eshitib, qanday chiqqanini aytaman!",
  ],
  "en-say-letters-2": ["Salom, men {tutor}! Bugun yana to‘qqizta harfni ovoz chiqarib aytamiz.", "Men aytaman, sen takrorlaysan, tayyormisan?"],
  "en-say-letters-3": ["Salom, men {tutor}! Bugun alifboning oxirgi harflari.", "Bular oxirgi sakkizta, keyin butun alifboni bilasan!"],
  "en-say-sounds": ["Salom, men {tutor}! Bugun o‘zbek tilida yo‘q tovushlarni mashq qilamiz.", "Ular qiyin, lekin sen uddalaysan!"],
  "en-say-words": ["Salom, men {tutor}! Endi harflardan so‘zlarga o‘tamiz.", "Har bir so‘zni eshitasan, keyin o‘zing aytasan."],
  "en-say-phrases": ["Salom, men {tutor}! Bugun birinchi inglizcha gaplarni aytamiz.", "Bular bilan inglizcha salomlashib, tanisha olasan!"],
};

// each closer answers the opener's promise (the 2nd line): the lesson ends where it began
const CLOSERS: Record<string, string> = {
  "en-say-letters-1": "Barakalla, birinchi to‘qqizta harfni aytding, men hammasini eshitdim! Keyingi safar yana to‘qqiztasi.",
  "en-say-letters-2": "Zo‘r takrorlading, endi alifboning yarmidan ko‘pini bilasan!",
  "en-say-letters-3": "Ofarin, oxirgi sakkiztasi ham bo‘ldi: endi butun ingliz alifbosini ayta olasan!",
  "en-say-sounds": "Barakalla, qiyin tovushlarni uddalading! Ularni har kuni bir marta takrorlab yur.",
  "en-say-words": "Zo‘r, beshta so‘zni eshitding va o‘zing aniq aytding!",
  "en-say-phrases": "To‘rttala gapni ham aytding, ofarin! Endi suhbat bo‘limida ular bilan salomlashib, tanisha olasan.",
};

export function pronunciationScript(unitId: (typeof PRON_UNITS)[number]["id"]): LessonScript {
  const unit = PRON_UNITS.find((u) => u.id === unitId);
  if (!unit) throw new Error(`no pronunciation unit ${unitId}`);
  const steps: Step[] = [];
  const [o1, o2] = OPENERS[unit.id];
  steps.push({ kind: "say", id: "hello", text: o1, emotion: "happy", gesture: "wave", cue: "wave", look: "learner" });
  steps.push({ kind: "say", id: "how", text: o2, emotion: "encouraging", gesture: "nod", look: "learner" });
  let b = new Board(986);
  unit.items.forEach((it, i) => {
    if (i % PER_BOARD === 0) b = new Board(986);
    steps.push({ kind: "write", id: `${it.id}-show`, text: introLine(it, i, unit.items.length, i % PER_BOARD), chalk: boardFor(it, b, i % PER_BOARD, i === 0), english: english(it) });
    steps.push(askFor(it, i));
  });
  steps.push({ kind: "say", id: "bye", text: CLOSERS[unit.id], emotion: "excited", gesture: "celebrate", cue: "celebrate", look: "learner" });
  return { id: `path-${unit.id}`, skillId: "en-alphabet", title: unit.title, skills: ["en-alphabet"], steps };
}

export const PRONUNCIATION_SCRIPTS = PRON_UNITS.map((u) => pronunciationScript(u.id));
