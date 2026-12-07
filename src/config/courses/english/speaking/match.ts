// Loose check of a learner's spoken answer (a speech-to-text transcript) against a LearnerTurn.
// Beginners + STT = messy text, so the check is forgiving on purpose:
//   1. normalise both sides: lower-case, curly → straight apostrophes, contractions expanded ("i'm" → "i am"),
//      punctuation dropped, fillers ("um", "uh", "er") dropped;
//   2. an accept entry passes when ALL its words appear in the transcript IN ORDER (other words may sit between);
//   3. words of 4+ letters may differ by one letter (STT typos: "pleese", "thenk").
// Traps (typical mistakes) are checked first, as an EXACT run of words (no typo tolerance, so "two apples" never
// fires the "two apple" trap): a trap still counts as said (communication first), but the result
// carries the mistake id so Buddy can recast it ("You mean: I agree! Nice.").
import type { LearnerTurn } from "./schema";

const CONTRACTIONS: [RegExp, string][] = [
  [/\bi'm\b/g, "i am"],
  [/\bim\b/g, "i am"],
  [/\byou're\b/g, "you are"],
  [/\bwe're\b/g, "we are"],
  [/\bthey're\b/g, "they are"],
  [/\b(he|she|it|that|what|where|who|how|there|here|name)'s\b/g, "$1 is"],
  // speech-to-text often drops the apostrophe: "dont", "whats", "lets", "youre"
  [/\b(he|she|it|that|what|where|who|how|there|here)s\b/g, "$1 is"],
  [/\b(do|does|did|is|are|was|have|has|should|could|would)nt\b/g, "$1 not"],
  [/\bcant\b/g, "can not"],
  [/\blets\b/g, "let us"],
  [/\b(you|they)re\b/g, "$1 are"],
  [/\bi'll\b/g, "i will"],
  [/\byou'll\b/g, "you will"],
  [/\bwe'll\b/g, "we will"],
  [/\bi'd\b/g, "i would"],
  [/\bi've\b/g, "i have"],
  [/\bcan't\b/g, "can not"],
  [/\bcannot\b/g, "can not"],
  [/\bwon't\b/g, "will not"],
  [/\b(do|does|did|is|are|was|were|have|has|should|could|would)n't\b/g, "$1 not"],
  [/\blet's\b/g, "let us"],
  [/\bwanna\b/g, "want to"],
  [/\bgonna\b/g, "going to"],
  [/\bgotta\b/g, "got to"],
  [/\bok\b/g, "okay"],
];
const FILLERS = new Set(["um", "uh", "er", "erm", "hmm", "ah", "eh", "mm"]);

/** normalised word list of a text */
export function words(text: string): string[] {
  let s = ` ${text.toLowerCase().replace(/[‘’`´]/g, "'")} `;
  for (const [re, to] of CONTRACTIONS) s = s.replace(re, to);
  return s
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/'/g, "")
    .split(/\s+/)
    .filter((w) => w && !FILLERS.has(w));
}

/** edit distance ≤ 1 (one insert, delete or change) */
function nearlyEqual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** all words of `phrase` appear in `said` in order (gaps allowed) */
export function containsInOrder(said: string[], phrase: string[]): boolean {
  if (!phrase.length) return false;
  let k = 0;
  for (const w of said) {
    if (nearlyEqual(w, phrase[k])) k++;
    if (k === phrase.length) return true;
  }
  return false;
}

/** `phrase` appears in `said` as one exact run of words (traps: "i am student" must not fire on "i am a student") */
export function containsRun(said: string[], phrase: string[]): boolean {
  if (!phrase.length) return false;
  for (let i = 0; i + phrase.length <= said.length; i++) {
    if (phrase.every((w, k) => said[i + k] === w)) return true;
  }
  return false;
}

export interface SpokenResult {
  ok: boolean;
  /** the accept entry that matched */
  matched?: string;
  /** a typical mistake heard (the answer still counts; Buddy recasts it) */
  mistake?: string;
  /** nothing usable was heard (empty / fillers only) → the "silent" reaction, not a "wrong" one */
  silent: boolean;
}

export function matchSpoken(turn: Pick<LearnerTurn, "accept" | "traps">, transcript: string): SpokenResult {
  const said = words(transcript ?? "");
  if (!said.length) return { ok: false, silent: true };
  for (const t of turn.traps ?? []) {
    if (containsRun(said, words(t.said))) return { ok: true, matched: t.said, mistake: t.mistake, silent: false };
  }
  for (const a of turn.accept) {
    if (containsInOrder(said, words(a))) return { ok: true, matched: a, silent: false };
  }
  return { ok: false, silent: false };
}
