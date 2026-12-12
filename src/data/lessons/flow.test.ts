// Flow: an English lesson must sound like ONE teacher talking, not a list of cards (owner, 12 Dec 2026: "not smooth
// like a human teaching, it has sudden cuts on context"). Read as one monologue, every step that starts something new
// links to what came before. These checks are a mechanical floor for that, not the whole of it:
//   1. a board wipe is never silent and is announced in the line that does it ("Doskani tozalaymiz…");
//   2. the first line after an answer links back (Esingdami / Demak / Endi esa / … / a "-ding" / "-dik" verb about what
//      the child just did) instead of starting a new idea cold;
//   3. the right-answer reaction names what the child said (the answer itself or how it sounds);
//   4. the conversation is introduced from the practice before it and hands back to the lesson's close;
//   5. the closing line ties back to the hook (shares a word with it);
//   6. inside the monologue every sentence follows from the one before it (owner, 12 Dec 2026: "poor contextual
//      connections between his sentences"): it carries a connector (chunki, shuning uchun, masalan, ya’ni, lekin,
//      xuddi shunday, esingdami…), points back (bu, shu, u, ular, o‘sha…), or picks up a word of the previous sentence.
//      Exempt: the greeting, the first line after an answer (rule 2 covers it), and a short follow-up or a question
//      that closes a line ("Taxmin qil!", "Qaysi harf?").
import { describe, expect, it } from "vitest";
import { ENGLISH_SCRIPTS, PRONUNCIATION_SCRIPTS } from "@/data/lessons";
import type { LessonScript, Step } from "@/lib/lesson/script";
import { isWipe } from "@/lib/board/model";
import { pronItem } from "@/config/courses/english/pronunciation/items";
import { teacherMove } from "@/config/courses/english/pronunciation/check";

/** a line that links back or forward: one of these anywhere in its FIRST sentence */
export const BRIDGE =
  /(Esingdami|Demak|Endi esa|Xuddi shunday|Shunday qilib|Yana |yana |Keyingi|keyingi|Bu safar|Oxirgi|oxirgi|Doskani|doskani|o‘tamiz|davom et|Birinchi|Shu |shu |ham |ham,|[a-z‘]+(ding|dik|dim)\b)/;
const WIPE_WORD = /dosk/i;

/** a connector or a word pointing back at what was just said or written */
export const LINK = new RegExp(
  "(^|[^a-z‘’ʼ])(" +
    [
      "chunki", "shuning", "shunda", "shunday\\w*", "masalan", "ya’ni", "endi", "lekin", "ammo", "xuddi", "esingdami", "demak",
      "yana", "ham", "keyin\\w*", "avval", "mana", "ana", "unda", "qara", "eshit",
      "(bu|shu|u|o‘sha)(ning|ni|nga|nda|ndagi|ndan|lar|larni|larning|larga|day|nday)?", "buning", "bunday\\w*",
      "(birinchi|ikkinchi|uchinchi|keyingi|oxirgi)\\w*",
    ].join("|") +
    ")(?![a-z‘’ʼ])",
  "i",
);
const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).filter(Boolean);
const linkStems = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .split(/[^a-z‘’ʼ]+/)
      .filter((w) => w.length >= 3 && !["inglizcha", "barakalla", "ofarin", "haqida", "qilib", "bilan", "uchun", "kerak", "bitta", "degani"].includes(w))
      .map((w) => w.slice(0, 5)),
  );
/** 6. sentences with no link to the sentence before them */
export function unlinkedSentences(s: LessonScript): string[] {
  const out: string[] = [];
  let prev: string | null = null;
  let afterAnswer = false;
  let n = 0;
  for (const st of s.steps) {
    if (!isSpoken(st)) continue;
    const greeting = n++ === 0;
    sentences(lineOf(st)).forEach((x, k) => {
      const exempt = prev == null || greeting || (k === 0 && afterAnswer) || (k > 0 && (/\?$/.test(x) || x.split(/\s+/).length <= 3));
      if (!exempt && !LINK.test(x) && ![...linkStems(x)].some((w) => linkStems(prev!).has(w)))
        out.push(`${idOf(st)}: "${x}" does not follow from "${prev}"`);
      prev = x;
    });
    afterAnswer = st.kind === "ask" || st.kind === "converse";
  }
  return out;
}

