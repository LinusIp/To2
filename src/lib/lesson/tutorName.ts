// `{tutor}` in lesson text → the learner's tutor's display name (QA M2: Ziyo said "men Lola!" because names were
// hard-coded in the scripts). To2-learning-content writes `{tutor}`; this fills it everywhere script text is used —
// spoken text (before ttsText), captions, ask text, hints, right / wrong, distractor feedback and board text — for
// bundled scripts, LLM steps, canned steps and interrupt answers. Text without the token is returned unchanged.
// Pure + tested (tutorName.test.ts).
import { getCharacter } from "@/config/characters";
import { SPEAKING_CHARACTER_ID, WORKING_NAME } from "@/config/courses/english/speaking/character";
import type { BoardCommand } from "@/lib/ai/schema";
import type { LessonScript, Step } from "./script";

export const TUTOR_TOKEN = /\{tutor\}/g;

/**
 * Said for {tutor} when the learner's tutor is NOT known (no tutorId / tutorName given): a neutral word, never the
 * script's own tutor (QA B1: "men Lola" in Ziyo's voice) — the voice is always the learner's tutor.
 */
export const NEUTRAL_TUTOR_NAME = "ustoz";

/** Does the script say {tutor} anywhere? */
export function hasTutorToken(script: LessonScript): boolean {
  return JSON.stringify(script).includes("{tutor}");
}

/** The display name of a tutor id ("ziyo" → "Ziyo"); unknown ids fall back like getCharacter (Blokbek). */
export function tutorDisplayName(tutorId: string | null | undefined): string {
  // the English teacher is not in the picker roster (getCharacter would fall back to its first tutor)
  if (tutorId === SPEAKING_CHARACTER_ID) return WORKING_NAME;
  return getCharacter(tutorId).name;
}

export function fillTutor(text: string, name: string): string {
  return text.includes("{tutor}") ? text.replace(TUTOR_TOKEN, name) : text;
}

function fillChalk(cmds: BoardCommand[], name: string): BoardCommand[] {
  let changed = false;
  const out = cmds.map((c) => {
    if (c.op === "write" && c.text.includes("{tutor}")) {
      changed = true;
      return { ...c, text: fillTutor(c.text, name) };
    }
    return c;
  });
  return changed ? out : cmds;
}

/** One step with every text field filled. Steps without the token come back as the same object. */
export function stepWithTutor(step: Step, name: string): Step {
  const f = (t: string) => fillTutor(t, name);
  switch (step.kind) {
    case "pause":
      return step;
    case "converse":
      if (!JSON.stringify(step).includes("{tutor}")) return step;
      // every line of a conversation may name the tutor ("I am {tutor}. Who are you?"): the whole step, as data
      return JSON.parse(JSON.stringify(step), (_k, v: unknown) => (typeof v === "string" ? f(v) : v)) as Step;
    case "say":
      if (!JSON.stringify(step).includes("{tutor}")) return step;
      return { ...step, text: f(step.text), ...(step.chalk ? { chalk: fillChalk(step.chalk, name) } : {}) };
    case "write":
      if (!JSON.stringify(step).includes("{tutor}")) return step;
      return { ...step, ...(step.text ? { text: f(step.text) } : {}), chalk: fillChalk(step.chalk, name) };
    case "ask":
      if (!JSON.stringify(step).includes("{tutor}")) return step;
      return {
        ...step,
        text: f(step.text),
        hints: step.hints.map(f),
        right: f(step.right),
        wrong: f(step.wrong),
        ...(step.expect.prompt ? { expect: { ...step.expect, prompt: f(step.expect.prompt) } } : {}),
        ...(step.distractors ? { distractors: step.distractors.map((d) => ({ ...d, feedback: f(d.feedback) })) } : {}),
      };
  }
}

export function stepsWithTutor(steps: Step[], name: string): Step[] {
  return steps.map((s) => stepWithTutor(s, name));
}

export function scriptWithTutor(script: LessonScript, name: string): LessonScript {
  return { ...script, title: fillTutor(script.title, name), steps: stepsWithTutor(script.steps, name) };
}
