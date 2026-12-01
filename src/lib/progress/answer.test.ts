// /api/answer payload: a duplicate replay (same attemptId) must not report XP again (To2-qa v4 #22).
import { describe, expect, it } from "vitest";
import { answerPayload } from "./answer";

const progress = { duplicate: false, goalJustDone: true, streakExtended: true, newBadges: [], todayXp: 20, goalXp: 20, goalDone: true, streak: 3, bestStreak: 3 };

describe("answerPayload", () => {
  it("first submit reports the XP it added and the progress", () => {
    const a = answerPayload(true, 10, { p: 0.86, before: 0.8, xp: 110, streak: 3, progress });
    expect(a).toMatchObject({ correct: true, xp: 10, totalXp: 110, duplicate: false, becameMastered: true, progress });
  });
  it("a duplicate replay reports xp 0, no progress events, no second 'became mastered'", () => {
    const d = answerPayload(true, 10, { p: 0.86, before: 0.86, xp: 110, streak: 3, duplicate: true, progress: null });
    expect(d).toMatchObject({ correct: true, xp: 0, totalXp: 110, duplicate: true, becameMastered: false, progress: null });
    // even if a caller passes a progress object along with duplicate, it is not re-announced
    expect(answerPayload(true, 10, { p: 0.5, before: 0.5, xp: 1, streak: 1, duplicate: true, progress }).progress).toBeNull();
  });
});
