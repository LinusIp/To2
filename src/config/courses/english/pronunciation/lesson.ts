// The pronunciation units as ordinary lesson scripts (src/lib/lesson/script.ts), so they can run on the existing
// stage: per item the tutor writes it, says it with an example word, then asks the child to SAY it
// (`answerMode: "voice"`, a "phrase" Expect whose accepted forms are the item's `accept`). Near-misses are listed as
// `distractors`, so today's runner already says the right "fix this one sound" line when the transcript is exactly a
// near-miss; the full right/close/miss logic (check.ts) needs the small runner hook described in
// docs/english/pronunciation.md. NOT registered as lessons yet (owner gate).
import type { BoardCommand } from "@/lib/ai/schema";
import type { AskStep, LessonScript, Step } from "@/lib/lesson/script";
import { PRON_UNITS, type PronItem } from "./items";

const PER_BOARD = 3;
const ROW_Y = [40, 230, 420];

const english = (it: PronItem) => [{ word: it.en.replace(/[!?.]$/, ""), say: it.say }];

function boardFor(it: PronItem, slot: number): BoardCommand[] {
  const y = ROW_Y[slot];
  const out: BoardCommand[] = [];
  if (slot === 0) out.push({ op: "erase", target: "all" } as BoardCommand);
  if (it.kind === "letter") {
    out.push({ op: "write", id: `${it.id}-big`, x: 60, y, text: `${it.en} ${it.en.toLowerCase()}`, size: "l" } as BoardCommand);
    if (it.example) out.push({ op: "write", id: `${it.id}-ex`, x: 300, y: y + 20, text: `${it.example.en} — ${it.example.uz}`, size: "m" } as BoardCommand);
  } else {
    out.push({ op: "write", id: `${it.id}-big`, x: 60, y, text: it.en, size: "m" } as BoardCommand);
    if (it.example && it.example.en !== it.en) out.push({ op: "write", id: `${it.id}-ex`, x: 60, y: y + 80, text: `${it.example.en} — ${it.example.uz}`, size: "s", color: "yellow" } as BoardCommand);
    else if (it.example) out.push({ op: "write", id: `${it.id}-ex`, x: 60, y: y + 80, text: it.example.uz, size: "s", color: "yellow" } as BoardCommand);
  }
  return out;
}

function introLine(it: PronItem): string {
  const ex = it.example;
  if (it.kind === "letter" && ex) return `Bu harfning nomi ${it.say}. Masalan, ${ex.say}, ya’ni ${ex.uz}.`;
  if (it.kind === "sound" && ex) return `Eshit: ${it.say}, ya’ni ${ex.uz}. ${it.tip_uz ?? "Diqqat bilan eshit."}`;
  if (ex) return `Eshit: ${it.say}. Bu ${ex.uz} degani.`;
  return `Eshit: ${it.say}.`;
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
    text: i % 2 ? `Navbat senda, baland ayt: ${say}!` : `Endi sen ayt: ${say}!`,
    // letters: "A (ey)", so the bare Uzbek vowel "a" (a near-miss) never passes as the letter's name
    expect: { kind: "phrase", answer: it.kind === "letter" ? `${it.en} (${say})` : it.en.replace(/[!?.]$/, ""), accept: it.accept.slice(0, 24), prompt: "Ovoz chiqarib ayt…" },
    hints: [`Qani, birga aytamiz: ${say}.`, `Sekin eshit: ${say}. Yaxshi urinding, davom etamiz!`],
    right: ["Barakalla, juda aniq!", "Zo‘r, xuddi inglizlardek!", "Ofarin, to‘g‘ri eshitdim!"][i % 3],
    wrong: "Yaxshi urinish! Yana bir bor ayt.",
    answerMode: "voice",
    ...(distractors.length ? { distractors } : {}),
    english: english(it),
  };
}

const OPENERS: Record<string, string[]> = {
  "en-say-letters-1": [
    "Salom, men {tutor}! Ingliz tilini ovoz chiqarib gapirishdan boshlaymiz.",
    "Men harfni aytaman, sen esa takrorlaysan. Men eshitib, qanday chiqqanini aytaman!",
  ],
  "en-say-letters-2": ["Salom, men {tutor}! Bugun yana to‘qqizta harfni ovoz chiqarib aytamiz.", "Men aytaman, sen takrorlaysan, tayyormisan?"],
  "en-say-letters-3": ["Salom, men {tutor}! Bugun alifboning oxirgi harflari.", "Bular oxirgi sakkizta, keyin butun alifboni bilasan!"],
  "en-say-sounds": ["Salom, men {tutor}! Bugun o‘zbek tilida yo‘q tovushlarni mashq qilamiz.", "Ular qiyin, lekin sen uddalaysan!"],
  "en-say-words": ["Salom, men {tutor}! Endi harflardan so‘zlarga o‘tamiz.", "Har bir so‘zni eshitasan, keyin o‘zing aytasan."],
  "en-say-phrases": ["Salom, men {tutor}! Bugun birinchi inglizcha gaplarni aytamiz.", "Bular bilan inglizcha salomlashib, tanisha olasan!"],
};

const CLOSERS: Record<string, string> = {
  "en-say-letters-1": "Barakalla, birinchi to‘qqizta harfni aytding! Keyingi safar yana to‘qqiztasi.",
  "en-say-letters-2": "Zo‘r ishlading, alifboning yarmidan ko‘pini bilasan!",
  "en-say-letters-3": "Ofarin, endi butun ingliz alifbosini ayta olasan!",
  "en-say-sounds": "Barakalla! Bu tovushlarni har kuni bir marta takrorlab yur.",
  "en-say-words": "Zo‘r, beshta so‘zni aniq aytding!",
  "en-say-phrases": "Ofarin! Endi suhbat bo‘limida bu gaplarni ishlatasan.",
};

export function pronunciationScript(unitId: (typeof PRON_UNITS)[number]["id"]): LessonScript {
  const unit = PRON_UNITS.find((u) => u.id === unitId);
  if (!unit) throw new Error(`no pronunciation unit ${unitId}`);
  const steps: Step[] = [];
  const [o1, o2] = OPENERS[unit.id];
  steps.push({ kind: "say", id: "hello", text: o1, emotion: "happy", gesture: "wave", cue: "wave", look: "learner" });
  steps.push({ kind: "say", id: "how", text: o2, emotion: "encouraging", gesture: "nod", look: "learner" });
  unit.items.forEach((it, i) => {
    steps.push({ kind: "write", id: `${it.id}-show`, text: introLine(it), chalk: boardFor(it, i % PER_BOARD), english: english(it) });
    steps.push(askFor(it, i));
  });
  steps.push({ kind: "say", id: "bye", text: CLOSERS[unit.id], emotion: "excited", gesture: "celebrate", cue: "celebrate", look: "learner" });
  return { id: `path-${unit.id}`, skillId: "en-alphabet", title: unit.title, skills: ["en-alphabet"], steps };
}

export const PRONUNCIATION_SCRIPTS = PRON_UNITS.map((u) => pronunciationScript(u.id));
