// A speaking unit → a LessonScript for the existing stage player (StageLesson + runner + board), no LLM needed:
//
//   intro ─ for each key phrase:
//             write  the phrase card (phrase, meaning, register)          cue write_board
//             say    the Uzbek explanation                               cue point_board
//             say ×2–3 one real-world case card each ("where to use it")  cue present_board
//             ask    "now you say it" (voice or typed; loose match)        cue point_to_you
//         ─ the dialogue: Buddy's lines written as "B: …", the learner's turns asked, then written as "A: …"
//         ─ outro                                                          cue ta_da
//
// Spoken lines are Uzbek (the tutor voice is Uzbek): an English phrase is said with its Uzbek-letter reading
// (`how.sounds`, lower-cased), the board shows the real spelling. Learner answers use the Expect kind "phrase":
// checked by match.ts (words in order, small typos ok; typical mistakes still count).
import type { AskStep, GestureName, LessonScript, Step } from "@/lib/lesson/script";
import type { BoardCommand, Expect } from "@/lib/ai/schema";
import { BOARD_BOTTOM, caseCard, chalkText, phraseCard, S_CHARS, textHeight, wrap } from "./board";
import { cueFallback, type SpeakingCue } from "./cues";
import { SPEAKING_BUDDY } from "./character";
import { countSentences } from "@/lib/lesson/script";
import type { KeyPhrase, LearnerTurn, PlaceKind, SpeakingUnit, UseCase } from "./schema";

/** Uzbek caption style: o‘/g‘ with ‘ (U+2018), the tutuq belgisi with ’ (U+2019); speechText() maps both back */
export function uzLine(t: string): string {
  return t.replace(/([oOgG])'/g, "$1‘").replace(/'/g, "’").replace(/\s+/g, " ").trim();
}

/**
 * sentences of a text; nothing is dropped. Default = the stage's rule (countSentences: a cut after . ! ? and a space),
 * so `Do'stga oddiy "Hi!" eng tabiiy salom.` stays ONE sentence. `closeQuotes` also cuts after a closing quote
 * (`'I'm fine!' Try it!` = two): the role-play guard uses it on English replies.
 */
