// Server helpers for /api/converse (kept out of the route file: a route may only export its handlers).
import { scriptFor } from "@/data/lessons";
import type { ConverseStep } from "@/lib/lesson/converse";
import { stepWithTutor } from "@/lib/lesson/tutorName";
import { SPEAKING_CONVERSATIONS } from "@/config/courses/english/converse/specs";
import { SPEAKING_PERSONA } from "@/config/courses/english/speaking/persona";

/** live AI turns per learner per minute (a talk has ≤ 10 turns; most are scripted) */
export const CONVERSE_PER_MINUTE = 8;

/** the conversation step: the lesson's own, else a Speaking scene; {tutor} = the English teacher's name */
export function findConversation(skillId: string, stepId: string): ConverseStep | null {
  const inLesson = scriptFor(skillId)?.steps.find((s): s is ConverseStep => s.kind === "converse" && s.id === stepId);
  const step = inLesson ?? Object.values(SPEAKING_CONVERSATIONS).find((c) => c.id === stepId) ?? null;
  return step ? (stepWithTutor(step, SPEAKING_PERSONA.name) as ConverseStep) : null;
}
