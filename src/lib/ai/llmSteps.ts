// LLM output in the lesson-SCRIPT format (docs/interfaces-v4.md §4/§5): one JSON object from the stream → one Step.
// Pure + tested (llmSteps.test.ts). Mirrors llmSegments.ts: an object that fails validation is DROPPED and reported;
// the stream carries on, so one bad step never stalls the lesson.
//
// Every step is: zod-validated (parseSteps, lenient chalk: a bad board command is dropped, not fatal) → made safe
// (sanitizeSpoken on every spoken line, sanitizeChalk on board text) → repaired where a learner would hit a dead end
// (an ask with no hint gets a generic one) → fitted to script v4.1 (fitChoices) → unique id.
import { CHOICE_COUNT, parseSteps, segmentsToScript, type AskStep, type Step } from "@/lib/lesson/script";
import { MISCONCEPTIONS } from "@/data/lessons/misconceptions";
import type { BoardCommand, LessonSegment } from "./schema";
import { sanitizeChalk, sanitizeSpoken } from "./safety";
import { speakMath } from "./speakMath";
import type { Msg } from "./types";

export const GENERIC_HINT = "Qani, shoshilmasdan yana bir o'ylab ko'r.";

export interface StepState {
  /** steps accepted so far (including any the client already has) */
  count: number;
  /** ids already used */
  seen: Set<string>;
  /** spoken lines the sanitizer changed (for logs / evals) */
  flagged: number;
}

export type StepResult = { ok: true; step: Step } | { ok: false; error: string };

export const newStepState = (prior: Step[] = []): StepState => ({
  count: prior.length,
  seen: new Set(prior.flatMap((s) => ("id" in s ? [s.id] : []))),
  flagged: 0,
});

