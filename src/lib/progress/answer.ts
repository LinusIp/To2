// The /api/answer response for a recorded answer. Pure, so the duplicate rule is unit-tested.
// A replayed attemptId (double tap, network retry) changed nothing on the server, so it reports xp 0:
// a client that adds `xp` to its counter must not show +10 twice (To2-qa v4 #22).
import { level } from "@/lib/learning/mastery";
import type { ActivityOutcome } from "./types";

export interface RecordedAnswer {
  p: number;
  before: number;
  xp: number;
  streak: number;
  duplicate?: boolean;
  progress?: ActivityOutcome | null;
}

export function answerPayload(correct: boolean, xp: number, r: RecordedAnswer) {
  const duplicate = !!r.duplicate;
  return {
    correct,
    /** XP this request added: 0 on a duplicate */
    xp: duplicate ? 0 : xp,
    p: r.p,
    before: r.before,
    level: level(r.p),
    becameMastered: !duplicate && level(r.before) !== "mastered" && level(r.p) === "mastered",
    totalXp: r.xp,
    streak: r.streak,
    duplicate,
    // v4: today's XP vs goal, goalJustDone (→ GoalDone screen), streak + best, newBadges (src/lib/progress/types.ts)
    progress: duplicate ? null : (r.progress ?? null),
  };
}
