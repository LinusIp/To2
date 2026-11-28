// Tezkor hisob v2 race rules (pure, unit-tested).
import type { GameQuestion } from "./questions";

/** steps to the finish flag (mockup 9b: "0 / 5") */
export const LAP = 5;
/** the tutor's car moves one step this often in timed mode */
export const RIVAL_EVERY_MS = 5000;

/** The race shows three answer blocks: the right one plus the first two others, order kept. */
export function threeChoices(q: GameQuestion): GameQuestion {
  if (q.choices.length <= 3) return q;
  const right = q.choices[q.correct];
  const others = q.choices.filter((_, k) => k !== q.correct).slice(0, 2);
  // keep the bank's shuffled order: drop the last wrong choice only
  const choices = q.choices.filter((c) => c === right || others.includes(c));
  return { ...q, choices, correct: choices.indexOf(right) };
}