export function sentences(t: string, closeQuotes = false): string[] {
  return t
    .trim()
    .split(closeQuotes ? /(?<=[.!?]['"’”)]*)\s+/ : /(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** at most `n` sentences (the stage's rule: a spoken line is ≤ 2 sentences) */
export function firstSentences(t: string, n = 2, closeQuotes = false): string {
  return sentences(t, closeQuotes).slice(0, n).join(" ");
}

/** an English phrase as the Uzbek voice should read it ("nays tu MIIT yu" → "nays tu miit yu") */
export function reading(sounds: string): string {
  return sounds
    .replace(/\(th\)/gi, "th")
    .replace(/[?!.,;:"]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const say = (t: string) => uzLine(firstSentences(t));
/** the wait after a case card, while he steps clear of it (see phraseSteps) */
export const ASIDE_MS = 1200;
/** a line's cue: the speaking tutor plays `cue` itself (stageAdapter.ts); `gesture` = the fallback for any other tutor */
const cue = (c: SpeakingCue): { cue: SpeakingCue; gesture?: GestureName } => {
  const g = cueFallback(c);
  return g ? { cue: c, gesture: g } : { cue: c };
};
const ensureEnd = (t: string) => (/[.!?]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);

/** a learner's model answer with `{name}` filled by an example name (board + "show me" answer) */
export const EXAMPLE_NAME = "Aziz";
const fillName = (t: string) => t.replace(/\{name\}/g, EXAMPLE_NAME);

/** placeholder of the typed answer (the keyboard button of the talk bar) */
export const TYPE_HINT = "Inglizcha yoz…";

/** the phrase-kind Expect of a key phrase: the phrase or one of its variants */
export function phraseExpect(p: KeyPhrase): Expect {
  return { kind: "phrase", answer: p.en, accept: [p.en, ...p.variants.map((v) => v.en)], prompt: TYPE_HINT };
}

/** the phrase-kind Expect of a dialogue turn: its accepted answers; typical mistakes still count (recast later) */
export function turnExpect(t: LearnerTurn): Expect {
  return { kind: "phrase", answer: fillName(t.model), accept: [...t.accept, ...(t.traps ?? []).map((x) => x.said)], prompt: TYPE_HINT };
}

/** speaking-buddy's own reactions (character.ts SPEAKING_BUDDY, Uzbek side): praise after a right answer */
const PRAISE = SPEAKING_BUDDY.reactions.praise.map((r) => uzLine(r.uz));
const RETRY = "Yaqin! Yana bir bor ayt.";

/** after a miss: his "correct" reaction with the model said the Uzbek-voice way ("Yaqin! Eshit: hay."), ≤ 2 sentences */
export function retryLine(modelSounds: string, k: number): string {
  const model = ensureEnd(firstSentences(modelSounds, 1));
  const list = SPEAKING_BUDDY.reactions.correct;
  for (let j = 0; j < list.length; j++) {
    const line = uzLine(list[(k + j) % list.length].uz).replace("{model}", model);
    if (countSentences(line) <= 2) return line;
  }
  return RETRY;
}

function phraseSteps(unit: SpeakingUnit, p: KeyPhrase, i: number, cases: UseCase[]): Step[] {
  const id = `p${i + 1}`;
  const r = reading(p.how.sounds);
  const card = phraseCard(p, `${id}-`);
  const meaning = ensureEnd(p.uz);
  const intro = firstSentences(meaning, 1) === meaning.trim() ? `${meaning} Inglizchada: ${r}.` : `Inglizchada: ${r}.`;
  const steps: Step[] = [
    { kind: "write", id: `${id}-w`, text: say(intro), chalk: card.chalk },
    { kind: "say", id: `${id}-why`, text: say(p.explain_uz), ...cue("point_board"), look: "board" },
  ];
  let prev: { n: number; place: PlaceKind } | null = null;
  cases.forEach((c, k) => {
    const n = k + 1;
    const scene = ensureEnd(c.scene_uz);
    const text = firstSentences(scene, 1) === scene.trim() ? `${scene} ${ensureEnd(c.note_uz)}` : scene;
    // Two lines per case (owner, 5 Dec: the tutor steps aside from the board): the scene is said while he writes the
    // card, then he steps clear of it and says the rest facing the learner, presenting what he just wrote.
    const [first, ...more] = sentences(text);
    const rest = more.join(" ");
    const emotion = c.fit === "fits" ? "happy" : "thinking";
    steps.push({ kind: "say", id: `${id}-c${n}`, text: say(first), look: "board", emotion, chalk: caseCard(c, n, card.caseTop, prev, `${id}-`, card.arrowGap) });
    // he turns and walks clear of the card before he talks about it (a turn + the walk ≈ 1.2 s; the runner starts the
    // walk as the chalk ends): without this pause half of the line was said standing over the card
    if (rest) steps.push({ kind: "pause", ms: ASIDE_MS }, { kind: "say", id: `${id}-c${n}-so`, text: say(rest), ...cue(k === 0 ? "present_board" : "point_board"), look: "board", emotion });
    prev = { n, place: c.place };
  });
  const ask: AskStep = {
    kind: "ask",
    id: `${id}-ask`,
    text: say(`Endi sen ayt: ${r}.`),
    expect: phraseExpect(p),
    hints: [say(p.how.tip_uz ?? p.when_uz), say(`Sekin, bo'g'inma-bo'g'in: ${r}.`)],
    right: PRAISE[i % PRAISE.length],
    wrong: retryLine(r, i),
    answerMode: "voice",
    skills: [unit.id],
  };
  steps.push(ask);
  return steps;
}

/** the dialogue on the board: rows of "B: …" / "A: …", wiped when the board is full */
function dialogueSteps(unit: SpeakingUnit, startIndex: number): Step[] {
  const steps: Step[] = [];
  const TOP = 22;
  const title = wrap(chalkText(unit.title_en), S_CHARS);
  const titleH = textHeight(title, "s") + 14;
  let y = TOP + titleH;
  let row = 0;
  /** chalk for one row (erase + title again when it would run off the board) */
  const rowChalk = (text: string, color: "ink" | "blue") => {
    const t = wrap(chalkText(text), S_CHARS);
    const h = textHeight(t, "s");
    const chalk: BoardCommand[] = [];
    if (y + h > BOARD_BOTTOM) {
      chalk.push({ op: "erase", target: "all" }, { op: "write", id: `d-title-${row}`, x: 40, y: TOP, text: title, size: "s", color: "yellow" });
      y = TOP + titleH;
    }
    chalk.push({ op: "write", id: `d-row-${++row}`, x: 40, y, text: t, size: "s", color });
    y += h + 8;
    return chalk;
  };
  steps.push({
    kind: "say",
    id: "d-set",
    text: say(unit.dialogue.setting_uz),
    ...cue("present_board"),
    look: "learner",
    chalk: [{ op: "erase", target: "all" }, { op: "write", id: "d-title", x: 40, y: TOP, text: title, size: "s", color: "yellow" }],
  });
  unit.dialogue.lines.forEach((l, k) => {
    const n = startIndex + k + 1;
    if (l.kind === "buddy") {
      steps.push({ kind: "say", id: `d${n}`, text: say(l.uz), ...cue(l.cue), look: "learner", chalk: rowChalk(`B: ${l.en}`, "blue") });
    } else {
      steps.push({
        kind: "ask",
        id: `d${n}`,
        text: say(l.prompt_uz),
        expect: turnExpect(l),
        hints: [say(l.hint_uz), say(`Masalan: ${reading(fillName(l.model_sounds))}.`)],
        right: PRAISE[k % PRAISE.length],
        wrong: retryLine(reading(fillName(l.model_sounds)), k),
        answerMode: "voice",
        skills: [unit.id],
      });
      steps.push({ kind: "write", id: `d${n}-a`, chalk: rowChalk(`A: ${fillName(l.model)}`, "ink") });
    }
  });
  return steps;
}

/** A speaking unit as a board lesson. `casesOf(phraseId)` = the real-world cases (2–3 per phrase). */
export function speakingScript(unit: SpeakingUnit, casesOf: (phraseId: string) => UseCase[]): LessonScript {
  const steps: Step[] = [
    { kind: "say", id: "intro", text: say(`Salom! ${ensureEnd(unit.goal_uz)}`), ...cue("wave"), look: "learner", emotion: "happy" },
  ];
  unit.phrases.forEach((p, i) => steps.push(...phraseSteps(unit, p, i, casesOf(p.id))));
  steps.push(...dialogueSteps(unit, 0));
  steps.push({ kind: "say", id: "outro", text: "Barakalla! Bu iboralarni bugun o‘zing ham ishlatib ko‘r.", ...cue("ta_da"), look: "learner", emotion: "excited" });
  return { id: `speaking-${unit.id}`, skillId: unit.id, title: uzLine(unit.title_uz), skills: [unit.id], steps };
}

/**
 * The section's final (the castle stop): one dialogue turn from each unit, in order, on one board. Each ask is tagged
 * with its own unit, so the final practises the whole section.
 */
export function speakingFinalScript(units: SpeakingUnit[], last: SpeakingUnit): LessonScript {
  const steps: Step[] = [
    { kind: "say", id: "intro", text: "Yakuniy suhbat! Har bir mavzudan bitta savol: javobni ovoz chiqarib ayt.", ...cue("wave"), look: "learner", emotion: "excited", chalk: [{ op: "erase", target: "all" }] },
  ];
  let y = 22;
  units.forEach((u, k) => {
    const turn = u.dialogue.lines.find((l): l is LearnerTurn => l.kind === "learner");
    if (!turn) return;
    steps.push({
      kind: "ask",
      id: `f${k + 1}`,
      text: say(turn.prompt_uz),
      expect: turnExpect(turn),
      hints: [say(turn.hint_uz), say(`Masalan: ${reading(fillName(turn.model_sounds))}.`)],
      right: PRAISE[k % PRAISE.length],
      wrong: retryLine(reading(fillName(turn.model_sounds)), k),
      answerMode: "voice",
      skills: [u.id],
    });
    const t = wrap(chalkText(`A: ${fillName(turn.model)}`), S_CHARS);
    const h = textHeight(t, "s");
    const chalk: BoardCommand[] = [];
    if (y + h > BOARD_BOTTOM) {
      chalk.push({ op: "erase", target: "all" });
      y = 22;
    }
    chalk.push({ op: "write", id: `f${k + 1}-a`, x: 40, y, text: t, size: "s", color: "ink" });
    y += h + 8;
    steps.push({ kind: "write", id: `f${k + 1}-w`, chalk });
  });
  steps.push({ kind: "say", id: "outro", text: "Ajoyib! Bu bo‘limni to‘liq tugatding.", ...cue("ta_da"), look: "learner", emotion: "excited" });
  return { id: `speaking-final-${last.id}`, skillId: last.id, title: "Yakuniy suhbat", skills: [last.id], steps };
}
