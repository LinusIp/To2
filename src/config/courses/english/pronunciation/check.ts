// Pronunciation check, Duolingo-style, from what we have TODAY: a speech-to-text transcript (text only, no
// confidence, no per-sound scores; VoiceLab STT, language "uz"). So the check is a careful TEXT match:
//   right  — the transcript holds an accepted form (English spelling, the Uzbek reading, or the bare letter);
//   close  — it holds a known near-miss (Uzbek/Russian letter name, "sank" for "thank"…) → fix that ONE sound;
//   miss   — something else was heard;
//   silent — nothing usable (empty, fillers only, a too-short clip).
// For phrases it also scores every target word (heard / near / missing) so the UI can colour the words like
// Duolingo does, and `score` = share of target words heard.
//
// `teacherMove` turns a run of attempts into what a human teacher does next:
//   right → specific praise; close → name the exact sound, retry; miss → say it together, retry;
//   two misses → model it slowly and move on, NO penalty (the item goes on the "practise later" list);
//   skip (no mic, shy, noisy room) → always allowed, no penalty.
import { containsInOrder, containsRun, words } from "../speaking/match";
import type { PronItem } from "./items";

export type Verdict = "right" | "close" | "miss" | "silent";

export interface WordMark {
  word: string;
  mark: "heard" | "near" | "missing";
}

export interface PronCheck {
  verdict: Verdict;
  /** 1 right, 0.5 close, 0 miss/silent; for phrases the share of target words heard */
  score: number;
  /** the near-miss found (close only): the one sound to fix */
  focus_uz?: string;
  /** phrases: per-word marks for the UI */
  words?: WordMark[];
}

// Cyrillic → Latin, in case a transcript comes back in Cyrillic (Uzbek STT can do either)
const CYR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "",
  ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h",
};
export function latin(text: string): string {
  return text.toLowerCase().replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c);
}

