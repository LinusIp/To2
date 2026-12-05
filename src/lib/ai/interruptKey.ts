// Cache keys of a live (interrupt) answer.
// exact (v4, as before): subject + skill + tutor + simpler + lesson step + the normalized question text (hashed). The
//   step is part of the key: the same question at a different step gets an answer for THAT step; a different question
//   NEVER shares a key (tested). Still read, so answers cached (or warmed) before v5 keep hitting.
// v5 (src/lib/ai/questionKey.ts): the same, keyed by the CANONICAL question, so realistic variants of one question
//   ("Kasr nima o'zi?" · "kasr degani nima") meet in one entry:
//   step  — per lesson step (any question);
//   skill — shared by every step of the lesson, only for a self-contained question ("Kasr nima?", not "Bu qanday
//           chiqdi?") and only for an answer that doesn't point at the board (see shareableAnswer in the route).
import { normalizeQuestion } from "./pinned";
import { canonicalQuestion, isSelfContained } from "./questionKey";
import { getSkill } from "@/data/skills";

type KeyInput = { skillId: string; characterId: string; simpler: boolean; step: number; question: string };

async function hash(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

function prefix(v: string, o: KeyInput): string {
  const subject = getSkill(o.skillId)?.subject ?? "matematika";
  // the skill id of an "Istalgan mavzu" lesson is its topic text: hash it too (keys stay short)
  const sk = o.skillId.length > 40 ? o.skillId.slice(0, 40) : o.skillId;
  return `int:${v}:${subject}:${sk}:${o.characterId}:${o.simpler ? 1 : 0}`;
}

export async function interruptKey(o: KeyInput): Promise<string> {
  const h = await hash(`${o.skillId}\n${normalizeQuestion(o.question)}`);
  return `${prefix("v4", o)}:${o.step}:${h}`;
}

export type InterruptKeys = {
  /** v4, the normalized text at this step */
  exact: string;
  /** v5, the canonical question at this step (null: nothing left after normalising) */
  step: string | null;
  /** v5, the canonical question for every step of the lesson (null: the question points at the moment) */
  skill: string | null;
};

export async function interruptKeys(o: KeyInput): Promise<InterruptKeys> {
  const exact = await interruptKey(o);
  const canon = canonicalQuestion(o.question);
  if (!canon) return { exact, step: null, skill: null };
  const h = await hash(`${o.skillId}\n${canon}`);
  return {
    exact,
    step: `${prefix("v5", o)}:${o.step}:${h}`,
    skill: isSelfContained(o.question) ? `${prefix("v5", o)}:all:${h}` : null,
  };
}