const textOf = (s: Step): string | null => ("text" in s && typeof s.text === "string" && s.text.trim() ? s.text : null);
const firstSentence = (t: string) => t.split(/(?<=[.!?])\s/)[0];
const wipes = (s: Step) => ("chalk" in s && s.chalk ? s.chalk : []).some(isWipe);
const isSpoken = (s: Step) => s.kind === "converse" || textOf(s) != null;
const idOf = (s: Step | undefined) => (s && "id" in s ? String(s.id) : "?");
const lineOf = (s: Step) => (s.kind === "converse" ? s.intro : (textOf(s) ?? ""));

const STOP = new Set(["endi", "bugun", "inglizcha", "salom", "barakalla", "ofarin", "olasan", "o‘rganasan", "haqida", "qilib", "bilan", "uchun", "shuning", "kerak"]);
const stems = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .split(/[^a-z‘’ʼ]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );

/** the words a right-answer reaction may use to name the child's answer */
function answerForms(s: Step & { kind: "ask" }): string[] {
  const a = s.expect.answer.toLowerCase();
  const forms = [a, ...a.split(/\s+/)];
  for (const w of s.english ?? []) if (w.word.toLowerCase() === a || a.split(/\s+/).includes(w.word.toLowerCase())) forms.push(w.say.toLowerCase());
  const NUM: Record<string, string> = { "26": "yigirma olti", "5": "besh" };
  if (NUM[a]) forms.push(NUM[a]);
  const say = /\((.+)\)$/.exec(a); // letters: "A (ey)"
  if (say) forms.push(say[1]);
  // a spelled answer ("ey-el-ay") is three English items, over the two a line may carry: the reaction names the spelling
  if (/^[a-z]+(-[a-z]+){2,}$/.test(a)) forms.push("harfla");
  return forms.filter((f) => f.length > 1 || /^[a-z]$/.test(f));
}

function flowIssues(s: LessonScript): string[] {
  const out: string[] = [];
  const steps = s.steps;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    // 1. wipes are announced by the line that does them
    if (wipes(st)) {
      const t = textOf(st);
      if (!t) out.push(`${idOf(st)}: silent board wipe`);
      else if (!WIPE_WORD.test(firstSentence(t))) out.push(`${idOf(st)}: wipes the board without saying so: "${firstSentence(t)}"`);
    }
    // 2. after an answer, the next spoken line links back
    if (st.kind === "ask") {
      const next = steps.slice(i + 1).find(isSpoken);
      if (next && next.kind !== "ask") {
        const t = firstSentence(lineOf(next));
        if (!BRIDGE.test(t)) out.push(`${idOf(next)}: starts cold after ${idOf(st)}: "${t}"`);
      }
      // 3. the reaction names the answer
      if (st.pronounce) {
        const item = pronItem(st.pronounce);
        const praise = item ? teacherMove(item, [{ verdict: "right" } as never], false, i).lines.join(" ") : "";
        if (item && !praise.toLowerCase().includes(item.say.toLowerCase())) out.push(`${idOf(st)}: praise does not repeat "${item.say}": "${praise}"`);
      } else {
        const right = st.right.toLowerCase();
        if (!answerForms(st).some((f) => right.includes(f))) out.push(`${idOf(st)}: right line does not name the answer "${st.expect.answer}": "${st.right}"`);
      }
    }
    // 4. the conversation is introduced from what came before and hands back to the close
    if (st.kind === "converse") {
      if (!BRIDGE.test(firstSentence(st.intro))) out.push(`${idOf(st)}: talk intro starts cold: "${st.intro}"`);
      if (/darsga qaytamiz/i.test(st.outro)) out.push(`${idOf(st)}: outro says "Darsga qaytamiz" but the lesson ends next: "${st.outro}"`);
      if (!/(yakun|xayr|tugat)/i.test(st.outro)) out.push(`${idOf(st)}: outro does not lead into the close: "${st.outro}"`);
    }
  }
  // 5. the closing line ties back to the hook (the 2nd line: hook / how)
  const hook = textOf(steps[1]) ?? "";
  const last = [...steps].reverse().find((x) => textOf(x));
  const close = last ? (textOf(last) ?? "") : "";
  const h = stems(hook);
  if (![...stems(close)].some((w) => h.has(w))) out.push(`${idOf(last)}: closing line does not tie back to the hook "${hook}": "${close}"`);
  out.push(...unlinkedSentences(s));
  return out;
}

describe("English lessons flow like one teacher talking (no context cuts)", () => {
  for (const s of [...ENGLISH_SCRIPTS, ...PRONUNCIATION_SCRIPTS]) it(s.id, () => expect(flowIssues(s)).toEqual([]));
});