// Letters keep every token: "er" (R said the Russian way) and "eh" are letter names here, not fillers.
const FILLERS = new Set(["um", "uh", "erm", "hmm", "mm"]);
const rawTokens = (text: string) =>
  latin(text)
    .replace(/[‘’'`´]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLERS.has(w));

export function checkPronunciation(item: PronItem, transcript: string): PronCheck {
  const tok = item.kind === "letter" ? rawTokens : (t: string) => words(latin(t));
  const said = tok(transcript ?? "");
  if (!said.length) return { verdict: "silent", score: 0 };
  const exact = (form: string) => {
    const f = tok(form);
    return f.length > 0 && containsRun(said, f);
  };
  const loose = (form: string) => {
    const f = tok(form);
    return f.length > 0 && containsInOrder(said, f);
  };

  // 1. an accepted form said exactly → right (also "be... bi": the child fixed it)
  // 2. a known near-miss said exactly → close ("tink" must not pass as "think" by the one-letter typo rule)
  // 3. an accepted form with one STT typo → right
  let right = item.accept.some(exact);
  const nearExact = right ? undefined : item.close.find((c) => c.heard.some(exact));
  if (!right && !nearExact) right = item.accept.some(loose);
  const near = right ? undefined : (nearExact ?? item.close.find((c) => c.heard.some(loose)));

  let marks: WordMark[] | undefined;
  let share = 0;
  if (item.kind === "phrase") {
    const target = words(item.en);
    const nearWords = new Set(item.close.flatMap((c) => c.heard.flatMap(words)));
    marks = target.map((w) => {
      if (containsInOrder(said, [w])) return { word: w, mark: "heard" as const };
      if (said.some((s) => nearWords.has(s))) return { word: w, mark: "near" as const };
      return { word: w, mark: "missing" as const };
    });
    share = marks.filter((m) => m.mark === "heard").length / Math.max(1, marks.length);
  }

  if (right) return { verdict: "right", score: marks ? Math.max(share, 0.8) : 1, ...(marks ? { words: marks } : {}) };
  if (near) return { verdict: "close", score: marks ? Math.max(share, 0.5) : 0.5, focus_uz: near.focus_uz, ...(marks ? { words: marks } : {}) };
  // a phrase with most of its words heard is "close" too (one word got lost): point at the first missing word
  if (marks && share >= 0.6) {
    const miss = marks.find((m) => m.mark !== "heard");
    return { verdict: "close", score: share, words: marks, ...(miss ? { focus_uz: `Hammasi yaxshi, faqat ${miss.word} so‘zini aniqroq ayt.` } : {}) };
  }
  return { verdict: "miss", score: marks ? share : 0, ...(marks ? { words: marks } : {}) };
}

export type Move =
  | { move: "praise"; lines: string[]; mastery: number }
  | { move: "retry"; lines: string[] }
  | { move: "model-and-move-on"; lines: string[]; mastery: number; practiseLater: true }
  | { move: "skipped"; lines: string[]; mastery: number; practiseLater: true };

/** how many tries before the teacher models it slowly and moves on */
export const MAX_TRIES = 2;

// the praise repeats what the child said: the reaction is to THEIR answer, not a generic "well done" (flow.test.ts)
const PRAISE = [
  (s: string) => `Barakalla, ${s}, juda aniq chiqdi!`,
  (s: string) => `Zo‘r, ${s}, xuddi inglizlardek!`,
  (s: string) => `Ofarin, ${s} deb to‘g‘ri aytding!`,
  (s: string) => `Ana, bo‘ldi: ${s}! Juda yaxshi.`,
];
/** the k-th praise line for an item said as `said` */
export const praiseLine = (said: string, k = 0) => PRAISE[k % PRAISE.length](said);

/**
 * The teacher's next move after the attempts so far (oldest first). `skipped` = the child pressed
 * «O‘tkazib yuborish». Mastery is a 0–1 signal for the mastery model; a miss never lowers it below what the child
 * had (no penalty), the item just goes on the practise-later list.
 */
export function teacherMove(item: PronItem, attempts: PronCheck[], skipped = false, k = 0): Move {
  const said = item.say;
  if (skipped) return { move: "skipped", lines: [`Mayli, buni keyinroq birga aytamiz.`], mastery: 0, practiseLater: true };
  const last = attempts[attempts.length - 1];
  if (!last) return { move: "retry", lines: [`Endi sen ayt: ${said}!`] };
  if (last.verdict === "right") {
    const first = attempts.length === 1;
    return { move: "praise", lines: [praiseLine(said, k)], mastery: first ? 1 : 0.7 };
  }
  const misses = attempts.filter((a) => a.verdict !== "right").length;
  if (misses >= MAX_TRIES) {
    return {
      move: "model-and-move-on",
      lines: [`Sekin eshit: ${said}.`, "Yaxshi urinding! Keyinroq yana aytamiz, hozir davom etamiz."],
      mastery: 0.3,
      practiseLater: true,
    };
  }
  if (last.verdict === "silent") return { move: "retry", lines: ["Eshitmadim. Tugmani bosib, balandroq ayt.", `${cap(said)}!`] };
  if (last.verdict === "close") return { move: "retry", lines: ["Juda yaqin!", last.focus_uz ?? `Yana bir bor: ${said}.`] };
  return { move: "retry", lines: [`Qani, birga aytamiz: ${said}.`, "Endi sen ayt!"] };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Every line teacherMove can give for an item, with the emotion the runner says it in (praise = excited, the rest
 * encouraging): what to pre-voice for a pronunciation ask (src/lib/ai/warmLines.ts).
 */
export function pronMoveLines(item: PronItem): { text: string; emotion: "excited" | "encouraging" }[] {
  const said = item.say;
  const enc = (text: string) => ({ text, emotion: "encouraging" as const });
  return [
    ...PRAISE.map((f) => ({ text: f(said), emotion: "excited" as const })),
    enc("Juda yaqin!"),
    ...item.close.map((c) => enc(c.focus_uz)),
    enc(`Yana bir bor: ${said}.`),
    enc("Eshitmadim. Tugmani bosib, balandroq ayt."),
    enc(`${cap(said)}!`),
    enc(`Qani, birga aytamiz: ${said}.`),
    enc("Endi sen ayt!"),
    enc(`Sekin eshit: ${said}.`),
    enc("Yaxshi urinding! Keyinroq yana aytamiz, hozir davom etamiz."),
    enc("Mayli, buni keyinroq birga aytamiz."),
  ];
}

/** a scripted fake STT for tests and MOCK_AI: returns the queued transcripts in order, then "" */
export function mockHearing(transcripts: string[]): () => Promise<{ text: string }> {
  let i = 0;
  return async () => ({ text: transcripts[i++] ?? "" });
}
