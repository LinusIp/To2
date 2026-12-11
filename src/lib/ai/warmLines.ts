// Every line the v4 lesson runner can SAY for a lesson script, exactly as it reaches /api/tts, so a warm-up run fills
// the same cache keys a real lesson reads (scripts/warm-lessons.mjs). Pure + tested against the runner itself
// (warmLines.test.ts plays lessons with a fake voice and checks every spoken line is in this list).
//
// The pipeline it mirrors (src/lib/lesson/runner.ts → StageLesson io.speak → src/lib/audio/player.ts speak → ttsUrl):
//   text    = ttsText(fillTutor(line, tutor name))        (runner: scriptWithTutor + ttsText; ttsUrl: ttsText again)
//   emotion = the runner's emotion for that kind of line   (neutral is sent as no emotion param)
//   lead    = never (StageLesson's speak() is called without lead)
// The server splits and voices the text itself (prosodyPlan), so the same URL params give the same cache keys.
import type { LessonScript } from "@/lib/lesson/script";
import { scriptWithTutor, stepsWithTutor, tutorDisplayName } from "@/lib/lesson/tutorName";
import { CHECK_LINE, NO_ANSWER_LINE, REVEAL_PREFIX } from "@/lib/lesson/runner";
import { CANONICAL, pinnedAnswer, type PinnedId } from "./pinned";
import { segmentToAnswerStep } from "./llmSteps";
import { speakMath } from "./speakMath";
import { ttsText } from "./ttsText";
import { LLM_FAILED_LINE, RATE_LIMIT_LINE } from "./answers";
import { OFFTOPIC_LINE, PERSONAL_LINE, SELFHARM_LINE, UNSAFE_LINE } from "./safety";
import type { Emotion } from "./schema";
import { talkUzLines } from "@/lib/lesson/converse";
import { pronItem } from "@/config/courses/english/pronunciation/items";
import { pronMoveLines } from "@/config/courses/english/pronunciation/check";

export type WarmKind = "say" | "write" | "ask" | "hint" | "wrong" | "feedback" | "right" | "reveal" | "fixed" | "pinned" | "pronounce" | "talk";

export interface WarmLine {
  /** the TTS text, exactly as ttsUrl sends it */
  text: string;
  /** what the runner passes to speak(); "neutral" = no emotion param */
  emotion: Emotion;
  kind: WarmKind;
  /** step id (lesson lines) or a label (fixed / pinned) */
  from: string;
}

/** Unique by (emotion, text): the cache key (voice/model/speed are per tutor). */
function uniq(lines: WarmLine[]): WarmLine[] {
  const seen = new Set<string>();
  return lines.filter((l) => {
    const k = `${l.emotion}|${l.text}`;
    if (!l.text || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Every line of a lesson script for one tutor:
 * - say → its emotion (or neutral); write with text → neutral;
 * - ask text, every hint, the generic `wrong`, each distractor's feedback → encouraging;
 * - right → excited; "Ko'rsatib ber" → `To'g'ri javob: <speakMath(answer)>.` encouraging.
 */
export function lessonWarmLines(script: LessonScript, tutorId: string): WarmLine[] {
  const s = scriptWithTutor(script, tutorDisplayName(tutorId));
  const out: WarmLine[] = [];
  const add = (text: string, emotion: Emotion | undefined, kind: WarmKind, from: string) => out.push({ text: ttsText(text), emotion: emotion ?? "neutral", kind, from });
  for (const st of s.steps) {
    if (st.kind === "say") add(st.text, st.emotion, "say", st.id);
    else if (st.kind === "write") {
      if (st.text) add(st.text, undefined, "write", st.id);
    } else if (st.kind === "ask") {
      add(st.text, "encouraging", "ask", st.id);
      st.hints.forEach((h) => add(h, "encouraging", "hint", st.id));
      add(st.wrong, "encouraging", "wrong", st.id);
      (st.distractors ?? []).forEach((d) => add(d.feedback, "encouraging", "feedback", st.id));
      add(st.right, "excited", "right", st.id);
      add(`${REVEAL_PREFIX} ${speakMath(st.expect.answer)}.`, "encouraging", "reveal", st.id);
      // a pronunciation ask: the teacher's moves (praise, "fix this sound", model it slowly, skip)
      const item = st.pronounce ? pronItem(st.pronounce) : undefined;
      if (item) for (const l of pronMoveLines(item)) add(l.text, l.emotion, "pronounce", st.id);
    } else if (st.kind === "converse") {
      // a talk's Uzbek lines (its English lines go to the English voice, not /api/tts)
      for (const l of talkUzLines(st)) add(l.text, l.emotion, "talk", st.id);
    }
  }
  return uniq(out);
}

/** Lines the runner / server say in any lesson: the check after an answer and the fixed answers (safety, failures). */
export function fixedWarmLines(): WarmLine[] {
  const f = (text: string, from: string): WarmLine => ({ text: ttsText(text), emotion: "encouraging", kind: "fixed", from });
  return uniq([
    f(CHECK_LINE, "check"),
    f(NO_ANSWER_LINE, "no-answer"),
    f(LLM_FAILED_LINE, "llm-failed"),
    f(RATE_LIMIT_LINE, "rate-limited"),
    f(UNSAFE_LINE, "safety-unsafe"),
    f(SELFHARM_LINE, "safety-selfharm"),
    f(PERSONAL_LINE, "safety-personal"),
    f(OFFTOPIC_LINE, "safety-offtopic"),
  ]);
}

/**
 * The reviewed answers to the demo questions of the fractions lesson (src/lib/ai/pinned.ts), as the steps format sends
 * them (segmentToAnswerStep: sanitised; {tutor} filled) and the runner says them (their own emotion).
 */
export function pinnedWarmLines(tutorId: string): WarmLine[] {
  const name = tutorDisplayName(tutorId);
  const out: WarmLine[] = [];
  for (const id of Object.keys(CANONICAL) as PinnedId[]) {
    const steps = pinnedAnswer(id, tutorId).flatMap((seg) => {
      const st = segmentToAnswerStep(seg);
      return st ? [st] : [];
    });
    for (const st of stepsWithTutor(steps, name)) if (st.kind === "say") out.push({ text: ttsText(st.text), emotion: st.emotion ?? "neutral", kind: "pinned", from: id });
  }
  return uniq(out);
}
