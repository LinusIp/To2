// POST /api/review/answer {id, given, attemptId?} → server re-check (mathjs) → mastery/XP via recordAnswer → next review
// date (Leitner box) for that item. The client never sends `correct`.
import { ReviewAnswerBody, type ReviewAnswerResult } from "@/lib/progress/types";
import { progressDb } from "@/lib/progress/d1";
import { answerReview } from "@/lib/progress/server";
import { xpFor } from "@/lib/learning/mastery";
import { bad, clientKey, json, rateLimit, userIdFor } from "@/lib/server/session";
import { recordAnswer } from "@/lib/server/repo";
import type { ActivityOutcome } from "@/lib/progress/types";

export async function POST(req: Request) {
  const uid = await userIdFor(req);
  if (!uid) return bad("Foydalanuvchi topilmadi", 401);
  if (!(await rateLimit(`review:${clientKey(req, uid)}`, 60))) return bad("Juda ko'p so'rov", 429);
  const b = ReviewAnswerBody.safeParse(await req.json().catch(() => null));
  if (!b.success) return bad("So'rov noto'g'ri");
  let progress: ActivityOutcome | null = null;
  const r = await answerReview(await progressDb(), uid, b.data.id, b.data.given, Date.now(), {
    record: async (o) => {
      const res = await recordAnswer({ userId: uid, skillId: o.skillId, problem: { q: o.question, expect: o.expect, review: true }, answer: o.given, correct: o.correct, hintUsed: false, xp: xpFor(o.correct, false, true), attemptId: b.data.attemptId });
      progress = res.progress ?? null;
      return { duplicate: res.duplicate };
    },
  });
  if (!r) return bad("Savol topilmadi", 404);
  const out: ReviewAnswerResult = {
    correct: r.correct,
    unreadable: r.unreadable,
    answer: r.answer,
    box: r.schedule && r.schedule.doneAt == null ? r.schedule.box : null,
    dueAt: r.schedule && r.schedule.doneAt == null ? r.schedule.dueAt : null,
    done: !!r.schedule && r.schedule.doneAt != null,
    progress,
  };
  return json(out);
}