const norm = (s: string) => s.trim().toLowerCase().replace(/[’`ʻʼ‘]/g, "'").replace(/\s+/g, " ");

/** Board text through the chalk filter; unsafe text drops the command. */
function safeChalk(cmds: BoardCommand[] | undefined): BoardCommand[] | undefined {
  if (!cmds) return cmds;
  return cmds.flatMap((c): BoardCommand[] => {
    if (c.op !== "write") return [c];
    const t = sanitizeChalk(c.text);
    return t === null ? [] : [{ ...c, text: t }];
  });
}

/** Make a validated step safe and playable. Returns the number of spoken lines changed via `st.flagged`. */
export function safeStep(step: Step, st?: Pick<StepState, "flagged">): Step {
  const say = (t: string) => {
    const r = sanitizeSpoken(t);
    if (r.flags.length && st) st.flagged++;
    return r.text;
  };
  switch (step.kind) {
    case "pause":
    case "converse": // only from bundled scripts; its lines are fixed and checked by the lesson tests
      return step;
    case "say":
      return { ...step, text: say(step.text), ...(step.chalk ? { chalk: safeChalk(step.chalk) } : {}) };
    case "write": {
      const chalk = safeChalk(step.chalk) ?? [];
      return { ...step, ...(step.text ? { text: say(step.text) } : {}), chalk: chalk.length ? chalk : step.chalk.filter((c) => c.op !== "write") };
    }
    case "ask": {
      const hints = step.hints.map(say).filter(Boolean);
      const distractors = step.distractors?.map((d) => ({ ...d, feedback: say(d.feedback) }));
      const out: AskStep = {
        ...step,
        text: say(step.text),
        right: say(step.right),
        wrong: say(step.wrong),
        hints: hints.length ? hints : [GENERIC_HINT],
        ...(distractors ? { distractors } : {}),
      };
      return fitChoices(out);
    }
  }
}

const KNOWN_MISCONCEPTIONS = new Set(Object.keys(MISCONCEPTIONS));
const NUMERIC = /^\s*-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?\s*$/;

/**
 * Script v4.1 (docs/interfaces.md § To2-learning-content): a choice ask shows exactly CHOICE_COUNT (3) answers — the
 * right one + 2 distractors, each named with a catalogued misconception (`distractors`).
 * - distractors with an unknown misconception id (or equal to the answer) are dropped;
 * - ≥ 2 wrong choices are named → keep the answer + the first 2 named ones (original order; the answer is placed
 *   by the step id, so it isn't always first when it had to be added);
 * - fewer named, numeric answer → an open ask (`answerMode: "type"`, kind number/fraction); the named distractors stay
 *   as "common typed answers" so their feedback is still said;
 * - fewer named, a word answer (can't be typed reliably) → the answer + the first 2 wrong choices, as is.
 */
export function fitChoices(step: AskStep): AskStep {
  const answer = norm(step.expect.answer);
  const ds = (step.distractors ?? []).filter((d) => KNOWN_MISCONCEPTIONS.has(d.misconception) && norm(d.answer) !== answer);
  const uniqDs = ds.filter((d, i) => ds.findIndex((x) => norm(x.answer) === norm(d.answer)) === i);
  const choices = step.expect.choices ?? [];
  const withDs = (s: AskStep, list: typeof uniqDs): AskStep => {
    const { distractors: _drop, ...rest } = s;
    return list.length ? { ...rest, distractors: list } : rest;
  };
  const isChoice = choices.length > 0 || step.expect.kind === "choice" || step.answerMode === "choice";
  if (!isChoice) return withDs(step, uniqDs);
  const wrong = choices.filter((c, i) => norm(c) !== answer && choices.findIndex((x) => norm(x) === norm(c)) === i);
  const named = wrong.filter((c) => uniqDs.some((d) => norm(d.answer) === norm(c)));
  const place = (two: string[]): string[] => {
    if (choices.some((c) => norm(c) === answer)) return choices.filter((c) => norm(c) === answer || two.includes(c)).slice(0, CHOICE_COUNT);
    const at = [...("id" in step ? step.id : "")].reduce((a, ch) => a + ch.charCodeAt(0), 0) % CHOICE_COUNT;
    const out = [...two];
    out.splice(at, 0, step.expect.answer);
    return out;
  };
  if (named.length >= CHOICE_COUNT - 1) {
    const two = named.slice(0, CHOICE_COUNT - 1);
    const keep = place(two);
    return withDs({ ...step, expect: { ...step.expect, choices: keep } }, uniqDs.filter((d) => two.some((c) => norm(c) === norm(d.answer))));
  }
  if (NUMERIC.test(step.expect.answer)) {
    const { choices: _c, ...exp } = step.expect;
    const kind = step.expect.kind === "choice" ? (step.expect.answer.includes("/") ? "fraction" : "number") : step.expect.kind;
    return withDs({ ...step, answerMode: "type", expect: { ...exp, kind } }, uniqDs);
  }
  const two = wrong.slice(0, CHOICE_COUNT - 1);
  return withDs({ ...step, expect: { ...step.expect, choices: place(two) } }, uniqDs.filter((d) => two.some((c) => norm(c) === norm(d.answer))));
}

/** One streamed JSON object → a valid, safe step (or an error to log). */
export function stepFromLLM(obj: string | unknown, st: StepState): StepResult {
  let data: unknown = obj;
  if (typeof obj === "string") {
    try {
      data = JSON.parse(obj);
    } catch {
      return { ok: false, error: "not JSON" };
    }
  }
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    if (d.kind !== "pause" && !("id" in d)) d.id = `s${st.count + 1}`;
    if (typeof d.id === "number") d.id = String(d.id);
  }
  const r = parseSteps([data], { lenientChalk: true });
  if (!r.ok) return { ok: false, error: r.errors[0] ?? "invalid step" };
  let step = safeStep(r.value[0], st);
  if ("id" in step) {
    if (st.seen.has(step.id)) step = { ...step, id: `${step.id}_${st.count}` };
    st.seen.add(step.id);
  }
  st.count++;
  return { ok: true, step };
}

/** A whole LLM reply (retry path / non-streaming) → steps; [] if nothing valid. */
export function stepsFromText(text: string, st: StepState = newStepState()): { steps: Step[]; error?: string } {
  const r = parseSteps(extractArray(text), { lenientChalk: true });
  if (r.ok) return { steps: r.value.map((s) => stepFromLLM(s, st)).flatMap((x) => (x.ok ? [x.step] : [])) };
  // fall back to object-by-object, keeping the good ones
  const arr = extractArray(text);
  if (Array.isArray(arr)) {
    const out = arr.map((o) => stepFromLLM(o, st)).flatMap((x) => (x.ok ? [x.step] : []));
    return { steps: out, error: out.length ? undefined : r.errors[0] };
  }
  return { steps: [], error: r.errors[0] };
}

function extractArray(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const a = body.indexOf("[");
  const o = body.indexOf("{");
  const start = a >= 0 && (o < 0 || a < o) ? a : o;
  if (start < 0) return null;
  const end = body.lastIndexOf(body[start] === "[" ? "]" : "}");
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * An interruption answer segment (pinned / cached / mock / LLM, already laid out on the note or main layer) → a
 * script step for the runner. The closing "check" segment is dropped: the runner always asks it itself.
 */
export function segmentToAnswerStep(seg: LessonSegment): Step | null {
  if (seg.type === "check") return null;
  const chalk = seg.board.length ? seg.board : undefined;
  return safeStep({ kind: "say", id: seg.id, text: seg.say, emotion: seg.emotion, ...(chalk ? { chalk } : {}) });
}

/**
 * A canned line the way lesson scripts write it: numbers and maths symbols as Uzbek words (speakMath: "3/5 + 1/5 =?"
 * → "beshdan uch qo‘shuv beshdan bir nechaga teng?") and the typographic ‘ after a letter (o‘, g‘, ma‘lum). The
 * caption shows this; TTS gets ASCII ' back through ttsText, so the audio cache key is unchanged.
 */
export function cannedSpoken(text: string): string {
  return speakMath(text).replace(/(\p{L})['’ʻʼ`]/gu, "$1‘");
}

function cannedStep(step: Step): Step {
  const c = cannedSpoken;
  switch (step.kind) {
    case "pause":
    case "converse":
      return step;
    case "say":
      return { ...step, text: c(step.text) };
    case "write":
      return step.text ? { ...step, text: c(step.text) } : step;
    case "ask":
      return {
        ...step,
        text: c(step.text),
        hints: step.hints.map(c),
        right: c(step.right),
        wrong: c(step.wrong),
        ...(step.distractors ? { distractors: step.distractors.map((d) => ({ ...d, feedback: c(d.feedback) })) } : {}),
      };
  }
}

/** Segments (canned lessons: mock mode, rate limit, LLM failure) → safe, playable steps with TTS-friendly spoken text. */
export function segmentsToSteps(segs: LessonSegment[], skillId: string): Step[] {
  return segmentsToScript(segs, { id: `gen-${skillId}`, skillId, title: skillId }).steps.map((s) => cannedStep(safeStep(s)));
}

/** Messages for continuing a step list whose stream broke (same idea as continuationMessages). */
export function stepContinuationMessages(base: Msg[], prior: Step[]): Msg[] {
  return [
    ...base,
    { role: "assistant", content: JSON.stringify(prior) },
    {
      role: "user",
      content:
        "Javob shu yerda uzilib qoldi. Yuqoridagi qadamlardan KEYIN davom ettir: faqat QOLGAN qadamlarni xuddi shu formatda JSON massiv qilib yoz. Oldingilarini takrorlama, yangi id ishlat.",
    },
  ];
}
